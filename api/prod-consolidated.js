// api/prod-consolidated.js
// Consolidated Production API Routes (users, productivity, health checks)
// Reduces Serverless Function count from 3 to 1 for Vercel Hobby Plan compliance

import {
  applyCorsHeaders,
  checkRateLimit,
  getTrustedClientIp,
  verifyWatermarkIntegrityHeader,
  verifyAuthorizedAdminOrSession,
  sanitizePayload,
  sendSanitizedError,
  escapeHtml
} from './_security.js';
import { readDomain } from './_store.js';

const MAX_ROWS_PER_BATCH = 10000;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const ALLOWED_ROLES = ['admin', 'manager', 'captain', 'rm', 'hr_trainer', 'auditor', 'viewer'];

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const clientIp = getTrustedClientIp(req);
  
  // Route based on URL path
  const urlObj = new URL(req.url || '', `http://localhost`);
  const pathParts = urlObj.pathname.split('/').filter(Boolean);
  
  // Extract endpoint from path: /api/prod-consolidated/users -> ['api', 'prod-consolidated', 'users']
  const action = pathParts.length > 2 ? pathParts[2] : urlObj.searchParams.get('action');

  // Rate limiting based on endpoint
  const rateLimitKey = action === 'productivity' 
    ? `productivity_consolidated_${clientIp}` 
    : `users_consolidated_${clientIp}`;
  const rateLimit = checkRateLimit(rateLimitKey, action === 'productivity' ? 30 : 40, 60000);
  
  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfter));
    return sendSanitizedError(
      res,
      429,
      `Too many requests. Please wait ${rateLimit.retryAfter} seconds.`
    );
  }

  // ============================================================================
  // USERS ENDPOINT (/api/prod-consolidated/users)
  // ============================================================================
  if (action === 'users') {
    return handleUsers(req, res, clientIp);
  }

  // ============================================================================
  // PRODUCTIVITY ENDPOINT (/api/prod-consolidated/productivity)
  // ============================================================================
  if (action === 'productivity') {
    return handleProductivity(req, res, clientIp);
  }

  // ============================================================================
  // HEALTH CHECK (/api/prod-consolidated/health)
  // ============================================================================
  if (action === 'health' || !action) {
    return res.status(200).json({
      success: true,
      service: 'Consolidated Production API',
      status: 'active',
      version: '5.3.0-consolidated',
      availableEndpoints: ['users', 'productivity', 'health'],
      timestamp: new Date().toISOString()
    });
  }

  return sendSanitizedError(res, 404, `Endpoint not found: ${action}`);
}

async function handleUsers(req, res, clientIp) {
  // GET: Health and Metadata (Publicly Scoped)
  if (req.method === 'GET') {
    return res.status(200).json({
      success: true,
      service: 'Consolidated User & Supervisory Scope Governance API',
      status: 'active',
      version: '5.3.0',
      roles: ALLOWED_ROLES,
      timestamp: new Date().toISOString()
    });
  }

  // POST: User operations
  if (req.method === 'POST') {
    if (!verifyWatermarkIntegrityHeader(req)) {
      return sendSanitizedError(
        res,
        403,
        'Security Exception: Access denied. Digital rights anti-tamper signature missing or invalid.'
      );
    }

    const sanitizedBody = sanitizePayload(req.body || {});
    const { action, email, role, name, designation, teamName, captainKey, managerKey } = sanitizedBody;

    if (!action) {
      return sendSanitizedError(res, 400, 'Action is required.');
    }

    // Get governance data for user operations
    const { data: govData } = await readDomain('governance');
    const users = Array.isArray(govData.users) ? [...govData.users] : [];

    switch (action) {
      case 'list':
        return res.status(200).json({
          success: true,
          users: users.map((u) => ({
            name: u.name,
            email: u.email,
            role: u.role,
            teamName: u.teamName,
            designation: u.designation,
            status: u.status
          }))
        });

      case 'update_status':
        if (!verifyAuthorizedAdminOrSession(req)) {
          return sendSanitizedError(res, 401, 'Admin authorization required.');
        }
        if (!email || !role) {
          return sendSanitizedError(res, 400, 'Email and role are required.');
        }
        const userIdx = users.findIndex((u) => (u.email || '').toLowerCase() === email.toLowerCase());
        if (userIdx === -1) {
          return sendSanitizedError(res, 404, 'User not found.');
        }
        users[userIdx].status = role === 'inactive' ? 'inactive' : 'active';
        return res.status(200).json({
          success: true,
          message: 'User status updated',
          user: { name: users[userIdx].name, email: users[userIdx].email, status: users[userIdx].status }
        });

      default:
        return sendSanitizedError(res, 400, `Unknown action: ${action}`);
    }
  }

  return sendSanitizedError(res, 405, `Method ${req.method} not allowed.`);
}

async function handleProductivity(req, res, clientIp) {
  // GET: Health and Metadata (Masked Internal Sheet ID)
  if (req.method === 'GET') {
    return res.status(200).json({
      success: true,
      mode: 'consolidated_serverless',
      service: 'Consolidated Telephony Productivity Sync Service',
      status: 'healthy',
      timestamp: new Date().toISOString()
    });
  }

  // POST: Telephony data handling
  if (req.method === 'POST') {
    const hasValidIntegrity = verifyWatermarkIntegrityHeader(req);
    if (!hasValidIntegrity) {
      return sendSanitizedError(
        res,
        403,
        'Security Exception: Access denied. Digital rights anti-tamper signature missing or invalid.'
      );
    }

    const isAuthorized = verifyAuthorizedAdminOrSession(req);
    if (!isAuthorized) {
      return sendSanitizedError(
        res,
        401,
        'Authentication Failed: Valid administrator credentials or session token required.'
      );
    }

    try {
      const sanitizedBody = sanitizePayload(req.body || {});
      const { action, rows, mappings } = sanitizedBody;

      if (!action) {
        return sendSanitizedError(res, 400, 'Parameter "action" is required.');
      }

      if (action === 'upload_telephony') {
        if (!Array.isArray(rows)) {
          return sendSanitizedError(res, 400, 'Invalid rows payload: expected an array.');
        }

        if (rows.length > MAX_ROWS_PER_BATCH) {
          return sendSanitizedError(
            res,
            413,
            `Payload too large: maximum allowed records per batch is ${MAX_ROWS_PER_BATCH}.`
          );
        }

        // Validate array elements
        for (let i = 0; i < Math.min(rows.length, 50); i++) {
          if (!rows[i] || typeof rows[i] !== 'object') {
            return sendSanitizedError(res, 400, `Malformed record at index ${i}: expected object.`);
          }
        }

        // TODO: Implement actual telephony data persistence
        return res.status(200).json({
          success: true,
          message: 'Telephony data received',
          recordCount: rows.length,
          processedAt: new Date().toISOString()
        });
      }

      if (action === 'upload_qa') {
        if (!Array.isArray(rows)) {
          return sendSanitizedError(res, 400, 'Invalid rows payload: expected an array.');
        }

        return res.status(200).json({
          success: true,
          message: 'QA data received',
          recordCount: rows.length,
          processedAt: new Date().toISOString()
        });
      }

      return sendSanitizedError(res, 400, `Unknown action: ${action}`);
    } catch (err) {
      console.error('Consolidated productivity error:', err);
      return sendSanitizedError(res, 500, 'Failed to process productivity data.', err);
    }
  }

  return sendSanitizedError(res, 405, `Method ${req.method} not allowed.`);
}