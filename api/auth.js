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

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Restore authenticated session & sync latest public module gates
  if (req.method === 'GET') {
    try {
      const { data: gov } = await readDomain('governance');
      const publicModulesConfig = gov?.publicModulesConfig || {
        consolidated: true,
        divisions: true,
        l2: true,
        productivity: true,
        qa: true,
        qc_insights: true,
        training: true
      };

      const session = verifySessionCookie(req);
      if (!session || !session.email) {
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
        return res.status(200).json({
          authenticated: false,
          user: null,
          publicModulesConfig
        });
      }

      return res.status(200).json({
        authenticated: true,
        user: sanitizeUserForClient(fresh),
        publicModulesConfig
      });
    } catch (err) {
      console.error('GET auth error:', err.message, err.stack);
      return sendSanitizedError(res, 500, 'Unable to verify authentication session.', err);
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
      const publicModulesConfig = gov.publicModulesConfig || {
        consolidated: true,
        divisions: true,
        l2: true,
        productivity: true,
        qa: true,
        qc_insights: true,
        training: true
      };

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
      console.error('POST auth error:', err.message, err.stack);
      return sendSanitizedError(res, 500, 'Authentication service failed.', err);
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

      return res.status(200).json({
        success: true,
        user: sanitizeUserForClient(updatedUser),
        publicModulesConfig: gov.publicModulesConfig
      });
    } catch (err) {
      return sendSanitizedError(res, 500, 'Failed to update password.', err);
    }
  }

  return sendSanitizedError(res, 400, 'Unrecognized authentication action.');
}
