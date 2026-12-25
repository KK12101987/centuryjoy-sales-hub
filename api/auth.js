// api/auth.js
// Server-Side Authentication, Password Hashing (scrypt), Mandatory Onboarding Reset & Session Cookies

import crypto from 'crypto';
import {
  applyCorsHeaders,
  checkRateLimit,
  getTrustedClientIp,
  verifyWatermarkIntegrityHeader,
  sanitizePayload,
  sendSanitizedError,
  isStorageUnavailableError,
  signSessionToken,
  verifySessionToken,
  verifySessionCookie,
  setSessionCookie,
  clearSessionCookie,
  hashPassword,
  verifyPasswordHash
} from './_security.js';
import { readDomain, updateDomain, sanitizeUserForClient } from './_store.js';

function findUserByIdentifier(users, rawEmail) {
  const clean = String(rawEmail || '').trim().toLowerCase();
  if (!clean) return null;

  const exact = users.find(
    (u) => (u.email || '').toLowerCase() === clean || (u.dialerId || '').toLowerCase() === clean
  );
  if (exact) return exact;

  // Support legacy shorthand aliases only on exact, unambiguous single-user match
  const hints = new Set(['nabonita', 'arindam', 'sayan', 'arnab', 'tanmoy', 'kushal', 'niladri', 'surajit', 'arijit', 'amit', 'arshi', 'nasima', 'pallabi', 'ranjana', 'shiuli', 'silpa', 'mousumi']);
  if (hints.has(clean)) {
    const matches = users.filter((u) => {
      const emailLocal = String(u.email || '').toLowerCase().split('@')[0];
      const firstName = String(u.name || '').toLowerCase().trim().split(/\s+/)[0];
      return emailLocal === clean || firstName === clean;
    });
    if (matches.length === 1) return matches[0];
  }
  return null;
}

/**
 * Derives publicModulesConfig from user role/permitted modules when governance blob is incomplete.
 * This ensures users see all modules their role permits, even if governance blob is missing config.
 * Falls back to role-based module assignments sourced from getRoleStandardModules in src/utils/auth.js.
 */
function derivePublicModulesFromRole(user) {
  if (!user) return { consolidated: false, divisions: false, l2: true, productivity: false, qa: false, qc_insights: false, training: true };
  
  const role = user.role || 'viewer';
  const email = (user.email || '').toLowerCase().trim();
  const permittedModules = user.permittedModules;
  
  // Role-based module mappings (sourced from getRoleStandardModules in src/utils/auth.js)
  const roleModules = {
    admin: ['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training', 'users'],
    manager: ['consolidated', 'divisions', 'l2', 'productivity', 'qa'],
    captain: ['consolidated', 'divisions', 'l2', 'productivity', 'qa'],
    rm: ['l2', 'productivity', 'qa'],
    hr_trainer: ['training', 'users'],
    trainer: ['training'],
    auditor: ['qa'],
    viewer: ['consolidated']
  };
  
  // Special cases for known users with custom module assignments
  if (email.includes('tanmoy')) {
    return { consolidated: true, divisions: true, l2: true, productivity: false, qa: false, qc_insights: false, training: false };
  }
  if (email === 'admin@centuryply.com' || email === 'kushal.centuryply@gmail.com') {
    return { consolidated: true, divisions: true, l2: true, productivity: true, qa: true, qc_insights: false, training: true };
  }
  
  // If user has custom permittedModules, use those instead of role-based defaults
  const assignedModules = permittedModules || (roleModules[role] || ['consolidated']);
  
  // Derive publicModulesConfig from role's standard modules or user's permittedModules
  return {
    consolidated: assignedModules.includes('consolidated'),
    divisions: assignedModules.includes('divisions'),
    l2: assignedModules.includes('l2'),
    productivity: assignedModules.includes('productivity'),
    qa: assignedModules.includes('qa'),
    qc_insights: false,
    training: assignedModules.includes('training')
  };
}

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Restore authenticated session & sync latest public module gates
  if (req.method === 'GET') {
    try {
      const { data: gov } = await readDomain('governance');
      
      // Use governance config if present and non-empty, otherwise derive from user role
      const governanceConfig = gov?.publicModulesConfig;
      
      // Check if governance config is "restrictive" (too few modules enabled)
      // A config is considered restrictive if it has 2 or fewer true values
      // This allows for gradual rollout while preventing accidental lockouts
      const configTrueCount = governanceConfig ? Object.values(governanceConfig).filter(v => v === true).length : 0;
      const isConfigRestrictive = configTrueCount <= 2;
      
      const session = verifySessionCookie(req);
      if (!session || !session.email) {
        const publicModulesConfig = isConfigRestrictive
          ? derivePublicModulesFromRole(session ? { email: session.email, role: session.role } : null)
          : governanceConfig;
        return res.status(200).json({
          authenticated: false,
          user: null,
          publicModulesConfig
        });
      }

      const fresh = (gov.users || []).find(
        (u) => (u.email || '').toLowerCase() === session.email.toLowerCase()
      );

      if (!fresh || fresh.status === 'suspended') {
        clearSessionCookie(res);
        const publicModulesConfig = isConfigRestrictive
          ? derivePublicModulesFromRole({ email: session.email, role: session.role })
          : governanceConfig;
        return res.status(200).json({
          authenticated: false,
          user: null,
          publicModulesConfig
        });
      }
      
      // Merge: use governance config if not restrictive, otherwise derive from user's permittedModules
      const publicModulesConfig = isConfigRestrictive
        ? derivePublicModulesFromRole(fresh)
        : governanceConfig;

      return res.status(200).json({
        authenticated: true,
        user: sanitizeUserForClient(fresh),
        publicModulesConfig
      });
    } catch (err) {
      const storageUnavailable = isStorageUnavailableError(err);
      return sendSanitizedError(
        res,
        storageUnavailable ? 503 : 500,
        storageUnavailable
          ? 'Cloud storage service is currently unavailable. Please verify cloud storage configuration.'
          : 'Unable to verify authentication session.',
        err
      );
    }
  }

  if (req.method !== 'POST') {
    return sendSanitizedError(res, 405, `Method ${req.method} not allowed.`);
  }

  // Rule 22 DRM Anti-Tamper Enforcement
  if (!verifyWatermarkIntegrityHeader(req)) {
    return sendSanitizedError(
      res,
      403,
      'Security Exception: Access denied. Digital rights anti-tamper signature missing or invalid.'
    );
  }

  const clientIp = getTrustedClientIp(req);
  const ipRateLimit = checkRateLimit(`auth_ip_${clientIp}`, 40, 600000);
  if (!ipRateLimit.allowed) {
    res.setHeader('Retry-After', String(ipRateLimit.retryAfter));
    return sendSanitizedError(
      res,
      429,
      `Too many authentication attempts. Please wait ${ipRateLimit.retryAfter} seconds.`
    );
  }

  const body = sanitizePayload(req.body || {});
  const { action } = body;

  if (action === 'logout') {
    const activeSession = verifySessionCookie(req);
    if (activeSession && activeSession.purpose === 'session') {
      try {
        const nowIso = new Date().toISOString();
        await updateDomain('governance', (cur) => {
          const logs = Array.isArray(cur.loginLogs) ? [...cur.loginLogs] : [];
          let updated = false;
          for (let i = 0; i < logs.length; i++) {
            const entry = logs[i];
            const matchById = activeSession.sessionId && entry.id === activeSession.sessionId;
            const matchFallback =
              !activeSession.sessionId &&
              !entry.logoutAt &&
              (entry.email || '').toLowerCase() === (activeSession.email || '').toLowerCase();
            if ((matchById || matchFallback) && !entry.logoutAt) {
              logs[i] = { ...entry, logoutAt: nowIso, status: 'Logged Out' };
              updated = true;
              break;
            }
          }
          return updated ? { ...cur, loginLogs: logs } : cur;
        });
      } catch {
        // Non-fatal: still clear cookie cleanly
      }
    }
    clearSessionCookie(res);
    return res.status(200).json({ success: true });
  }

  if (action === 'login') {
    const { email, password } = body;
    if (!email || typeof password !== 'string' || !password) {
      return sendSanitizedError(res, 400, 'Official email and password are required.');
    }

    const acctLimit = checkRateLimit(`auth_acct_${String(email).trim().toLowerCase()}`, 15, 300000);
    if (!acctLimit.allowed) {
      res.setHeader('Retry-After', String(acctLimit.retryAfter));
      return sendSanitizedError(
        res,
        429,
        `Too many login attempts for this account. Please wait ${acctLimit.retryAfter} seconds.`
      );
    }

    try {
      const { data: gov } = await readDomain('governance');
      const user = findUserByIdentifier(gov.users || [], email);

      if (!user) {
        return sendSanitizedError(res, 401, 'Invalid credentials. Please verify your email and password.');
      }

      if (user.status === 'suspended' || user.status === 'inactive') {
        return sendSanitizedError(res, 403, 'This account is inactive or suspended. Please contact an administrator.');
      }

      const validPassword = verifyPasswordHash(password, user.passwordSalt, user.passwordHash);
      if (!validPassword) {
        return sendSanitizedError(res, 401, 'Invalid credentials. Please verify your email and password.');
      }

      const isManagerOrCaptain = user.role === 'manager' || user.role === 'captain' || user.role === 'rm' || user.role === 'hr_trainer';
      const requiresPasswordChange =
        Boolean(user.mustChangePassword) ||
        (isManagerOrCaptain && !user.passwordChanged);

      const safeUser = sanitizeUserForClient(user);
      
      // Derive publicModulesConfig from governance or role-based fallback
      // This ensures users see all modules their role permits
      const governanceConfig = gov?.publicModulesConfig;
      const configTrueCount = governanceConfig ? Object.values(governanceConfig).filter(v => v === true).length : 0;
      const isConfigRestrictive = configTrueCount <= 2;
      const publicModulesConfig = isConfigRestrictive
        ? derivePublicModulesFromRole(user)
        : governanceConfig;

      if (requiresPasswordChange) {
        const challengeToken = signSessionToken(
          { purpose: 'pwd_change', email: user.email },
          600
        );
        return res.status(200).json({
          success: true,
          requiresPasswordChange: true,
          challengeToken,
          user: safeUser,
          publicModulesConfig
        });
      }

      const sessionId = crypto.randomUUID();
      const sessionToken = signSessionToken({
        purpose: 'session',
        sessionId,
        email: user.email,
        role: user.role,
        name: user.name
      });
      setSessionCookie(res, sessionToken);

      try {
        await updateDomain('governance', (cur) => {
          const prevLogs = Array.isArray(cur.loginLogs) ? cur.loginLogs : [];
          const nextEntry = {
            id: sessionId,
            userName: user.name,
            email: user.email,
            role: user.role,
            teamName: user.teamName || '',
            loginAt: new Date().toISOString(),
            logoutAt: null,
            status: 'Active'
          };
          return { ...cur, loginLogs: [nextEntry, ...prevLogs].slice(0, 2000) };
        });
      } catch {
        // Non-fatal: login succeeds even if log append retries
      }

      return res.status(200).json({
        success: true,
        requiresPasswordChange: false,
        user: safeUser,
        publicModulesConfig
      });
    } catch (err) {
      const storageUnavailable = isStorageUnavailableError(err);
      return sendSanitizedError(
        res,
        storageUnavailable ? 503 : 500,
        storageUnavailable
          ? 'Authentication service unavailable: cloud storage backend is unreachable or suspended.'
          : 'Authentication service failed.',
        err
      );
    }
  }

  if (action === 'complete_password_change') {
    const { challengeToken, currentPassword, newPassword } = body;
    const challenge = challengeToken ? verifySessionToken(challengeToken) : null;
    const activeSession = verifySessionCookie(req);

    const isChallengeFlow = Boolean(challenge && challenge.purpose === 'pwd_change');
    const targetEmail =
      (isChallengeFlow ? challenge.email : null) ||
      (activeSession && activeSession.purpose === 'session' ? activeSession.email : null);

    if (!targetEmail) {
      return sendSanitizedError(res, 401, 'Password reset session expired. Please sign in again.');
    }

    const pwd = String(newPassword || '').trim();
    if (!pwd || pwd.length < 6) {
      return sendSanitizedError(res, 400, 'New password must be at least 6 characters in length.');
    }
    if (pwd === '123456') {
      return sendSanitizedError(res, 400, 'New password cannot remain the default password (123456).');
    }

    try {
      let updatedUser = null;
      let wrongCurrentPassword = false;
      const cred = hashPassword(pwd);

      const { data: gov } = await updateDomain('governance', (cur) => {
        const users = (cur.users || []).map((u) => {
          if ((u.email || '').toLowerCase() === targetEmail.toLowerCase()) {
            // Self-service password change by an active user with a personal password requires verifying currentPassword
            if (!isChallengeFlow && u.passwordChanged) {
              const curPwd = typeof currentPassword === 'string' ? currentPassword : '';
              if (!curPwd || !verifyPasswordHash(curPwd, u.passwordSalt, u.passwordHash)) {
                wrongCurrentPassword = true;
                return u;
              }
            }
            updatedUser = {
              ...u,
              passwordSalt: cred.salt,
              passwordHash: cred.hash,
              mustChangePassword: false,
              passwordChanged: true,
              passwordUpdatedAt: new Date().toISOString()
            };
            return updatedUser;
          }
          return u;
        });
        return { ...cur, users };
      });

      if (wrongCurrentPassword) {
        return sendSanitizedError(res, 401, 'Current password is incorrect.');
      }
      if (!updatedUser) {
        return sendSanitizedError(res, 404, 'User account not found.');
      }

      const sessionId = crypto.randomUUID();
      const sessionToken = signSessionToken({
        purpose: 'session',
        sessionId,
        email: updatedUser.email,
        role: updatedUser.role,
        name: updatedUser.name
      });
      setSessionCookie(res, sessionToken);

      try {
        await updateDomain('governance', (cur) => {
          const prevLogs = Array.isArray(cur.loginLogs) ? cur.loginLogs : [];
          const nextEntry = {
            id: sessionId,
            userName: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            teamName: updatedUser.teamName || '',
            loginAt: new Date().toISOString(),
            logoutAt: null,
            status: 'Active'
          };
          return { ...cur, loginLogs: [nextEntry, ...prevLogs].slice(0, 2000) };
        });
      } catch {
        // Non-fatal
      }

      // After password update, return success with the updated user
      const governanceConfig = gov?.publicModulesConfig;
      const configTrueCount = governanceConfig ? Object.values(governanceConfig).filter(v => v === true).length : 0;
      const isConfigRestrictive = configTrueCount <= 2;
      const publicModulesConfig = isConfigRestrictive
        ? derivePublicModulesFromRole(updatedUser)
        : governanceConfig;

      return res.status(200).json({
        success: true,
        user: sanitizeUserForClient(updatedUser),
        publicModulesConfig
      });
    } catch (err) {
      const storageUnavailable = isStorageUnavailableError(err);
      return sendSanitizedError(
        res,
        storageUnavailable ? 503 : 500,
        storageUnavailable
          ? 'Cloud storage service is currently unavailable. Please verify cloud storage configuration.'
          : 'Failed to update password.',
        err
      );
    }
  }

  return sendSanitizedError(res, 400, 'Unrecognized authentication action.');
}
