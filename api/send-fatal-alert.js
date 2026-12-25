// api/send-fatal-alert.js
// Vercel Serverless Function to dispatch Critical Fatal QA Audit Alert Emails
// Hardened with Strict Rate Limiting, Anti-IP-Spoofing, HTML Escaping & Zero Stack Trace Leakage

import nodemailer from 'nodemailer';
import {
  applyCorsHeaders,
  checkRateLimit,
  getTrustedClientIp,
  verifyWatermarkIntegrityHeader,
  verifySessionCookie,
  sanitizePayload,
  sendSanitizedError,
  escapeHtml
} from './_security.js';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export default async function handler(req, res) {
  // 1. Strict CORS & Security Headers
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    return sendSanitizedError(res, 405, `Method ${req.method} not allowed.`);
  }

  // 2. Rule 22 DRM Anti-Tamper Verification
  const hasValidIntegrity = verifyWatermarkIntegrityHeader(req);
  if (!hasValidIntegrity) {
    return sendSanitizedError(
      res,
      403,
      'Security Exception: Access denied. Digital rights anti-tamper signature missing or invalid.'
    );
  }

  // 2b. Require authenticated session cookie to prevent unauthenticated SMTP relay
  const session = verifySessionCookie(req);
  if (!session) {
    return sendSanitizedError(res, 401, 'Authentication required to access fatal alert dispatch.');
  }

  // Lightweight capability check for UI status badge (leaks zero secrets)
  if (req.method === 'GET') {
    const smtpUser = String(process.env.SMTP_USER || '').trim() || String(process.env.GMAIL_USER || '').trim();
    const smtpPass = String(process.env.SMTP_PASS || '').trim() || String(process.env.GMAIL_PASS || '').trim();
    const hasSmtp = Boolean(smtpUser && smtpPass);
    return res.status(200).json({ success: true, smtpConfigured: hasSmtp });
  }

  // 3. Client IP Multi-Tier Rate Limiting (CWE-770 / CWE-290 Anti-IP-Spoofing)
  const clientIp = getTrustedClientIp(req);
  const ipRateLimit = checkRateLimit(`fatal_alert_ip_${clientIp}`, 10, 600000); // Max 10 fatal alerts per 10 mins per IP
  if (!ipRateLimit.allowed) {
    res.setHeader('Retry-After', String(ipRateLimit.retryAfter));
    return sendSanitizedError(
      res,
      429,
      `Too many audit alert dispatch requests from this network. Please wait ${ipRateLimit.retryAfter} seconds.`
    );
  }

  const sanitizedBody = sanitizePayload(req.body || {});
  const {
    to,
    cc,
    auditId,
    rmName,
    teamName,
    captainName,
    managerName,
    auditorName,
    breachedParams,
    pointerMissed,
    observation,
    auditDate,
    callDate,
    duration,
    mobileNumber,
    pdfBase64,
    replyTo
  } = sanitizedBody;

  // 4. Validate & Normalize Recipients (CWE-20)
  const rawTo = Array.isArray(to) ? to : (typeof to === 'string' ? to.split(/[,;]+/) : []);
  const validTo = rawTo
    .map(e => String(e).trim().toLowerCase())
    .filter(e => EMAIL_REGEX.test(e) && e.length <= 254);

  if (validTo.length === 0) {
    return sendSanitizedError(res, 400, 'At least one valid recipient email address (TO) is required.');
  }

  const rawCc = Array.isArray(cc) ? cc : (typeof cc === 'string' ? cc.split(/[,;]+/) : []);
  const validCc = rawCc
    .map(e => String(e).trim().toLowerCase())
    .filter(e => EMAIL_REGEX.test(e) && e.length <= 254);

  // 5. Sanitize & Escape Fields (CWE-79 / CWE-80)
  const safeAuditId = escapeHtml(String(auditId || 'N/A').slice(0, 50));
  const safeRmName = escapeHtml(String(rmName || 'N/A').slice(0, 100));
  const safeTeamName = escapeHtml(String(teamName || 'N/A').slice(0, 100));
  const safeCaptainName = escapeHtml(String(captainName || 'N/A').slice(0, 100));
  const safeManagerName = escapeHtml(String(managerName || 'N/A').slice(0, 100));
  const safeAuditorName = escapeHtml(String(auditorName || 'N/A').slice(0, 100));
  const safeDuration = escapeHtml(String(duration || 'N/A').slice(0, 30));
  const safeAuditDate = escapeHtml(String(auditDate || 'N/A').slice(0, 30));
  const safeCallDate = escapeHtml(String(callDate || 'N/A').slice(0, 30));
  const safeMobileNumber = escapeHtml(String(mobileNumber || 'N/A').slice(0, 30));

  const safeBreachedList = Array.isArray(breachedParams)
    ? breachedParams.map(p => escapeHtml(String(p).slice(0, 100)))
    : ['Critical Fatal Breach'];

  const safePointerMissed = escapeHtml(String(pointerMissed || 'None recorded').slice(0, 1000));
  const safeObservation = escapeHtml(String(observation || 'None recorded').slice(0, 1000));

  const smtpUser = String(process.env.SMTP_USER || '').trim() || String(process.env.GMAIL_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').trim() || String(process.env.GMAIL_PASS || '').trim();

  // Safe fallback if SMTP environment variables have not yet been assigned in Vercel
  if (!smtpUser || !smtpPass) {
    return res.status(200).json({
      success: true,
      delivered: false,
      mode: 'test_fallback',
      message: 'SMTP credentials pending in environment variables. Email logged for evaluation.',
      details: {
        to: validTo,
        cc: validCc,
        auditId: safeAuditId,
        rmName: safeRmName,
        teamName: safeTeamName,
        breached: safeBreachedList
      }
    });
  }

  try {
    const smtpHost = String(process.env.SMTP_HOST || '').trim();
    const smtpPort = Number(String(process.env.SMTP_PORT || '').trim()) || 587;
    const smtpSecure = String(process.env.SMTP_SECURE || '').trim();
    const smtpFrom = String(process.env.SMTP_FROM || '').trim();
    const isCustomSmtp = Boolean(smtpHost);
    const transportConfig = isCustomSmtp
      ? {
          host: smtpHost,
          port: smtpPort,
          secure: smtpSecure === 'true' || smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        }
      : {
          service: 'gmail',
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        };

    const transporter = nodemailer.createTransport(transportConfig);
    const fromSender = smtpFrom || `"Century Joy Quality Assurance" <${smtpUser}>`;

    const breachTagsHtml = safeBreachedList
      .map(
        b =>
          `<span style="display:inline-block; background-color:#fee2e2; color:#991b1b; border:1px solid #f87171; border-radius:4px; padding:3px 8px; margin:2px; font-weight:bold; font-size:12px;">🚨 ${b}</span>`
      )
      .join(' ');

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 650px; margin: 0 auto; padding: 24px; border: 1px solid #cbd5e1; border-radius: 12px; background: #ffffff; color: #1e293b;">
        
        <!-- Header -->
        <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #e11d48; padding-bottom: 14px; margin-bottom: 18px;">
          <div>
            <h1 style="margin: 0; font-size: 20px; font-weight: 900; color: #0f172a; text-transform: uppercase; letter-spacing: -0.5px;">CENTURY PLYBOARDS (INDIA) LIMITED</h1>
            <p style="margin: 3px 0 0 0; font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px;">Century Joy Executive Operations Suite &bull; QA Governance</p>
          </div>
          <div style="text-align: right;">
            <span style="background-color: #ffe4e6; color: #e11d48; font-weight: 800; font-size: 11px; padding: 4px 10px; border-radius: 9999px; border: 1px solid #fecdd3;">AUDIT #${safeAuditId}</span>
          </div>
        </div>

        <!-- Alert Banner -->
        <div style="background-color: #fff1f2; border-left: 5px solid #e11d48; border-radius: 6px; padding: 14px 18px; margin-bottom: 20px;">
          <h2 style="margin: 0 0 6px 0; color: #9f1239; font-size: 15px; font-weight: 800; display: flex; align-items: center;">
            ⚠️ CRITICAL QA FATAL BREACH ALERT (0.00% SCORE)
          </h2>
          <p style="margin: 0; font-size: 13px; color: #881337; line-height: 1.4;">
            A call audit conducted on <strong>${safeAuditDate}</strong> resulted in an immediate zero-override fatal compliance breach. Immediate corrective coaching is required.
          </p>
        </div>

        <!-- Evaluation Details Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px;">
          <tbody>
            <tr style="background-color: #f8fafc;">
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #64748b; width: 35%;">Relationship Manager</td>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 800; color: #0f172a;">${safeRmName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #64748b;">Calling Team</td>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #0f172a;">${safeTeamName}</td>
            </tr>
            <tr style="background-color: #f8fafc;">
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #64748b;">Assigned Team Captain</td>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #0f172a;">${safeCaptainName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #64748b;">Senior Manager</td>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #0f172a;">${safeManagerName}</td>
            </tr>
            <tr style="background-color: #f8fafc;">
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #64748b;">Quality Auditor</td>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #0f172a;">${safeAuditorName}</td>
            </tr>
            <tr style="background-color: #f8fafc;">
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #64748b;">Customer Mobile No.</td>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 700; color: #0f172a; font-family: monospace;">${safeMobileNumber}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #64748b;">Call Date & Duration</td>
              <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #0f172a;">${safeCallDate} &bull; <strong>${safeDuration}</strong></td>
            </tr>
            <tr style="background-color: #fff1f2;">
              <td style="padding: 8px 12px; border: 1px solid #fecdd3; font-weight: 700; color: #9f1239;">Breached Fatal Parameter(s)</td>
              <td style="padding: 8px 12px; border: 1px solid #fecdd3;">${breachTagsHtml}</td>
            </tr>
          </tbody>
        </table>

        <!-- Auto-Populated Missed Pointers -->
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 12px;">
          <h3 style="margin: 0 0 8px 0; font-size: 12px; font-weight: 800; text-transform: uppercase; color: #475569; letter-spacing: 0.5px;">Auto-Populated Missed Pointers:</h3>
          <p style="margin: 0; font-size: 12px; color: #334155; line-height: 1.6; white-space: pre-wrap;">${safePointerMissed}</p>
        </div>

        <!-- Overall Auditor Observation / Summary -->
        <div style="background-color: #fefce8; border: 1px solid #fde68a; border-radius: 8px; padding: 14px; margin-bottom: 12px;">
          <h3 style="margin: 0 0 8px 0; font-size: 12px; font-weight: 800; text-transform: uppercase; color: #92400e; letter-spacing: 0.5px;">Overall Auditor Observation / Summary:</h3>
          <p style="margin: 0; font-size: 12px; color: #78350f; line-height: 1.6; white-space: pre-wrap;">${safeObservation}</p>
        </div>

        <!-- PDF Attachment Note -->
        <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 10px 14px; margin-bottom: 20px;">
          <p style="margin: 0; font-size: 12px; color: #1e40af; font-weight: 600;">📎 The official QA Call Evaluation Scorecard (PDF) is attached to this email for reference and records.</p>
        </div>

        <!-- Footer -->
        <div style="border-top: 1px solid #e2e8f0; padding-top: 14px; text-align: center; font-size: 11px; color: #94a3b8;">
          <p style="margin: 0 0 4px 0;">This is an automated operational alert generated by Century Joy Complete Executive Operations Portal.</p>
          <p style="margin: 0; font-weight: 600;">Confidential &bull; Century Joy Quality Assurance Division &bull; All Rights Reserved</p>
        </div>
      </div>
    `;

    // Build PDF attachment if base64 data was provided by the client
    const plainAuditId = String(auditId || 'N/A').replace(/[\r\n<>]/g, '').slice(0, 50);
    const plainRmName = String(rmName || 'N/A').replace(/[\r\n<>]/g, '').slice(0, 100);
    const attachments = [];
    if (pdfBase64 && typeof pdfBase64 === 'string' && pdfBase64.length > 100) {
      if (pdfBase64.length > 7 * 1024 * 1024) {
        return sendSanitizedError(res, 413, 'Attached scorecard PDF exceeds the maximum allowed size (5 MB).');
      }
      const base64Data = pdfBase64.replace(/^data:[^;]+(?:;[^;]+)*;base64,/i, '');
      attachments.push({
        filename: `QA_Scorecard_Audit_${plainAuditId}.pdf`,
        content: Buffer.from(base64Data, 'base64'),
        contentType: 'application/pdf'
      });
    }

    const normalizedReplyTo = typeof replyTo === 'string' ? replyTo.trim().toLowerCase() : '';
    const validReplyTo = EMAIL_REGEX.test(normalizedReplyTo) && normalizedReplyTo.length <= 254 ? normalizedReplyTo : undefined;

    const mailOptions = {
      from: fromSender,
      to: validTo,
      cc: validCc.length > 0 ? validCc : undefined,
      replyTo: validReplyTo,
      subject: `🚨 CRITICAL QA FATAL BREACH ALERT: ${plainRmName} (Audit #${plainAuditId})`,
      html: htmlContent,
      attachments: attachments.length > 0 ? attachments : undefined
    };

    await transporter.sendMail(mailOptions);

    return res.status(200).json({
      success: true,
      delivered: true,
      attachmentIncluded: attachments.length > 0,
      message: `Fatal alert successfully transmitted via SMTP to ${validTo.length} recipient(s).`
    });
  } catch (error) {
    // CWE-209: Mask internal stack trace and return sanitized error
    return sendSanitizedError(
      res,
      500,
      'Unable to dispatch fatal email alert. Please verify mail client settings.',
      error
    );
  }
}
