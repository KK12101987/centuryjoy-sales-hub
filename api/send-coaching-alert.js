// api/send-coaching-alert.js
// Vercel Serverless Function to dispatch Coaching Ticketing Lifecycle Emails:
// 1. 'raised'       -> Coaching Request Raised (To: Nabonita Roy, CC: Arpan Ghosh, Arindam Mitra, Manager, Subjected QA)
// 2. 'scheduled'    -> Coaching Accepted & GMeet Invite (To: RM & Captain, CC: Nabonita, Arpan, Arindam, Manager, Subjected QA)
// 3. 'acknowledged' -> RM & Captain Sign-Off Completed (To: Nabonita Roy, CC: Arpan Ghosh, Arindam Mitra, Manager, Subjected QA)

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

function buildCoachingEmailContent(type, data) {
  const safeId = escapeHtml(data.ticketId || 'CT-0000');
  const safeRm = escapeHtml(data.rmName || 'Relationship Manager');
  const safeTeam = escapeHtml(data.teamName || 'Digital Joy');
  const safeRaisedBy = escapeHtml(data.raisedBy || 'Supervisor');
  const safeManager = escapeHtml(data.managerName || 'Senior Manager');
  const safeCaptain = escapeHtml(data.captainName || '—');
  const safeQa = escapeHtml(data.targetAuditor || 'QA Team');
  const safeFocus = escapeHtml(data.focus || 'QA & Telephony Improvement');
  const safeNotes = escapeHtml(data.notes || '—');
  const safeMeet = escapeHtml(data.gmeetLink || '');
  const safeSched = escapeHtml(data.scheduledAt || data.date || 'TBD');
  const safeAcceptedBy = escapeHtml(data.acceptedBy || 'QA Team');
  const safeRmSign = escapeHtml(data.rmSignedBy || data.rmName || 'RM');
  const safeCapSign = escapeHtml(data.captainSignedBy || data.captainName || 'Captain');

  if (type === 'scheduled') {
    const subject = `[GMeet Scheduled ${data.ticketId || ''}] Coaching Session for ${data.rmName || 'RM'} (${data.teamName || ''})`.trim();
    const text = [
      `Hello Team,`,
      ``,
      `Coaching Request ${data.ticketId} for ${data.rmName} (${data.teamName}) has been accepted by ${data.acceptedBy}.`,
      `Scheduled Date & Time: ${data.scheduledAt || data.date || 'TBD'}`,
      `Google Meet Link: ${data.gmeetLink || 'N/A'}`,
      `Trainer / QA: ${data.acceptedBy}`,
      `Coaching Focus: ${data.focus || 'QA & Telephony Improvement'}`,
      ``,
      `Post completion of the session, please log into Century Joy Dashboard and acknowledge/sign off Ticket ${data.ticketId}.`
    ].join('\n');

    const html = `
      <div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#0f172a;">
        <div style="background:linear-gradient(135deg,#059669,#0d9488);color:#fff;padding:18px 22px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">Century Joy Coaching Ticketing</div>
          <h2 style="margin:4px 0 0;font-size:18px;">Google Meet Scheduled — ${safeId}</h2>
        </div>
        <div style="padding:20px 22px;font-size:13px;line-height:1.6;">
          <p>Hello Team,</p>
          <p>Coaching Request <strong>${safeId}</strong> for <strong>${safeRm} (${safeTeam})</strong> has been accepted by <strong>${safeAcceptedBy}</strong>.</p>
          <table style="width:100%;border-collapse:collapse;margin:14px 0;background:#f8fafc;border-radius:8px;">
            <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Scheduled Date &amp; Time</td><td style="padding:8px 12px;">${safeSched}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Google Meet Link</td><td style="padding:8px 12px;"><a href="${safeMeet}" style="color:#0284c7;font-weight:700;">${safeMeet}</a></td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Trainer / QA</td><td style="padding:8px 12px;">${safeAcceptedBy}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Coaching Focus</td><td style="padding:8px 12px;">${safeFocus}</td></tr>
          </table>
          <p style="font-size:12px;color:#475569;">Post completion of the session, please log into the Century Joy Dashboard and <strong>Sign Off / Acknowledge</strong> Ticket ${safeId}.</p>
        </div>
      </div>
    `;
    return { subject, text, html };
  }

  if (type === 'acknowledged') {
    const subject = `[Coaching Signed Off ${data.ticketId || ''}] ${data.rmName || 'RM'} (${data.teamName || ''}) — Ready for Closure`.trim();
    const text = [
      `Dear Nabonita,`,
      ``,
      `Coaching Ticket ${data.ticketId} for ${data.rmName} (${data.teamName}) has been signed off and acknowledged.`,
      `RM Sign-Off: ${data.rmSignedBy || data.rmName} (${data.rmSignedAt || ''})`,
      data.requiresCaptainSignOff ? `Captain Sign-Off: ${data.captainSignedBy || data.captainName} (${data.captainSignedAt || ''})` : `Captain Sign-Off: Not required (No active Captain appointed)`,
      `Coaching Focus: ${data.focus || ''}`,
      `Notes: ${data.notes || ''}`,
      ``,
      `This ticket is now ready to be Closed in the Century Joy Dashboard by QA / Nabonita Roy / Arindam Mitra.`
    ].join('\n');

    const html = `
      <div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#0f172a;">
        <div style="background:linear-gradient(135deg,#2563eb,#4f46e5);color:#fff;padding:18px 22px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">Century Joy Coaching Ticketing</div>
          <h2 style="margin:4px 0 0;font-size:18px;">Coaching Acknowledged &amp; Signed Off — ${safeId}</h2>
        </div>
        <div style="padding:20px 22px;font-size:13px;line-height:1.6;">
          <p>Dear Nabonita,</p>
          <p>The coaching session for <strong>${safeRm} (${safeTeam})</strong> under Ticket <strong>${safeId}</strong> has been formally acknowledged and signed off:</p>
          <table style="width:100%;border-collapse:collapse;margin:14px 0;background:#f8fafc;border-radius:8px;">
            <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">RM Sign-Off</td><td style="padding:8px 12px;color:#059669;font-weight:700;">✓ ${safeRmSign}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Captain Sign-Off</td><td style="padding:8px 12px;">${data.requiresCaptainSignOff ? `<span style="color:#059669;font-weight:700;">✓ ${safeCapSign}</span>` : 'Not required (No active Captain appointed)'}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Coaching Focus</td><td style="padding:8px 12px;">${safeFocus}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Session Notes</td><td style="padding:8px 12px;">${safeNotes}</td></tr>
          </table>
          <p style="font-size:12px;color:#475569;">This ticket is now ready to be <strong>Closed</strong> in the Century Joy Dashboard by QA / Nabonita Roy / Arindam Mitra.</p>
        </div>
      </div>
    `;
    return { subject, text, html };
  }

  // Default: 'raised'
  const subject = `[Coaching Request ${data.ticketId || ''}] RM: ${data.rmName || 'RM'} (${data.teamName || ''}) — Raised by ${data.raisedBy || 'Supervisor'}`.trim();
  const text = [
    `Dear Nabonita,`,
    ``,
    `A new QA Coaching Request has been raised in the Century Joy Dashboard:`,
    `Ticket ID: ${data.ticketId}`,
    `RM Name & Team: ${data.rmName} (${data.teamName})`,
    `Captain: ${data.captainName || '—'} | Senior Manager: ${data.managerName || '—'}`,
    `Raised By: ${data.raisedBy}`,
    `Subjected QA Auditor: ${data.targetAuditor || 'QA Team'}`,
    `Coaching Focus / Reason: ${data.focus || ''}`,
    `Notes: ${data.notes || ''}`,
    ``,
    `Please open Coaching Tickets in the Century Joy Dashboard to accept this request and share the Google Meet link.`
  ].join('\n');

  const html = `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#0f172a;">
      <div style="background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;padding:18px 22px;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">Century Joy Coaching Ticketing</div>
        <h2 style="margin:4px 0 0;font-size:18px;">New Coaching Request Raised — ${safeId}</h2>
      </div>
      <div style="padding:20px 22px;font-size:13px;line-height:1.6;">
        <p>Dear Nabonita,</p>
        <p>A new <strong>QA Coaching Request</strong> has been raised in the Century Joy Dashboard and requires acceptance &amp; Google Meet scheduling:</p>
        <table style="width:100%;border-collapse:collapse;margin:14px 0;background:#f8fafc;border-radius:8px;">
          <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">RM Name &amp; Team</td><td style="padding:8px 12px;">${safeRm} (${safeTeam})</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Raised By</td><td style="padding:8px 12px;">${safeRaisedBy}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Manager / Captain</td><td style="padding:8px 12px;">${safeManager} / ${safeCaptain}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Subjected QA Auditor</td><td style="padding:8px 12px;">${safeQa}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Focus Area</td><td style="padding:8px 12px;">${safeFocus}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;color:#475569;">Notes</td><td style="padding:8px 12px;">${safeNotes}</td></tr>
        </table>
        <p style="font-size:12px;color:#475569;">Please open the <strong>Coaching Tickets</strong> tab in the Century Joy Dashboard to accept this request and share the Google Meet link.</p>
      </div>
    </div>
  `;
  return { subject, text, html };
}

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return sendSanitizedError(res, 405, `Method ${req.method} not allowed.`);
  }

  if (!verifyWatermarkIntegrityHeader(req)) {
    return sendSanitizedError(res, 403, 'Security Exception: Access denied. Digital rights anti-tamper signature missing or invalid.');
  }

  const session = verifySessionCookie(req);
  if (!session) {
    return sendSanitizedError(res, 401, 'Authentication required to dispatch coaching notifications.');
  }

  const clientIp = getTrustedClientIp(req);
  const ipRateLimit = checkRateLimit(`coaching_alert_ip_${clientIp}`, 20, 600000);
  if (!ipRateLimit.allowed) {
    res.setHeader('Retry-After', String(ipRateLimit.retryAfter));
    return sendSanitizedError(res, 429, `Too many requests. Please wait ${ipRateLimit.retryAfter} seconds.`);
  }

  const body = sanitizePayload(req.body || {});
  const type = ['raised', 'scheduled', 'acknowledged'].includes(body.type) ? body.type : 'raised';

  const normalizeEmails = (arr) =>
    Array.from(
      new Set(
        (Array.isArray(arr) ? arr : typeof arr === 'string' ? arr.split(/[,;]+/) : [])
          .map((e) => String(e).trim().toLowerCase())
          .filter((e) => EMAIL_REGEX.test(e) && e.length <= 254)
      )
    );

  const validTo = normalizeEmails(body.to);
  const validCc = normalizeEmails(body.cc).filter((e) => !validTo.includes(e));

  if (validTo.length === 0) {
    return sendSanitizedError(res, 400, 'At least one valid TO recipient is required.');
  }

  const { subject, text, html } = buildCoachingEmailContent(type, body);

  const smtpUser = String(process.env.SMTP_USER || '').trim() || String(process.env.GMAIL_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').trim() || String(process.env.GMAIL_PASS || '').trim();

  if (!smtpUser || !smtpPass) {
    return res.status(200).json({
      success: true,
      delivered: false,
      reason: 'SMTP credentials not configured on server; client fallback ready.',
      subject,
      to: validTo,
      cc: validCc
    });
  }

  try {
    const smtpHost = String(process.env.SMTP_HOST || '').trim() || 'smtp.gmail.com';
    const smtpPort = Number(String(process.env.SMTP_PORT || '').trim()) || 465;
    const smtpSecure = String(process.env.SMTP_SECURE || '').trim();
    const smtpFrom = String(process.env.SMTP_FROM || '').trim();
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure !== 'false',
      auth: { user: smtpUser, pass: smtpPass }
    });

    await transporter.sendMail({
      from: smtpFrom || `"Century Joy Coaching Desk" <${smtpUser}>`,
      to: validTo.join(', '),
      cc: validCc.length > 0 ? validCc.join(', ') : undefined,
      replyTo: body.replyTo && EMAIL_REGEX.test(String(body.replyTo)) ? String(body.replyTo) : undefined,
      subject,
      text,
      html
    });

    return res.status(200).json({ success: true, delivered: true, to: validTo, cc: validCc });
  } catch (err) {
    return sendSanitizedError(res, 500, 'Failed to dispatch coaching notification email.', err);
  }
}
