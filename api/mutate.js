// api/mutate.js
// Unified Hardened Cloud Mutation Gateway (Private Vercel Blob + RBAC + Rule 22/23)

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import {
  applyCorsHeaders,
  checkRateLimit,
  getTrustedClientIp,
  verifyWatermarkIntegrityHeader,
  sanitizePayload,
  sendSanitizedError,
  verifySessionCookie,
  verifyAdminAuthorization,
  hashPassword,
  generateTemporaryPassword,
  escapeHtml
} from './_security.js';
import {
  readDomain,
  updateDomain,
  bumpManifestVersions,
  decompressGzipJson,
  sanitizeUserForClient
} from './_store.js';
import { extractQaParameters, normalizeQaAuditForSync } from '../src/utils/qaHelpers.js';
import { canonicalNameKey } from '../src/utils/attendanceHelpers.js';
import { normalizeTeamName } from '../src/utils/trainingHelpers.js';

const require = createRequire(import.meta.url);
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const ALLOWED_ROLES = ['admin', 'manager', 'captain', 'rm', 'hr_trainer', 'auditor', 'viewer'];
const AUTHORIZED_AUDITOR_EMAILS = [
  'nabonita.roy@centuryply.com',
  'arindam.centuryply@gmail.com',
  'sayanbanik.centuryply@gmail.com',
  'arnabcenturyply2024@gmail.com'
];

function isDevUser(u) {
  if (!u) return false;
  const email = (u.email || '').toLowerCase();
  const desig = (u.designation || '').toLowerCase();
  return email === 'kushal.centuryply@gmail.com' || email.includes('kushal') || desig.includes('developer');
}

function normMobile10(val) {
  const digits = String(val || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function canonicalEmployeeNameKey(name = '') {
  const key = canonicalNameKey(name);
  if (key === 'shreyadiwanji') return 'sreyadiwanji';
  return key;
}

// Alias for backward compatibility in lifecycle sync
const getLifecycleNameKey = canonicalEmployeeNameKey;

function isSameEmployeeName(a = '', b = '') {
  const aTrim = String(a || '').trim().toLowerCase();
  const bTrim = String(b || '').trim().toLowerCase();
  if (!aTrim || !bTrim) return false;
  if (aTrim === bTrim) return true;
  const aKey = canonicalEmployeeNameKey(aTrim);
  const bKey = canonicalEmployeeNameKey(bTrim);
  return Boolean(aKey && bKey && aKey === bKey);
}

function isPlaceholderTeam(val) {
  const s = String(val || '').trim().toLowerCase();
  return !s || s === 'unity' || s === 'centuryjoy' || s === 'digital joy';
}

function isPlaceholderCaptain(val) {
  const s = String(val || '').trim().toLowerCase();
  return !s || s === 'direct supervision';
}

function isPlaceholderManager(val) {
  const s = String(val || '').trim().toLowerCase();
  return !s || s === 'executive';
}

function removeFromHierarchyTree(tree, rmName) {
  if (!tree || !rmName) return;
  for (const mk of Object.keys(tree)) {
    const capMap = tree[mk];
    if (!capMap || typeof capMap !== 'object') continue;
    for (const ck of Object.keys(capMap)) {
      if (!Array.isArray(capMap[ck])) continue;
      capMap[ck] = capMap[ck].filter((ag) => !isSameEmployeeName(ag, rmName));
    }
  }
}

function removeFromHierarchyLookup(lookup, rmName) {
  if (!lookup || !rmName) return;
  for (const k of Object.keys(lookup)) {
    if (isSameEmployeeName(k, rmName) || isSameEmployeeName(lookup[k]?.member, rmName)) {
      delete lookup[k];
    }
  }
}

function placeInHierarchy(hierarchy, rmName, managerName, captainName, teamName, isPhysical) {
  if (!hierarchy) return;
  hierarchy.tree = hierarchy.tree || {};
  hierarchy.lookup = hierarchy.lookup || {};
  removeFromHierarchyTree(hierarchy.tree, rmName);
  removeFromHierarchyLookup(hierarchy.lookup, rmName);
  if (isPhysical) return;
  if (!managerName || isPlaceholderManager(managerName) || !teamName || isPlaceholderTeam(teamName)) return;
  const capKey = (captainName && !isPlaceholderCaptain(captainName)) ? captainName : teamName;
  hierarchy.tree[managerName] = hierarchy.tree[managerName] || {};
  hierarchy.tree[managerName][capKey] = hierarchy.tree[managerName][capKey] || [];
  if (!hierarchy.tree[managerName][capKey].some((ag) => isSameEmployeeName(ag, rmName))) {
    hierarchy.tree[managerName][capKey].push(rmName);
  }
  hierarchy.lookup[rmName.toLowerCase()] = {
    manager: managerName,
    captain: capKey,
    member: rmName,
    team: teamName
  };
}

function dedupeRmDirectoryList(rawDir = [], userList = []) {
  const userByName = new Map();
  const userByCanon = new Map();
  const userByMob = new Map();
  const dialerOwnerFromUsers = new Map();

  for (const u of userList || []) {
    const nm = String(u.rmName || u.name || '').trim().toLowerCase();
    const cKey = canonicalEmployeeNameKey(nm);
    const mob = normMobile10(u.mobile);
    if (nm) userByName.set(nm, u);
    if (cKey && !userByCanon.has(cKey)) userByCanon.set(cKey, u);
    if (mob) userByMob.set(mob, u);
    if (u.dialerId && nm) dialerOwnerFromUsers.set(String(u.dialerId).trim().toLowerCase(), nm);
  }

  // Group by canonical employee name first (so distinct employees sharing a mobile are never merged);
  // fall back to 10-digit mobile only when rm_name is absent.
  const groups = new Map();

  for (const r of rawDir || []) {
    if (!r) continue;
    const nm = String(r.rm_name || '').trim().toLowerCase();
    const cKey = canonicalEmployeeNameKey(nm);
    const mob = normMobile10(r.mobile_number);
    if (!nm && !mob) continue;

    const gKey = cKey ? `name:${cKey}` : (nm ? `raw:${nm}` : `mob:${mob}`);
    if (!groups.has(gKey)) groups.set(gKey, []);
    groups.get(gKey).push(r);
  }

  const cleaned = [];
  for (const rows of groups.values()) {
    const first = rows[0];
    const nm = String(first.rm_name || '').trim().toLowerCase();
    const cKey = canonicalEmployeeNameKey(nm);
    const mob = normMobile10(first.mobile_number);
    const uMatch = (nm && userByName.get(nm)) || (cKey && userByCanon.get(cKey)) || (!cKey && mob && userByMob.get(mob)) || null;
    const uDialer = String(uMatch?.dialerId || '').trim();
    const placeholderDialer = nm.replace(/\s+/g, '_');

    let bestDialer = uDialer;
    if (!bestDialer) {
      const candidate = rows.find((x) => {
        const d = String(x.dialer_id || '').trim();
        if (!d || d.toLowerCase() === placeholderDialer) return false;
        const owner = dialerOwnerFromUsers.get(d.toLowerCase());
        return !owner || owner === nm;
      });
      bestDialer = candidate?.dialer_id || rows.find((x) => x.dialer_id)?.dialer_id || '';
    }

    const merged = { ...first };
    for (const r of rows) {
      if (r.status === 'active') merged.status = 'active';
      if (r.rm_name) merged.rm_name = r.rm_name;
      if (r.employee_id) merged.employee_id = r.employee_id;
      if (r.emp_id) merged.emp_id = r.emp_id;
      if (r.dialer_number) merged.dialer_number = r.dialer_number;
      if (r.mobile_number) merged.mobile_number = normMobile10(r.mobile_number) || r.mobile_number;
      if (r.joining_date) merged.joining_date = r.joining_date;
      if (r.leaving_date) merged.leaving_date = r.leaving_date;
      if (r.waba_status) merged.waba_status = r.waba_status;
      if (r.email) merged.email = r.email;
      if (r.team_name) merged.team_name = normalizeTeamName(r.team_name);
      if (r.captain_name) merged.captain_name = r.captain_name;
      if (r.manager_name) merged.manager_name = r.manager_name;
      if (r.designation) merged.designation = r.designation;
      if (r.pool) merged.pool = r.pool;
      if (r.isPhysical !== undefined) merged.isPhysical = Boolean(r.isPhysical);
    }
    if (merged.employee_id && !merged.emp_id) merged.emp_id = merged.employee_id;
    if (merged.emp_id && !merged.employee_id) merged.employee_id = merged.emp_id;
    if (bestDialer) merged.dialer_id = bestDialer;
    if (uMatch?.teamName) merged.team_name = normalizeTeamName(uMatch.teamName);
    if (uMatch?.email && merged.email !== '') merged.email = uMatch.email;
    cleaned.push(merged);
  }
  return cleaned;
}

function upsertUserIntoRmDirectory(cur, userObj) {
  const nextDir = [...(cur.rmDirectory || [])];
  if (!userObj || (userObj.role !== 'rm' && !(userObj.role === 'captain' && userObj.dialerId))) {
    return nextDir;
  }
  const rmNameVal = String(userObj.rmName || userObj.name || '').trim();
  const dIdVal = String(userObj.dialerId || '').trim();
  const mob10 = normMobile10(userObj.mobile);
  const dIdx = nextDir.findIndex((r) =>
    (mob10 && normMobile10(r.mobile_number) === mob10) ||
    (userObj.email && (r.email || '').toLowerCase() === userObj.email.toLowerCase()) ||
    (rmNameVal && (r.rm_name || '').toLowerCase() === rmNameVal.toLowerCase())
  );
  const prev = dIdx >= 0 ? nextDir[dIdx] : null;
  const rec = {
    ...(prev || { id: Date.now() + Math.floor(Math.random() * 1000) }),
    rm_name: rmNameVal,
    dialer_id: dIdVal || prev?.dialer_id || '',
    team_name: normalizeTeamName(userObj.teamName || prev?.team_name || 'Digital Joy'),
    captain_name: userObj.role === 'captain' ? userObj.name : (userObj.captainKey || prev?.captain_name || 'Direct Supervision'),
    manager_name: (userObj.managerKey && userObj.managerKey !== 'all') ? userObj.managerKey : (prev?.manager_name || 'Direct Supervision'),
    email: userObj.email,
    mobile_number: mob10 || prev?.mobile_number || '',
    designation: userObj.designation || (userObj.role === 'captain' ? 'Team Captain' : 'Relationship Manager'),
    status: userObj.status === 'suspended' ? 'inactive' : 'active'
  };
  if (dIdx >= 0) nextDir[dIdx] = rec;
  else nextDir.push(rec);
  return dedupeRmDirectoryList(nextDir, cur.users);
}

function canConductAudits(u) {
  if (!u) return false;
  if (u.role === 'manager' || u.role === 'captain' || u.role === 'viewer') return false;
  if (u.role === 'admin') return true;
  return AUTHORIZED_AUDITOR_EMAILS.includes((u.email || '').toLowerCase().trim());
}

function buildUploadLogEntry(meta, fallbackUser) {
  const now = new Date();
  // Format IST timestamp (UTC+05:30)
  const ist = new Date(now.getTime() + 330 * 60000);
  const p2 = (n) => String(n).padStart(2, '0');
  const timestamp = `${ist.getUTCFullYear()}-${p2(ist.getUTCMonth() + 1)}-${p2(ist.getUTCDate())} ${p2(ist.getUTCHours())}:${p2(ist.getUTCMinutes())}:${p2(ist.getUTCSeconds())}`;
  const id = `UP-${ist.getUTCFullYear()}${p2(ist.getUTCMonth() + 1)}${p2(ist.getUTCDate())}-${Math.floor(Math.random() * 900 + 100)}`;
  const domain = meta?.domain || 'l2';
  const defaultSys =
    domain === 'l2' ? 'L2 Financial Approvals & Payouts'
    : domain === 'telephony' ? 'RM Outbound Telephony Calling'
    : domain === 'qa' ? 'QA Evaluations (7 QC Tools)'
    : domain === 'dialer' ? 'RM Dialer CDR Audio Stream'
    : 'Enterprise Ingestion';

  return {
    id,
    domain,
    systemName: meta?.systemName || defaultSys,
    fileName: String(meta?.fileName || 'Uploaded_Dataset.xlsx').slice(0, 180),
    uploaderName: meta?.uploaderName || fallbackUser?.name || 'Authorized User',
    uploaderRole: meta?.uploaderRole || fallbackUser?.designation || fallbackUser?.role || 'Authorized Uploader',
    timestamp,
    recordsCount: Number(meta?.recordsCount || 0),
    recordsUnit: meta?.recordsUnit || (domain === 'l2' ? 'tickets' : domain === 'telephony' ? 'calls' : domain === 'qa' ? 'audits' : 'records'),
    mode: meta?.mode || 'append',
    status: meta?.status || 'SUCCESS'
  };
}

function pickAllowedFields(obj, allowedKeys) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const out = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined) {
      out[key] = obj[key];
    }
  }
  return out;
}

function parseRowsInput(body) {
  if (body.gzRows) {
    const parsed = decompressGzipJson(body.gzRows);
    if (!Array.isArray(parsed)) throw new Error('Compressed payload must resolve to an array.');
    if (parsed.length > 10000) throw new Error('Batch exceeds maximum allowed 10,000 rows.');
    return sanitizePayload(parsed);
  }
  if (Array.isArray(body.rows)) {
    if (body.rows.length > 10000) throw new Error('Batch exceeds maximum allowed 10,000 rows.');
    return body.rows;
  }
  throw new Error('Expected rows array or compressed gzRows payload.');
}

function loadSeedQaAudits() {
  const fullPath = path.join(process.cwd(), 'src', 'data', 'seedQaAudits.json');
  try {
    return require(fullPath);
  } catch {
    return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  }
}

const CANONICAL_QA_PARAM_KEYS = [
  'greeting',
  'project_reg',
  'need_discovery',
  'upsell',
  'marketing_benefit',
  'softskills',
  'objection_handling',
  'call_closure'
];

function mergeAndNormalizeQaAudit(existing, incoming, rmDirectory = []) {
  if (!existing || typeof existing !== 'object') {
    return normalizeQaAuditForSync(incoming, rmDirectory);
  }
  const baseParams =
    existing.parameters && typeof existing.parameters === 'object' && !Array.isArray(existing.parameters)
      ? { ...existing.parameters }
      : {};
  const incomingParams =
    incoming?.parameters && typeof incoming.parameters === 'object' && !Array.isArray(incoming.parameters)
      ? { ...incoming.parameters }
      : {};
  const incomingExtracted = extractQaParameters(incoming);
  const mergedParams = { ...baseParams, ...incomingParams };
  for (const key of CANONICAL_QA_PARAM_KEYS) {
    if (incomingExtracted[key] !== '') {
      mergedParams[key] = incomingExtracted[key];
    }
  }
  if (Object.prototype.hasOwnProperty.call(mergedParams, 'overall_score')) {
    if (incoming?.is_fatal) {
      mergedParams.overall_score = 0;
    } else if (incomingExtracted.overall_score !== '') {
      mergedParams.overall_score = incomingExtracted.overall_score;
    }
  }
  return normalizeQaAuditForSync(
    {
      ...existing,
      ...incoming,
      parameters: mergedParams
    },
    rmDirectory
  );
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
    return sendSanitizedError(
      res,
      403,
      'Security Exception: Access denied. Digital rights anti-tamper signature missing or invalid.'
    );
  }

  const clientIp = getTrustedClientIp(req);
  const rateLimit = checkRateLimit(`mutate_ip_${clientIp}`, 80, 60000);
  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfter));
    return sendSanitizedError(res, 429, 'Too many write requests. Please retry shortly.');
  }

  // Authenticate caller via signed HttpOnly cookie OR ADMIN_KEY
  const session = verifySessionCookie(req);
  const hasAdminKey = verifyAdminAuthorization(req);

  let actor = null;
  let govInitial;
  try {
    ({ data: govInitial } = await readDomain('governance'));
  } catch (err) {
    const isBlob403 = /403|Forbidden|BlobError/i.test(err?.message || err?.name || '');
    return sendSanitizedError(
      res,
      isBlob403 ? 503 : 500,
      isBlob403
        ? 'Cloud storage access denied (Vercel Blob 403 Forbidden — check Vercel Blob quota/billing or token).'
        : 'Failed to read governance directory from cloud storage.',
      err
    );
  }

  if (session && session.purpose === 'session' && session.email) {
    actor = (govInitial.users || []).find(
      (u) => (u.email || '').toLowerCase() === session.email.toLowerCase()
    );
    if (!actor || actor.status === 'suspended') {
      return sendSanitizedError(res, 401, 'Authenticated user is suspended or no longer registered.');
    }
  } else if (hasAdminKey) {
    actor = { name: 'System Admin Key', email: 'admin@centuryply.com', role: 'admin', isProtected: true };
  } else {
    return sendSanitizedError(res, 401, 'Authentication required to perform mutations.');
  }

  // Extract raw compressed string before depth-bounded sanitization so large gzRows string stays intact
  const rawBody = req.body || {};
  const rawGzRows = typeof rawBody.gzRows === 'string' ? rawBody.gzRows : null;
  const bodyInput = rawGzRows ? { ...rawBody, gzRows: '[COMPRESSED]' } : rawBody;
  const body = sanitizePayload(bodyInput);
  if (rawGzRows) body.gzRows = rawGzRows;

  const { action } = body;
  if (!action || typeof action !== 'string') {
    return sendSanitizedError(res, 400, 'Mutation action is required.');
  }

  const actorEmail = (actor.email || '').toLowerCase();
  const isAdmin = actor.role === 'admin';

  try {
    // ------------------------------------------------------------------------
    // 1. L2 FINANCIAL TICKETS INGESTION (+ ATOMIC UPLOAD LOG)
    // ------------------------------------------------------------------------
    if (action === 'import_tickets') {
      const canUploadL2 = isAdmin || actor.canUploadL2 || actorEmail === 'kushal.centuryply@gmail.com' || actorEmail.includes('tanmoy');
      if (!canUploadL2) {
        return sendSanitizedError(res, 403, 'You do not have permission to upload L2 financial data.');
      }

      const newRecords = parseRowsInput(body);
      if (newRecords.length > 50000) {
        return sendSanitizedError(res, 413, 'Upload exceeds maximum 50,000 rows per batch.');
      }

      const isPrimarySuperAdmin = actorEmail === 'kushal.centuryply@gmail.com';
      if (body.mode === 'replace' && !isPrimarySuperAdmin) {
        return sendSanitizedError(res, 403, 'Only Primary Super Admin can use Replace mode. Please use Append mode.');
      }
      const mode = (body.mode === 'replace' && isPrimarySuperAdmin) ? 'replace' : 'append';
      let resultTickets = [];

      const { manifest } = await updateDomain('tickets', (existingTickets) => {
        const list = Array.isArray(existingTickets) ? existingTickets : [];
        if (mode === 'replace') {
          const tagged = newRecords.map((r, i) => ({
            ...r,
            _uid: r._uid || `upload-${Date.now()}-${i}-${r.ticketNo || i}`
          }));
          const uploadedMonths = new Set(
            tagged.map((t) => (t.l2ApprovedDate || t.createdDate || '').slice(0, 7)).filter((m) => m.length === 7)
          );
          const otherMonths = list.filter((t) => {
            const m = (t.l2ApprovedDate || t.createdDate || '').slice(0, 7);
            return !uploadedMonths.has(m);
          });
          resultTickets = [...otherMonths, ...tagged];
          return resultTickets;
        } else {
          const existingMap = new Map(list.map((t) => [t.ticketNo || t._uid, t]));
          for (let i = 0; i < newRecords.length; i++) {
            const nr = newRecords[i];
            const uid = nr._uid || `upload-${Date.now()}-${i}-${nr.ticketNo || i}`;
            const key = nr.ticketNo || uid;
            existingMap.set(key, { ...nr, _uid: uid });
          }
          resultTickets = Array.from(existingMap.values());
          return resultTickets;
        }
      });

      let latestManifest = manifest;
      let logEntry = null;
      if (body.uploadMeta) {
        logEntry = buildUploadLogEntry(
          { ...body.uploadMeta, domain: 'l2', recordsCount: newRecords.length, mode },
          actor
        );
        const qaRes = await updateDomain('qaOps', (cur) => ({
          ...cur,
          uploadHistory: [logEntry, ...(cur.uploadHistory || [])]
        }));
        latestManifest = qaRes.manifest;
      }

      return res.status(200).json({
        success: true,
        versions: latestManifest.versions,
        count: resultTickets.length,
        uploadEntry: logEntry
      });
    }

    // ------------------------------------------------------------------------
    // 2. TELEPHONY INGESTION (+ OPTIONAL RM MAPPINGS + UPLOAD LOG)
    // ------------------------------------------------------------------------
    if (action === 'import_telephony') {
      const canUploadTel = isAdmin || actor.canUploadTelephony || actorEmail === 'arindam.centuryply@gmail.com';
      if (!canUploadTel) {
        return sendSanitizedError(res, 403, 'You do not have permission to upload telephony data.');
      }

      const newRows = parseRowsInput(body);
      if (newRows.length > 50000) {
        return sendSanitizedError(res, 413, 'Telephony batch exceeds 50,000 rows limit.');
      }
      const isPrimarySuperAdmin = actorEmail === 'kushal.centuryply@gmail.com';
      if (body.mode === 'replace' && !isPrimarySuperAdmin) {
        return sendSanitizedError(res, 403, 'Only Primary Super Admin can use Replace mode. Please use Append mode.');
      }
      const mode = (body.mode === 'replace' && isPrimarySuperAdmin) ? 'replace' : 'append';

      const { data: updatedTel } = await updateDomain('telephony', (prev) => {
        const list = Array.isArray(prev) ? prev : [];
        if (mode === 'replace') {
          const uploadDates = new Set(newRows.map((r) => r.d));
          return [...newRows, ...list.filter((r) => !uploadDates.has(r.d))];
        }
        const newKeys = new Set(newRows.map((r) => `${r.r}__${r.d}`));
        return [...newRows, ...list.filter((r) => !newKeys.has(`${r.r}__${r.d}`))];
      }, { bumpManifest: false });

      let logEntry = null;
      const sideUpdates = [];
      const bumpedDomains = ['telephony'];

      if (body.uploadMeta) {
        logEntry = buildUploadLogEntry(
          { ...body.uploadMeta, domain: 'telephony', recordsCount: newRows.length, mode },
          actor
        );
        bumpedDomains.push('qaOps');
        sideUpdates.push(
          updateDomain('qaOps', (cur) => ({
            ...cur,
            uploadHistory: [logEntry, ...(cur.uploadHistory || [])]
          }), { bumpManifest: false })
        );
      }

      // Optionally upsert newly mapped RMs into rmDirectory + hierarchy atomically
      let updatedGov = null;
      if (Array.isArray(body.rmMappings) && body.rmMappings.length > 0) {
        bumpedDomains.push('governance');
        sideUpdates.push(
          updateDomain('governance', (cur) => {
            const dir = Array.isArray(cur.rmDirectory) ? [...cur.rmDirectory] : [];
            const tree = JSON.parse(JSON.stringify(cur.hierarchy?.tree || {}));
            for (const m of body.rmMappings) {
              const rmName = String(m?.rmName || '').trim();
              if (!rmName) continue;
              const cap = String(m?.captain || 'Direct Supervision').trim();
              const mgr = String(m?.manager || 'Surajit Laha').trim();
              const team = normalizeTeamName(String(m?.teamName || 'Telephony').trim());
              const idx = dir.findIndex((r) => (r.rm_name || '').toLowerCase() === rmName.toLowerCase());
              if (idx >= 0) {
                dir[idx] = { ...dir[idx], captain_name: cap, manager_name: mgr, team_name: team, status: 'active' };
              } else {
                dir.push({
                  id: Date.now() + Math.floor(Math.random() * 10000),
                  rm_name: rmName,
                  team_name: team,
                  captain_name: cap,
                  manager_name: mgr,
                  dialer_id: rmName.replace(/\s+/g, '_'),
                  designation: 'Relationship Manager',
                  status: 'active'
                });
              }
              for (const mk in tree) {
                for (const ck in tree[mk]) {
                  tree[mk][ck] = (tree[mk][ck] || []).filter((ag) => ag.toLowerCase() !== rmName.toLowerCase());
                }
              }
              if (!tree[mgr]) tree[mgr] = {};
              if (!tree[mgr][cap]) tree[mgr][cap] = [];
              if (!tree[mgr][cap].includes(rmName)) tree[mgr][cap].push(rmName);
            }
            return { ...cur, rmDirectory: dir, hierarchy: { ...(cur.hierarchy || {}), tree } };
          }, { bumpManifest: false }).then((govRes) => {
            updatedGov = { rmDirectory: govRes.data.rmDirectory, hierarchy: govRes.data.hierarchy };
            return govRes;
          })
        );
      }

      if (sideUpdates.length > 0) {
        await Promise.all(sideUpdates);
      }
      const latestManifest = await bumpManifestVersions(bumpedDomains);

      return res.status(200).json({
        success: true,
        versions: latestManifest.versions,
        count: updatedTel.length,
        uploadEntry: logEntry,
        ...(updatedGov ? { governancePatch: updatedGov } : {})
      });
    }

    // ------------------------------------------------------------------------
    // 2B. DAILY BIOMETRIC / HRMS ATTENDANCE LOG INGESTION
    // ------------------------------------------------------------------------
    if (action === 'import_daily_attendance') {
      const canUploadAtt = isAdmin || actor.role === 'hr_trainer' || actor.canUploadTelephony || actor.canUploadTraining;
      if (!canUploadAtt) {
        return sendSanitizedError(res, 403, 'You do not have permission to upload attendance logs.');
      }
      const newRecords = Array.isArray(body.records) ? body.records : [];
      if (newRecords.length > 50000) {
        return sendSanitizedError(res, 413, 'Attendance batch exceeds 50,000 rows limit.');
      }
      const mode = body.mode === 'replace' ? 'replace' : 'append';
      const uploadDates = new Set(newRecords.map((r) => r.date).filter(Boolean));

      const logEntry = buildUploadLogEntry(
        { ...body.uploadMeta, domain: 'attendance', systemName: 'HR & Floor Daily Attendance Log', recordsCount: newRecords.length, recordsUnit: 'records', mode },
        actor
      );

      const qaRes = await updateDomain('qaOps', (cur) => {
        const prev = Array.isArray(cur.dailyAttendance) ? cur.dailyAttendance : [];
        let base = mode === 'replace' ? prev.filter((r) => !uploadDates.has(r.date)) : [...prev];
        const map = new Map();
        for (const r of base) {
          if (r && r.id) map.set(r.id, r);
        }
        for (const r of newRecords) {
          if (r && r.id) map.set(r.id, r);
        }
        return {
          ...cur,
          dailyAttendance: Array.from(map.values()),
          uploadHistory: [logEntry, ...(cur.uploadHistory || [])].slice(0, 500)
        };
      });

      let latestManifest = qaRes.manifest;
      let updatedGov = null;
      const backfills = Array.isArray(body.backfillEmpIds) ? body.backfillEmpIds : [];
      if (backfills.length > 0) {
        const backfillByRm = new Map(
          backfills
            .filter((b) => b && b.rm_name && b.emp_id)
            .map((b) => [String(b.rm_name).trim().toLowerCase(), String(b.emp_id).trim().toUpperCase()])
        );
        const govRes = await updateDomain('governance', (cur) => {
          const dir = Array.isArray(cur.rmDirectory) ? cur.rmDirectory : [];
          let changed = false;
          const nextDir = dir.map((rm) => {
            if (rm.emp_id) return rm;
            const code = backfillByRm.get(String(rm.rm_name || '').trim().toLowerCase());
            if (!code) return rm;
            changed = true;
            return { ...rm, emp_id: code };
          });
          return changed ? { ...cur, rmDirectory: nextDir } : cur;
        });
        latestManifest = govRes.manifest;
        updatedGov = { rmDirectory: govRes.data.rmDirectory };
      }

      return res.status(200).json({
        success: true,
        versions: latestManifest.versions,
        dailyAttendance: qaRes.data.dailyAttendance || [],
        uploadEntry: logEntry,
        ...(updatedGov ? { governancePatch: updatedGov } : {})
      });
    }

    // ------------------------------------------------------------------------
    // 3. QA AUDITS & DIALER OPERATIONS
    // ------------------------------------------------------------------------
    if (action === 'add_qa_audit') {
      if (!canConductAudits(actor)) {
        return sendSanitizedError(res, 403, 'Only authorized QA auditors or admins can log call evaluations.');
      }
      if (!body.audit || typeof body.audit !== 'object') {
        return sendSanitizedError(res, 400, 'Audit payload object is required.');
      }

      const rmDir = govInitial?.rmDirectory || [];
      const rawAuditToSave = (actor.role === 'auditor' && actor.qaScope === 'self')
        ? { ...body.audit, auditor_name: actor.name }
        : body.audit;
      const auditToSave = normalizeQaAuditForSync(rawAuditToSave, rmDir);

      const normalizePhone = (v) => {
        const d = String(v || '').replace(/\D/g, '');
        return d.length >= 10 ? d.slice(-10) : d;
      };
      const normMobile = normalizePhone(auditToSave.mobile_number);
      const normAuditDate = String(auditToSave.audit_date || '').trim().slice(0, 10);
      const normCallDate = String(auditToSave.call_date || '').trim().slice(0, 10);

      let forbiddenEdit = false;
      let duplicateAudit = null;
      let deduplicatedAuditId = null;
      const { manifest } = await updateDomain('qaOps', (cur) => {
        const existingList = cur.qaAudits || [];
        let qaAudits = existingList;
        if (!body.isUpdate && normMobile && normAuditDate) {
          const dupIdx = existingList.findIndex((a) => {
            if (String(a.id) === String(auditToSave.id)) return false;
            if (normalizePhone(a.mobile_number) !== normMobile) return false;
            return String(a.audit_date || '').trim().slice(0, 10) === normAuditDate;
          });
          if (dupIdx >= 0) {
            const dup = existingList[dupIdx];
            if (actor.role === 'auditor' && actor.qaScope === 'self') {
              const owner = String(dup.auditor_name || '').toLowerCase();
              const uName = String(actor.name || '').toLowerCase();
              const owns = owner === uName || (uName.includes('sayan') && owner.includes('sayan')) || (uName.includes('arnab') && owner.includes('arnab'));
              if (!owns) {
                duplicateAudit = dup;
                return cur;
              }
            }
            // Auto-correct in place so same-day phone duplicates are never created
            deduplicatedAuditId = dup.id;
            qaAudits = existingList.map((a, i) => (
              i === dupIdx ? mergeAndNormalizeQaAudit(a, { ...rawAuditToSave, id: dup.id }, rmDir) : a
            ));
          }
        }
        if (!deduplicatedAuditId && body.isUpdate && auditToSave.id !== undefined) {
          const idx = existingList.findIndex((a) => String(a.id) === String(auditToSave.id));
          if (idx >= 0) {
            if (actor.role === 'auditor' && actor.qaScope === 'self') {
              const owner = String(existingList[idx].auditor_name || '').toLowerCase();
              const uName = String(actor.name || '').toLowerCase();
              const owns = owner === uName || (uName.includes('sayan') && owner.includes('sayan')) || (uName.includes('arnab') && owner.includes('arnab'));
              if (!owns) {
                forbiddenEdit = true;
                return cur;
              }
            }
            qaAudits = existingList.map((a, i) => (
              i === idx ? mergeAndNormalizeQaAudit(a, rawAuditToSave, rmDir) : a
            ));
          } else {
            qaAudits = [auditToSave, ...existingList];
          }
        } else if (!deduplicatedAuditId) {
          qaAudits = [auditToSave, ...existingList];
        }
        let dialerCalls = cur.dialerCalls || [];
        if (body.dialerPhone || body.dialerId) {
          dialerCalls = dialerCalls.map((c) => {
            const matchById = body.dialerId && String(c.id) === String(body.dialerId);
            const matchByPhone = !body.dialerId && body.dialerPhone && String(c.phone_no || '').trim() === String(body.dialerPhone).trim();
            return (matchById || matchByPhone) ? { ...c, status: body.dialerStatus || 'Disposed - Audited' } : c;
          });
        }
        let mailChainHistory = cur.mailChainHistory || [];
        if (body.fatalEmailRecord) {
          mailChainHistory = [{ id: Date.now(), timestamp: new Date().toISOString(), ...body.fatalEmailRecord }, ...mailChainHistory];
        }
        let teamEmailChains = cur.teamEmailChains || {};
        if (body.emailChainUpdate && body.emailChainUpdate.teamName) {
          teamEmailChains = {
            ...teamEmailChains,
            [body.emailChainUpdate.teamName]: {
              to: body.emailChainUpdate.to || [],
              cc: body.emailChainUpdate.cc || []
            }
          };
        }
        return { ...cur, qaAudits, dialerCalls, mailChainHistory, teamEmailChains };
      });

      if (duplicateAudit) {
        return sendSanitizedError(
          res,
          409,
          `Duplicate Audit Blocked: Audit #${duplicateAudit.id} already exists for mobile ${normMobile} on ${normAuditDate || normCallDate}.`
        );
      }
      if (forbiddenEdit) {
        return sendSanitizedError(res, 403, 'You can only edit your own QA audits.');
      }
      return res.status(200).json({ success: true, deduplicatedAuditId, versions: manifest.versions });
    }

    if (action === 'import_qa') {
      if (!(isAdmin || actor.canUploadQA)) {
        return sendSanitizedError(res, 403, 'Permission denied for QA bulk ingestion.');
      }
      const rmDir = govInitial?.rmDirectory || [];
      const newAudits = parseRowsInput(body).map((item) => normalizeQaAuditForSync(item, rmDir));
      const isPrimarySuperAdmin = actorEmail === 'kushal.centuryply@gmail.com';
      if (body.mode === 'replace' && !isPrimarySuperAdmin) {
        return sendSanitizedError(res, 403, 'Only Primary Super Admin can replace all QA audits. Please use Append mode.');
      }
      const mode = (body.mode === 'replace' && isPrimarySuperAdmin) ? 'replace' : 'append';

      const normPhone = (v) => {
        const d = String(v || '').replace(/\D/g, '');
        return d.length >= 10 ? d.slice(-10) : d;
      };
      const auditKey = (a) => {
        const p = normPhone(a?.mobile_number);
        const d = String(a?.audit_date || '').trim().slice(0, 10);
        return p && d ? `${p}|${d}` : '';
      };

      let logEntry = null;
      let skippedDuplicatesCount = 0;
      let appendedCount = 0;
      const { manifest } = await updateDomain('qaOps', (cur) => {
        const base = mode === 'replace' ? [] : (cur.qaAudits || []);
        const seen = new Set();
        for (const existingItem of base) {
          const k = auditKey(existingItem);
          if (k) seen.add(k);
        }

        const acceptedNew = [];
        for (const item of newAudits) {
          const k = auditKey(item);
          if (k) {
            if (seen.has(k)) {
              skippedDuplicatesCount += 1;
              continue;
            }
            seen.add(k);
          }
          acceptedNew.push(item);
        }
        appendedCount = acceptedNew.length;
        const qaAudits = [...acceptedNew, ...base];

        let uploadHistory = cur.uploadHistory || [];
        if (body.uploadMeta) {
          logEntry = buildUploadLogEntry({ ...body.uploadMeta, domain: 'qa', recordsCount: appendedCount, mode }, actor);
          uploadHistory = [logEntry, ...uploadHistory];
        }
        return { ...cur, qaAudits, uploadHistory };
      });

      return res.status(200).json({
        success: true,
        appendedCount,
        skippedDuplicatesCount,
        deduplicatedCount: skippedDuplicatesCount,
        versions: manifest.versions,
        uploadEntry: logEntry
      });
    }

    if (action === 'delete_qa_audit') {
      if (!isAdmin) {
        return sendSanitizedError(res, 403, 'Only Super Admin / Developer can delete individual QA audits.');
      }
      const targetId = body.auditId !== undefined && body.auditId !== null ? String(body.auditId).trim() : '';
      if (!targetId) {
        return sendSanitizedError(res, 400, 'auditId is required.');
      }
      let deletedAudit = null;
      const { manifest } = await updateDomain('qaOps', (cur) => {
        const list = cur.qaAudits || [];
        const nextList = list.filter((a) => {
          if (String(a.id) === targetId) {
            deletedAudit = a;
            return false;
          }
          return true;
        });
        if (!deletedAudit) return cur;

        const normPhone = (v) => {
          const d = String(v || '').replace(/\D/g, '');
          return d.length >= 10 ? d.slice(-10) : d;
        };
        const delDialerId = deletedAudit.dialer_call_id ? String(deletedAudit.dialer_call_id) : '';
        const delPhone = normPhone(deletedAudit.mobile_number);

        // Only restore dialer call to Pending ('ANSWERED') if no other audit in nextList covers it
        const stillAudited = nextList.some((a) => {
          if (delDialerId && a.dialer_call_id && String(a.dialer_call_id) === delDialerId) return true;
          if (delPhone && normPhone(a.mobile_number) === delPhone) return true;
          return false;
        });

        let dialerCalls = cur.dialerCalls || [];
        if (!stillAudited && (delDialerId || delPhone)) {
          dialerCalls = dialerCalls.map((c) => {
            const matchId = delDialerId && String(c.id) === delDialerId;
            const matchPh = !delDialerId && delPhone && normPhone(c.phone_no) === delPhone;
            const isAuditedDisp = String(c.status || '').toLowerCase().startsWith('disposed - audited');
            return (matchId || matchPh) && isAuditedDisp ? { ...c, status: 'ANSWERED' } : c;
          });
        }

        return { ...cur, qaAudits: nextList, dialerCalls };
      });
      if (!deletedAudit) {
        return sendSanitizedError(res, 404, `Audit #${targetId} not found.`);
      }
      return res.status(200).json({ success: true, versions: manifest.versions, deletedId: targetId });
    }

    if (action === 'update_qa_audits_auditor') {
      if (!isAdmin && !canConductAudits(actor)) {
        return sendSanitizedError(res, 403, 'Authorization required to update QA auditor.');
      }
      const ids = Array.isArray(body.auditIds) ? body.auditIds.map((x) => String(x).trim()).filter(Boolean) : [];
      const auditorName = String(body.auditorName || '').trim().slice(0, 80);
      if (ids.length === 0 || !auditorName) {
        return sendSanitizedError(res, 400, 'auditIds array and auditorName are required.');
      }
      const idSet = new Set(ids);
      let updatedCount = 0;
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        qaAudits: (cur.qaAudits || []).map((a) => {
          if (idSet.has(String(a.id))) {
            updatedCount += 1;
            return { ...a, auditor_name: auditorName };
          }
          return a;
        })
      }));
      return res.status(200).json({ success: true, updatedCount, auditorName, versions: manifest.versions });
    }

    if (action === 'purge_qa_audits' || action === 'restore_qa_audits') {
      if (!isAdmin) {
        return sendSanitizedError(res, 403, 'Only Super Admin / Developer can purge or restore QA audits.');
      }
      const nextList = action === 'purge_qa_audits' ? [] : loadSeedQaAudits();
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        qaAudits: nextList
      }));
      return res.status(200).json({ success: true, versions: manifest.versions, qaAudits: nextList });
    }

    if (action === 'purge_telephony') {
      if (!isAdmin) {
        return sendSanitizedError(res, 403, 'Only Super Admin / Developer can purge RM Telephony data.');
      }
      const { manifest } = await updateDomain('telephony', () => []);
      return res.status(200).json({ success: true, versions: manifest.versions, telephony: [] });
    }

    if (action === 'import_dialer') {
      if (!(isAdmin || actor.canUploadQA)) {
        return sendSanitizedError(res, 403, 'Permission denied for Dialer CDR ingestion.');
      }
      const newCalls = parseRowsInput(body);
      const isPrimarySuperAdmin = actorEmail === 'kushal.centuryply@gmail.com';
      if (body.mode === 'replace' && !isPrimarySuperAdmin) {
        return sendSanitizedError(res, 403, 'Only Primary Super Admin can use Replace mode. Please use Append mode.');
      }
      const mode = (body.mode === 'replace' && isPrimarySuperAdmin) ? 'replace' : 'append';

      let logEntry = null;
      const { manifest } = await updateDomain('qaOps', (cur) => {
        let dialerCalls;
        if (mode === 'replace') {
          dialerCalls = newCalls;
        } else {
          const existing = cur.dialerCalls || [];
          const seen = new Set(
            existing.map((c) => `${String(c.phone_no || '').trim()}__${String(c.duration || '').trim()}__${String(c.call_date || c.upload_time || '').trim()}__${String(c.agent_id || '').trim().toLowerCase()}`)
          );
          const uniqueIncoming = newCalls.filter((c) => {
            const k = `${String(c.phone_no || '').trim()}__${String(c.duration || '').trim()}__${String(c.call_date || c.upload_time || '').trim()}__${String(c.agent_id || '').trim().toLowerCase()}`;
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
          dialerCalls = [...uniqueIncoming, ...existing];
        }
        let uploadHistory = cur.uploadHistory || [];
        if (body.uploadMeta) {
          logEntry = buildUploadLogEntry({ ...body.uploadMeta, domain: 'dialer', recordsCount: newCalls.length, mode }, actor);
          uploadHistory = [logEntry, ...uploadHistory];
        }
        return { ...cur, dialerCalls, uploadHistory };
      });

      return res.status(200).json({ success: true, versions: manifest.versions, uploadEntry: logEntry });
    }

    if (action === 'update_dialer_call') {
      if (!canConductAudits(actor)) {
        return sendSanitizedError(res, 403, 'Authorization required to update dialer calls.');
      }
      const { id, ids, phone, updates } = body;
      const idSet = Array.isArray(ids) && ids.length > 0 ? new Set(ids.map((x) => String(x))) : null;
      const safeUpdates = pickAllowedFields(updates, ['status', 'call_type', 'audited_by', 'audit_id', 'notes', 'primary_number', 'secondary_number']);
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        dialerCalls: (cur.dialerCalls || []).map((c) => {
          const matchByIds = idSet && c.id && idSet.has(String(c.id));
          const matchById = !idSet && id && c.id === id;
          const matchByPhone = !idSet && !id && phone && c.phone_no === phone;
          return (matchByIds || matchById || matchByPhone) ? { ...c, ...safeUpdates } : c;
        })
      }));
      return res.status(200).json({ success: true, versions: manifest.versions });
    }

    if (action === 'discard_dialer_calls') {
      if (!canConductAudits(actor)) {
        return sendSanitizedError(res, 403, 'Authorization required to discard dialer queue.');
      }
      const targetMonth = body.month && body.month !== 'all' ? String(body.month) : null;
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        dialerCalls: (cur.dialerCalls || []).map((c) => {
          const st = (c.status || '').toLowerCase();
          if (st.includes('audited') || st.includes('discarded')) return c;
          if (targetMonth && !(c.call_date || c.upload_time || '').startsWith(targetMonth)) return c;
          return { ...c, status: 'Disposed - Discarded' };
        })
      }));
      return res.status(200).json({ success: true, versions: manifest.versions });
    }

    if (action === 'restore_discarded_dialer_calls') {
      if (!canConductAudits(actor)) {
        return sendSanitizedError(res, 403, 'Authorization required to restore discarded dialer calls.');
      }
      const targetMonth = body.month && body.month !== 'all' ? String(body.month) : null;
      let restoredCount = 0;
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        dialerCalls: (cur.dialerCalls || []).map((c) => {
          const st = (c.status || '').toLowerCase();
          if (!st.includes('discarded')) return c;
          if (targetMonth && !(c.call_date || c.upload_time || '').startsWith(targetMonth)) return c;
          restoredCount += 1;
          return { ...c, status: 'Completed' };
        })
      }));
      return res.status(200).json({ success: true, versions: manifest.versions, restoredCount });
    }

    if (action === 'purge_disposed_dialer_calls') {
      if (!canConductAudits(actor)) {
        return sendSanitizedError(res, 403, 'Authorization required to purge disposed dialer calls.');
      }
      const targetMonth = body.month && body.month !== 'all' ? String(body.month) : null;
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        dialerCalls: (cur.dialerCalls || []).filter((c) => {
          const isDisp = /^disposed\b/i.test(String(c.status || '').trim());
          if (!isDisp) return true;
          if (targetMonth && !(c.call_date || c.upload_time || '').startsWith(targetMonth)) return true;
          return false;
        })
      }));
      return res.status(200).json({ success: true, versions: manifest.versions });
    }

    // ------------------------------------------------------------------------
    // 4. UPLOAD LOGS, EMAIL CHAINS & COACHING LOGS
    // ------------------------------------------------------------------------
    if (action === 'add_upload_record') {
      const canAnyUpload = isAdmin || actor.canUploadL2 || actor.canUploadQA || actor.canUploadTelephony || actorEmail === 'arindam.centuryply@gmail.com';
      if (!canAnyUpload) {
        return sendSanitizedError(res, 403, 'Permission denied.');
      }
      const entry = buildUploadLogEntry(body.record || {}, actor);
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        uploadHistory: [entry, ...(cur.uploadHistory || [])]
      }));
      return res.status(200).json({ success: true, entry, versions: manifest.versions });
    }

    if (action === 'update_upload_record' || action === 'delete_upload_record') {
      if (!isDevUser(actor) && !isAdmin) {
        return sendSanitizedError(res, 403, 'Developer privileges required to modify upload audit logs.');
      }
      const { id, updatedFields } = body;
      if (!id) return sendSanitizedError(res, 400, 'Record ID required.');
      const safeFields = pickAllowedFields(updatedFields, ['uploaderName', 'uploaderRole', 'fileName', 'systemName', 'mode', 'status', 'recordsCount', 'recordsUnit']);

      const { manifest } = await updateDomain('qaOps', (cur) => {
        const list = cur.uploadHistory || [];
        const uploadHistory = action === 'delete_upload_record'
          ? list.filter((r) => r.id !== id)
          : list.map((r) => (r.id === id ? { ...r, ...safeFields } : r));
        return { ...cur, uploadHistory };
      });
      return res.status(200).json({ success: true, versions: manifest.versions });
    }

    if (action === 'update_team_email_chain') {
      if (!canConductAudits(actor)) {
        return sendSanitizedError(res, 403, 'Permission denied.');
      }
      const { teamName, chain } = body;
      if (!teamName) return sendSanitizedError(res, 400, 'teamName required.');

      const toList = Array.isArray(chain?.to) ? chain.to : String(chain?.to || '').split(',').map((s) => s.trim()).filter(Boolean);
      const ccList = Array.isArray(chain?.cc) ? chain.cc : String(chain?.cc || '').split(',').map((s) => s.trim()).filter(Boolean);

      const { manifest } = await updateDomain('qaOps', (cur) => {
        const prevChains = cur.teamEmailChains || {};
        return {
          ...cur,
          teamEmailChains: {
            ...prevChains,
            [teamName]: {
              to: toList.length > 0 ? toList : (prevChains[teamName]?.to || []),
              cc: ccList
            }
          }
        };
      });
      return res.status(200).json({ success: true, versions: manifest.versions });
    }

    if (action === 'log_fatal_email') {
      if (!canConductAudits(actor)) {
        return sendSanitizedError(res, 403, 'Permission denied.');
      }
      const safeRecord = pickAllowedFields(body.record, ['auditId', 'rmName', 'teamName', 'captainName', 'managerName', 'auditorName', 'to', 'cc', 'breachedParams', 'status', 'subject']);
      const entry = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        ...safeRecord
      };
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        mailChainHistory: [entry, ...(cur.mailChainHistory || [])]
      }));
      return res.status(200).json({ success: true, entry, versions: manifest.versions });
    }

    if (action === 'log_coaching_action') {
      if (!['admin', 'manager', 'captain', 'auditor'].includes(actor.role)) {
        return sendSanitizedError(res, 403, 'Permission denied.');
      }
      const safeRecord = pickAllowedFields(body.record, ['rmName', 'teamName', 'captainName', 'managerName', 'coachName', 'actionTaken', 'notes', 'auditId', 'status']);
      const entry = {
        id: Date.now(),
        loggedAt: new Date().toISOString(),
        ...safeRecord
      };
      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        coachingLogs: [entry, ...(cur.coachingLogs || [])]
      }));
      return res.status(200).json({ success: true, entry, versions: manifest.versions });
    }

    if (action === 'coaching_create') {
      if (!['admin', 'manager', 'captain', 'auditor'].includes(actor.role)) {
        return sendSanitizedError(res, 403, 'Only Managers, Captains, QA Auditors, or Admins can raise coaching tickets.');
      }
      const rec = body.record || {};
      const rmName = String(rec.rmName || '').trim();
      if (!rmName) return sendSanitizedError(res, 400, 'RM Name is required to raise a coaching ticket.');

      const { data: gov } = await readDomain('governance');
      const govUsers = gov?.users || [];
      const govRms = gov?.rmDirectory || [];

      const rmDirRec = govRms.find((r) => (r.rm_name || '').toLowerCase().trim() === rmName.toLowerCase());
      const teamName = String(rec.teamName || rmDirRec?.team_name || '').trim();
      const captainName = String(rec.captainName || rmDirRec?.captain_name || '').trim();
      const managerName = String(rec.managerName || rmDirRec?.manager_name || 'Arijit Nath').trim();
      const targetAuditor = String(rec.targetAuditor || 'Arindam Mitra').trim();

      const capClean = captainName.toLowerCase();
      const activeCaptainUser = govUsers.find(
        (u) =>
          u.role === 'captain' &&
          u.status !== 'inactive' &&
          u.status !== 'suspended' &&
          ((teamName && (u.teamName || '').toLowerCase().trim() === teamName.toLowerCase()) ||
            (capClean && !capClean.startsWith('unity') && (u.name || '').toLowerCase().trim() === capClean))
      );

      const rmUser = govUsers.find(
        (u) =>
          (u.rmName || '').toLowerCase().trim() === rmName.toLowerCase() ||
          (u.name || '').toLowerCase().trim() === rmName.toLowerCase()
      );
      const rmEmail = (rmDirRec?.email || rmUser?.email || '').trim().toLowerCase();
      const mgrUser = govUsers.find((u) => u.role === 'manager' && (u.name || '').toLowerCase().trim() === managerName.toLowerCase());
      const managerEmail = (mgrUser?.email || `${managerName.toLowerCase().replace(/\s+/g, '.')}@centuryply.com`).trim().toLowerCase();
      const audUser = govUsers.find(
        (u) =>
          (u.name || '').toLowerCase().trim() === targetAuditor.toLowerCase() ||
          (targetAuditor.toLowerCase().includes('sayan') && (u.name || '').toLowerCase().includes('sayan')) ||
          (targetAuditor.toLowerCase().includes('arnab') && (u.name || '').toLowerCase().includes('arnab')) ||
          (targetAuditor.toLowerCase().includes('arindam') && (u.name || '').toLowerCase().includes('arindam'))
      );

      const nowIso = new Date().toISOString();
      const ticket = {
        id: Date.now(),
        ticketId: `CT-${String(Date.now()).slice(-5)}`,
        rmName,
        rmEmail,
        teamName,
        captainName: activeCaptainUser ? activeCaptainUser.name : captainName,
        captainEmail: activeCaptainUser ? activeCaptainUser.email.toLowerCase() : '',
        requiresCaptainSignOff: Boolean(activeCaptainUser),
        managerName,
        managerEmail,
        targetAuditor,
        auditorEmail: (audUser?.email || 'arindam.centuryply@gmail.com').trim().toLowerCase(),
        raisedBy: actor.name || rec.supervisor || 'Supervisor',
        raisedByRole: actor.role,
        raisedAt: nowIso,
        date: String(rec.date || nowIso.slice(0, 10)),
        focus: String(rec.focus || '').trim().slice(0, 500),
        notes: String(rec.notes || '').trim().slice(0, 1500),
        auditId: rec.auditId || null,
        fatalCountBefore: Number(rec.fatalCountBefore || 0),
        status: 'Open',
        acceptedBy: null,
        acceptedAt: null,
        scheduledAt: null,
        gmeetLink: '',
        rmSignedOff: false,
        rmSignedBy: null,
        rmSignedAt: null,
        captainSignedOff: false,
        captainSignedBy: null,
        captainSignedAt: null,
        acknowledgedAt: null,
        closedBy: null,
        closedAt: null,
        loggedAt: nowIso
      };

      const { manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        coachingLogs: [ticket, ...(cur.coachingLogs || [])]
      }));
      return res.status(200).json({ success: true, ticket, versions: manifest.versions });
    }

    if (action === 'coaching_accept') {
      if (!['admin', 'auditor'].includes(actor.role)) {
        return sendSanitizedError(res, 403, 'Only QA Auditors, Nabonita Roy, Arindam Mitra, or Admins can accept & schedule coaching tickets.');
      }
      const targetId = String(body.ticketId || body.id || '').trim();
      const gmeetLink = String(body.gmeetLink || '').trim();
      const scheduledAt = String(body.scheduledAt || '').trim();
      if (!targetId) return sendSanitizedError(res, 400, 'Ticket ID is required.');
      if (!gmeetLink || !/^https:\/\/(meet\.google\.com|calendar\.google\.com)\//i.test(gmeetLink)) {
        return sendSanitizedError(res, 400, 'Please enter a valid Google Meet link (https://meet.google.com/...).');
      }

      let updatedTicket = null;
      const nowIso = new Date().toISOString();
      const { manifest } = await updateDomain('qaOps', (cur) => {
        const list = cur.coachingLogs || [];
        const nextList = list.map((t) => {
          if (String(t.id) === targetId || String(t.ticketId) === targetId) {
            updatedTicket = {
              ...t,
              status: 'Scheduled',
              gmeetLink,
              scheduledAt: scheduledAt || t.date || nowIso.slice(0, 10),
              acceptedBy: actor.name,
              acceptedByEmail: actor.email,
              acceptedAt: nowIso
            };
            return updatedTicket;
          }
          return t;
        });
        return { ...cur, coachingLogs: nextList };
      });
      if (!updatedTicket) return sendSanitizedError(res, 404, 'Coaching ticket not found.');
      return res.status(200).json({ success: true, ticket: updatedTicket, versions: manifest.versions });
    }

    if (action === 'coaching_signoff') {
      if (!['admin', 'captain', 'rm', 'manager'].includes(actor.role)) {
        return sendSanitizedError(res, 403, 'Only the RM or Team Captain can sign off coaching.');
      }
      const targetId = String(body.ticketId || body.id || '').trim();
      const signOffRole = body.signOffRole === 'captain' ? 'captain' : 'rm';
      if (!targetId) return sendSanitizedError(res, 400, 'Ticket ID is required.');

      let updatedTicket = null;
      let justCompletedAck = false;
      const nowIso = new Date().toISOString();
      const { manifest } = await updateDomain('qaOps', (cur) => {
        const list = cur.coachingLogs || [];
        const nextList = list.map((t) => {
          if (String(t.id) === targetId || String(t.ticketId) === targetId) {
            const wasAck = t.status === 'Acknowledged' || t.status === 'Closed';
            const next = { ...t };
            if (signOffRole === 'rm') {
              next.rmSignedOff = true;
              next.rmSignedBy = actor.name;
              next.rmSignedAt = nowIso;
            } else {
              next.captainSignedOff = true;
              next.captainSignedBy = actor.name;
              next.captainSignedAt = nowIso;
            }
            const readyToClose = Boolean(next.rmSignedOff) && (!next.requiresCaptainSignOff || Boolean(next.captainSignedOff));
            if (readyToClose && t.status !== 'Closed') {
              next.status = 'Acknowledged';
              next.acknowledgedAt = next.acknowledgedAt || nowIso;
              if (!wasAck) justCompletedAck = true;
            }
            updatedTicket = next;
            return next;
          }
          return t;
        });
        return { ...cur, coachingLogs: nextList };
      });
      if (!updatedTicket) return sendSanitizedError(res, 404, 'Coaching ticket not found.');
      return res.status(200).json({ success: true, ticket: updatedTicket, justCompletedAck, versions: manifest.versions });
    }

    if (action === 'coaching_close') {
      if (!['admin', 'auditor'].includes(actor.role)) {
        return sendSanitizedError(res, 403, 'Only QA Auditors, Nabonita Roy, Arindam Mitra, or Admins can close coaching tickets.');
      }
      const targetId = String(body.ticketId || body.id || '').trim();
      if (!targetId) return sendSanitizedError(res, 400, 'Ticket ID is required.');

      let updatedTicket = null;
      const nowIso = new Date().toISOString();
      const { manifest } = await updateDomain('qaOps', (cur) => {
        const list = cur.coachingLogs || [];
        const nextList = list.map((t) => {
          if (String(t.id) === targetId || String(t.ticketId) === targetId) {
            updatedTicket = {
              ...t,
              status: 'Closed',
              closedBy: actor.name,
              closedAt: nowIso
            };
            return updatedTicket;
          }
          return t;
        });
        return { ...cur, coachingLogs: nextList };
      });
      if (!updatedTicket) return sendSanitizedError(res, 404, 'Coaching ticket not found.');
      return res.status(200).json({ success: true, ticket: updatedTicket, versions: manifest.versions });
    }

    if (action === 'training_batch_save') {
      const canTrain = ['admin', 'hr_trainer', 'trainer'].includes(actor.role) || Boolean(actor.canConductTraining) || (actor.email || '').toLowerCase() === 'arindam.centuryply@gmail.com';
      if (!canTrain) {
        return sendSanitizedError(res, 403, 'Only authorized Trainers, HR / Trainer, or Super Admin can save training attendance batches.');
      }
      const b = body.batch || {};
      const batchName = String(b.batchName || b.topic || 'Induction & Product Training').trim().slice(0, 200);
      const topic = String(b.topic || b.batchName || 'Induction & Product Training').trim().slice(0, 200);
      const startDate = String(b.startDate || new Date().toISOString().slice(0, 10)).trim();
      const endDate = String(b.endDate || startDate).trim();
      const location = String(b.location || '').trim().slice(0, 120);
      const capacity = Number(b.capacity) || 0;
      const topics = String(b.topics || '').trim().slice(0, 300);
      const allowedStatuses = new Set(['scheduled', 'ongoing', 'completed', 'cancelled', 'Ongoing', 'Completed']);
      const status = allowedStatuses.has(b.status) ? b.status : 'ongoing';
      const days = Array.isArray(b.days) ? b.days.map((d) => String(d).trim()).filter(Boolean) : [startDate];
      const rawRecords = Array.isArray(b.records) ? b.records : [];
      for (const rec of rawRecords) {
        if (!rec || typeof rec !== 'object') continue;
        const rName = String(rec.rmName || rec.rm_name || '');
        const rEmpId = String(rec.employeeId || rec.employee_id || rec.emp_id || '');
        if (/[<>]/.test(rName) || /[<>]/.test(rEmpId)) {
          return sendSanitizedError(res, 400, 'Employee name and ID must not contain < or > characters.');
        }
      }
      const records = rawRecords.map((rec) => {
        if (!rec || typeof rec !== 'object') return rec;
        const rawPool = String(rec.pool || '').trim();
        const isPhys = Boolean(rec.isPhysical) || rawPool.toLowerCase().includes('physical');
        return {
          ...rec,
          rmName: String(rec.rmName || rec.rm_name || '').replace(/\s+/g, ' ').trim(),
          employeeId: String(rec.employeeId || rec.employee_id || rec.emp_id || '').trim(),
          team: normalizeTeamName(String(rec.team || rec.team_name || '').trim()),
          captain: String(rec.captain || rec.captain_name || '').trim(),
          manager: String(rec.manager || rec.manager_name || '').trim(),
          pool: isPhys ? 'Physical Joy' : (rawPool || 'Digital Joy'),
          isPhysical: isPhys,
          email: String(rec.email || '').trim().toLowerCase(),
          mobile: String(rec.mobile || rec.mobile_number || '').trim(),
          joiningDate: String(rec.joiningDate || rec.joining_date || '').trim(),
          dialerId: String(rec.dialerId || rec.dialer_id || '').trim(),
          dialerNumber: String(rec.dialerNumber || rec.dialer_number || '').trim(),
          wabaStatus: String(rec.wabaStatus || rec.waba_status || '').trim()
        };
      });
      const trainers = Array.isArray(b.trainers) && b.trainers.length > 0
        ? b.trainers.map((t) => String(t).trim()).filter(Boolean)
        : [String(b.trainerName || actor.name).trim()].filter(Boolean);
      const dayTrainers = b.dayTrainers && typeof b.dayTrainers === 'object' ? b.dayTrainers : {};
      const isHistorical = Boolean(b.isHistorical);

      let savedBatch = null;
      const nowIso = new Date().toISOString();
      const { data: qaOps, manifest } = await updateDomain('qaOps', (cur) => {
        const list = Array.isArray(cur.trainingBatches) ? [...cur.trainingBatches] : [];
        const existingIdx = b.id
          ? list.findIndex((x) => String(x.id) === String(b.id) || (b.batchNo && x.batchNo === b.batchNo))
          : (b.batchNo ? list.findIndex((x) => x.batchNo === b.batchNo) : -1);

        let batchNo = String(b.batchNo || '').trim();
        if (!batchNo) {
          const ym = startDate.slice(0, 7).replace('-', '') || new Date().toISOString().slice(0, 7).replace('-', '');
          const prefix = `CJ-TRG-${ym}-`;
          const sameMonthNums = list
            .map((x) => String(x.batchNo || ''))
            .filter((n) => n.startsWith(prefix))
            .map((n) => parseInt(n.slice(prefix.length), 10))
            .filter((n) => !isNaN(n));
          const nextSeq = sameMonthNums.length > 0 ? Math.max(...sameMonthNums) + 1 : 1;
          batchNo = `${prefix}${String(nextSeq).padStart(2, '0')}`;
        }

        if (existingIdx !== -1) {
          savedBatch = {
            ...list[existingIdx],
            batchNo,
            batchName,
            topic,
            startDate,
            endDate,
            location,
            capacity,
            topics,
            status,
            days,
            records,
            trainers,
            dayTrainers,
            isHistorical,
            trainerName: trainers.join(', ') || String(b.trainerName || list[existingIdx].trainerName || actor.name).trim(),
            updatedBy: actor.name,
            updatedAt: nowIso
          };
          list[existingIdx] = savedBatch;
        } else {
          savedBatch = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            batchNo,
            batchName,
            topic,
            startDate,
            endDate,
            location,
            capacity,
            topics,
            status,
            days,
            records,
            trainers,
            dayTrainers,
            isHistorical,
            trainerName: trainers.join(', ') || String(b.trainerName || actor.name).trim(),
            createdBy: actor.name,
            createdAt: nowIso,
            updatedAt: nowIso
          };
          list.unshift(savedBatch);
        }
        return { ...cur, trainingBatches: list };
      }, { bumpManifest: records.length === 0 });

      let syncedGov = null;
      let latestManifest = manifest;
      if (records.length > 0) {
        const govResult = await updateDomain('governance', (cur) => {
          const dir = Array.isArray(cur.rmDirectory) ? [...cur.rmDirectory] : [];
          const users = Array.isArray(cur.users) ? [...cur.users] : [];
          const capMeta = new Map();
          for (const r of dir) {
            const c = String(r.captain_name || '').trim();
            const t = normalizeTeamName(String(r.team_name || '').trim());
            const m = String(r.manager_name || '').trim();
            if (c && t && r.status !== 'inactive' && !isPlaceholderCaptain(c) && !isPlaceholderTeam(t) && !capMeta.has(c.toLowerCase())) {
              capMeta.set(c.toLowerCase(), { captain: c, team: t, manager: m });
            }
          }

          const hierarchy = cur.hierarchy ? JSON.parse(JSON.stringify(cur.hierarchy)) : { tree: {}, lookup: {}, aliases: {} };
          hierarchy.tree = hierarchy.tree || {};
          hierarchy.lookup = hierarchy.lookup || {};
          let changed = false;

          for (const rec of records) {
            const rmName = String(rec.rmName || '').replace(/\s+/g, ' ').trim();
            if (!rmName) continue;
            const empId = String(rec.employeeId || '').trim();
            const isPhysical = Boolean(rec.isPhysical) || String(rec.pool || '').toLowerCase().includes('physical');
            const pool = isPhysical ? 'Physical Joy' : (String(rec.pool || '').trim() || 'Digital Joy');
            const rawCap = String(rec.captain || '').trim();
            const rawTeam = normalizeTeamName(String(rec.team || '').trim());
            const rawMgr = String(rec.manager || '').trim();
            const meta = (!isPhysical && rawCap && !isPlaceholderCaptain(rawCap)) ? capMeta.get(rawCap.toLowerCase()) : null;
            const managerName = (!isPlaceholderManager(rawMgr) ? rawMgr : '') || meta?.manager || 'Executive';
            const captainName = isPhysical ? '— (Physical)' : ((!isPlaceholderCaptain(rawCap) ? rawCap : '') || meta?.captain || '');
            const teamName = isPhysical
              ? (!isPlaceholderTeam(rawTeam) ? rawTeam : (managerName && !isPlaceholderManager(managerName) ? `${managerName} - Physical Team` : 'Physical Team'))
              : (!isPlaceholderTeam(rawTeam) ? rawTeam : (meta?.team || 'CenturyJoy'));
            const joiningDate = String(rec.joiningDate || '').trim();
            const email = String(rec.email || '').trim().toLowerCase();
            const mobile = normMobile10(rec.mobile) || String(rec.mobile || '').trim();
            const dialerId = String(rec.dialerId || '').trim();
            const dialerNumber = normMobile10(rec.dialerNumber);
            const wabaStatus = ['Connected', 'Not Connected', 'Pending'].includes(rec.wabaStatus) ? rec.wabaStatus : '';

            let idx = dir.findIndex((r) => isSameEmployeeName(r.rm_name, rmName));
            if (idx === -1 && empId) {
              idx = dir.findIndex((r) => {
                const rEmp = String(r.employee_id || r.emp_id || '').trim().toLowerCase();
                return rEmp && rEmp === empId.toLowerCase();
              });
            }

            if (idx !== -1) {
              const curRec = dir[idx];
              const resolvedEmpId = String(curRec.employee_id || curRec.emp_id || empId || '').trim();
              const curTeamNorm = normalizeTeamName(curRec.team_name || '');
              const filledTeam = isPlaceholderTeam(curTeamNorm) && !isPlaceholderTeam(teamName);
              const filledCap = isPlaceholderCaptain(curRec.captain_name) && !isPlaceholderCaptain(captainName);
              const filledMgr = isPlaceholderManager(curRec.manager_name) && !isPlaceholderManager(managerName);

              const nextTeam = filledTeam ? teamName : (curTeamNorm || teamName);
              const nextCap = filledCap ? captainName : (curRec.captain_name || captainName);
              const nextMgr = filledMgr ? managerName : (curRec.manager_name || managerName);
              const hasAssignedScope = !isPlaceholderTeam(curTeamNorm) || !isPlaceholderCaptain(curRec.captain_name) || !isPlaceholderManager(curRec.manager_name);
              const curIsPhys = Boolean(curRec.isPhysical) || String(curRec.pool || '').toLowerCase().includes('physical') || curTeamNorm.toLowerCase().includes('physical');
              const nextPool = curRec.pool || (curIsPhys ? 'Physical Joy' : (hasAssignedScope ? 'Digital Joy' : pool));
              const nextIsPhysical = (curRec.pool || hasAssignedScope) ? curIsPhys : Boolean(curIsPhys || isPhysical);
              const nextEmail = curRec.email || (EMAIL_REGEX.test(email) ? email : '');

              const nextRec = {
                ...curRec,
                employee_id: resolvedEmpId,
                emp_id: resolvedEmpId,
                joining_date: curRec.joining_date || joiningDate,
                email: nextEmail,
                mobile_number: curRec.mobile_number || mobile,
                dialer_id: curRec.dialer_id || dialerId,
                dialer_number: curRec.dialer_number || dialerNumber,
                waba_status: curRec.waba_status || wabaStatus,
                team_name: nextTeam,
                captain_name: nextCap,
                manager_name: nextMgr,
                isPhysical: nextIsPhysical,
                pool: nextPool
              };

              if (JSON.stringify(nextRec) !== JSON.stringify(curRec)) {
                dir[idx] = nextRec;
                changed = true;
              }

              const assignmentFilled = filledTeam || filledCap || filledMgr;
              if (assignmentFilled && !nextIsPhysical) {
                placeInHierarchy(hierarchy, curRec.rm_name || rmName, nextMgr, nextCap, nextTeam, false);
                changed = true;
              }

              if (assignmentFilled || (!curRec.employee_id && resolvedEmpId)) {
                const uIdx = users.findIndex((u) =>
                  isSameEmployeeName(u.rmName || u.name, curRec.rm_name || rmName) ||
                  (nextEmail && (u.email || '').toLowerCase() === nextEmail)
                );
                if (uIdx !== -1) {
                  const u = users[uIdx];
                  const nextU = { ...u };
                  if (!u.employeeId && resolvedEmpId) nextU.employeeId = resolvedEmpId;
                  if (filledTeam) nextU.teamName = nextTeam;
                  if (filledCap && u.role === 'rm') nextU.captainKey = nextCap;
                  if (filledMgr && u.role !== 'manager') nextU.managerKey = nextMgr;
                  if (JSON.stringify(nextU) !== JSON.stringify(u)) {
                    users[uIdx] = nextU;
                    changed = true;
                  }
                }
              }
            } else {
              const maxId = dir.reduce((m, r) => Math.max(m, Number(r.id) || 0), 200);
              const validEmail = EMAIL_REGEX.test(email) ? email : '';
              dir.push({
                id: maxId + 1,
                rm_name: rmName,
                employee_id: empId,
                emp_id: empId,
                team_name: teamName,
                captain_name: captainName || teamName,
                mobile_number: mobile,
                dialer_id: dialerId,
                dialer_number: dialerNumber,
                waba_status: wabaStatus || 'Pending',
                manager_name: managerName,
                email: validEmail,
                joining_date: joiningDate || startDate,
                leaving_date: '',
                emp_status: 'ACTIVE',
                status: 'active',
                isPhysical,
                pool
              });
              placeInHierarchy(hierarchy, rmName, managerName, captainName || teamName, teamName, isPhysical);

              if (!isPhysical && validEmail) {
                const hasUser = users.some((u) =>
                  (u.email || '').toLowerCase() === validEmail ||
                  isSameEmployeeName(u.rmName || u.name, rmName)
                );
                if (!hasUser) {
                  const rawPwd = generateTemporaryPassword();
                  const cred = hashPassword(rawPwd);
                  const capKey = captainName || teamName;
                  users.push({
                    name: escapeHtml(rmName.slice(0, 100)),
                    email: validEmail,
                    role: 'rm',
                    rmName,
                    employeeId: empId,
                    dialerId: dialerId || null,
                    dialerNumber: dialerNumber || '',
                    wabaStatus: wabaStatus || 'Pending',
                    mobile,
                    managerKey: managerName,
                    captainKey: capKey,
                    teamName,
                    designation: `Relationship Manager (${teamName})`,
                    permittedModules: ['l2', 'productivity', 'qa'],
                    mustChangePassword: true,
                    passwordChanged: false,
                    passwordSalt: cred.salt,
                    passwordHash: cred.hash,
                    status: 'active',
                    isProtected: false,
                    createdAt: new Date().toISOString()
                  });
                }
              }
              changed = true;
            }
          }

          return changed ? { ...cur, rmDirectory: dir, hierarchy, users } : cur;
        }, { bumpManifest: false });
        syncedGov = govResult.data;
        latestManifest = await bumpManifestVersions(['qaOps', 'governance']);
      }

      return res.status(200).json({
        success: true,
        batch: savedBatch,
        trainingBatches: qaOps.trainingBatches || [],
        ...(syncedGov ? {
          rmDirectory: syncedGov.rmDirectory,
          hierarchy: syncedGov.hierarchy,
          users: (syncedGov.users || []).map(sanitizeUserForClient)
        } : {}),
        versions: latestManifest.versions
      });
    }

    if (action === 'training_batch_delete') {
      const canTrain = ['admin', 'hr_trainer', 'trainer'].includes(actor.role) || Boolean(actor.canConductTraining) || (actor.email || '').toLowerCase() === 'arindam.centuryply@gmail.com';
      if (!canTrain) {
        return sendSanitizedError(res, 403, 'Only authorized Trainers, HR / Trainer, or Super Admin can delete training batches.');
      }
      const targetId = String(body.batchId || '').trim();
      const { data: qaOps, manifest } = await updateDomain('qaOps', (cur) => ({
        ...cur,
        trainingBatches: (cur.trainingBatches || []).filter((x) => String(x.id) !== targetId && x.batchNo !== targetId)
      }));
      return res.status(200).json({
        success: true,
        trainingBatches: qaOps.trainingBatches || [],
        versions: manifest.versions
      });
    }

    if (action === 'hr_induct_rm') {
      if (!['admin', 'hr_trainer'].includes(actor.role)) {
        return sendSanitizedError(res, 403, 'Only HR / Trainer or Super Admin can induct new RMs.');
      }
      const rm = body.rm || {};
      const isPhysical = Boolean(rm.isPhysical) || String(rm.pool || '').toLowerCase().includes('physical');
      const pool = isPhysical ? 'Physical Joy' : 'Digital Joy';
      const skipUserAccount = isPhysical || Boolean(rm.skipUserAccount);
      const rmName = String(rm.rm_name || '').replace(/\s+/g, ' ').trim();
      const email = String(rm.email || '').trim().toLowerCase();
      const mobile = String(rm.mobile_number || '').trim();
      const employeeId = String(rm.employee_id || '').trim();
      if (/[<>]/.test(rmName) || /[<>]/.test(employeeId)) {
        return sendSanitizedError(res, 400, 'Employee name and ID must not contain < or > characters.');
      }
      if (rm.email !== undefined && String(rm.email).trim() !== '' && !EMAIL_REGEX.test(email)) {
        return sendSanitizedError(res, 400, 'Invalid email address format.');
      }
      const dialerId = String(rm.dialer_id || '').trim(); // Optional
      const dialerNumber = String(rm.dialer_number || '').replace(/\D/g, '').slice(-10); // Optional Soft Phone
      const wabaStatus = ['Connected', 'Not Connected', 'Pending'].includes(rm.waba_status) ? rm.waba_status : 'Pending'; // Optional
      const managerName = String(rm.manager_name || '').trim();
      const teamName = isPhysical
        ? (normalizeTeamName(rm.team_name) || (managerName ? `${managerName} - Physical Team` : 'Physical Team'))
        : normalizeTeamName(rm.team_name);
      const captainName = isPhysical
        ? '— (Physical)'
        : String(rm.captain_name || '').trim();
      const joiningDate = String(rm.joining_date || '').trim();

      if (!rmName || !employeeId || (!skipUserAccount && !EMAIL_REGEX.test(email)) || !mobile || !teamName || (!isPhysical && !captainName) || !managerName || !joiningDate) {
        return sendSanitizedError(res, 400, 'RM Full Name, Employee ID, Joining Date, Mobile, Team, and Senior Manager are required (plus Email & Captain for Digital Joy RMs).');
      }

      const rawTempPwd = skipUserAccount ? null : generateTemporaryPassword();
      const cred = skipUserAccount ? null : hashPassword(rawTempPwd);
      const { data: gov } = await updateDomain('governance', (cur) => {
        const dir = Array.isArray(cur.rmDirectory) ? [...cur.rmDirectory] : [];
        const mob10 = normMobile10(mobile);
        const empKey = employeeId.toLowerCase();
        const dup = dir.find((r) =>
          (mob10 && normMobile10(r.mobile_number) === mob10) ||
          (empKey && String(r.employee_id || r.emp_id || '').trim().toLowerCase() === empKey) ||
          isSameEmployeeName(r.rm_name, rmName)
        );
        if (dup) {
          throw new Error(`Employee "${rmName}" (or ID ${employeeId} / mobile ${mob10 || mobile}) already exists in the directory. Use Employee Lifecycle Edit instead.`);
        }
        const nextId = dir.reduce((mx, r) => Math.max(mx, Number(r.id) || 0), 300) + 1;
        dir.unshift({
          id: nextId,
          rm_name: rmName,
          employee_id: employeeId,
          emp_id: employeeId,
          team_name: teamName,
          captain_name: captainName || teamName,
          mobile_number: mob10 || mobile,
          dialer_id: dialerId,
          dialer_number: dialerNumber,
          waba_status: wabaStatus,
          manager_name: managerName,
          email,
          joining_date: joiningDate,
          leaving_date: '',
          emp_status: 'ACTIVE',
          status: 'active',
          isPhysical,
          pool
        });

        const hierarchy = cur.hierarchy ? JSON.parse(JSON.stringify(cur.hierarchy)) : { tree: {}, lookup: {}, aliases: {} };
        placeInHierarchy(hierarchy, rmName, managerName, captainName || teamName, teamName, isPhysical);

        const users = Array.isArray(cur.users) ? [...cur.users] : [];
        if (!skipUserAccount && cred && !users.some((u) => (u.email || '').toLowerCase() === email)) {
          const capKey = captainName || teamName;
          users.push({
            name: escapeHtml(rmName.slice(0, 100)),
            email,
            role: 'rm',
            rmName,
            employeeId,
            dialerId: dialerId || null,
            dialerNumber: dialerNumber || '',
            wabaStatus,
            mobile: mob10 || mobile,
            managerKey: managerName,
            captainKey: capKey,
            teamName,
            designation: `Relationship Manager (${teamName})`,
            permittedModules: ['l2', 'productivity', 'qa'],
            mustChangePassword: true,
            passwordChanged: false,
            passwordSalt: cred.salt,
            passwordHash: cred.hash,
            status: 'active',
            isProtected: false,
            createdAt: new Date().toISOString()
          });
        }

        return { ...cur, rmDirectory: dir, hierarchy, users };
      }, { bumpManifest: false });

      let updatedTrainingBatches = null;
      const { data: qaCurrent } = await readDomain('qaOps', { forceFresh: true });
      const empKey = employeeId.toLowerCase();
      const hasMatchingBatchRecord = (qaCurrent?.trainingBatches || []).some((batch) =>
        (batch.records || []).some((rec) =>
          isSameEmployeeName(rec.rmName, rmName) ||
          (empKey && String(rec.employeeId || '').trim().toLowerCase() === empKey)
        )
      );

      let latestManifest;
      if (hasMatchingBatchRecord) {
        const qaRes = await updateDomain('qaOps', (cur) => ({
          ...cur,
          trainingBatches: (cur.trainingBatches || []).map((batch) => ({
            ...batch,
            records: (batch.records || []).map((rec) => {
              const matched = isSameEmployeeName(rec.rmName, rmName) ||
                (empKey && String(rec.employeeId || '').trim().toLowerCase() === empKey);
              if (!matched) return rec;
              return {
                ...rec,
                rmName,
                employeeId,
                team: teamName,
                captain: captainName || teamName,
                manager: managerName,
                email: email || rec.email || '',
                mobile: normMobile10(mobile) || mobile || rec.mobile || '',
                joiningDate: joiningDate || rec.joiningDate || '',
                pool,
                isPhysical,
                attendanceByDate: rec.attendanceByDate ? { ...rec.attendanceByDate } : {}
              };
            })
          }))
        }), { bumpManifest: false });
        updatedTrainingBatches = qaRes.data.trainingBatches || [];
        latestManifest = await bumpManifestVersions(['governance', 'qaOps']);
      } else {
        latestManifest = await bumpManifestVersions(['governance']);
      }

      return res.status(200).json({
        success: true,
        rmDirectory: gov.rmDirectory,
        hierarchy: gov.hierarchy,
        users: (gov.users || []).map(sanitizeUserForClient),
        ...(updatedTrainingBatches !== null ? { trainingBatches: updatedTrainingBatches } : {}),
        temporaryPassword: rawTempPwd,
        versions: latestManifest.versions
      });
    }

    if (action === 'hr_update_employee') {
      if (!['admin', 'hr_trainer'].includes(actor.role)) {
        return sendSanitizedError(res, 403, 'Only HR / Trainer or Super Admin can update employee lifecycle details.');
      }
      const rmName = String(body.rm_name || '').replace(/\s+/g, ' ').trim();
      if (!rmName) return sendSanitizedError(res, 400, 'Employee name is required.');

      const employeeId = body.employee_id !== undefined ? String(body.employee_id || '').trim() : undefined;
      if (/[<>]/.test(rmName) || (employeeId !== undefined && /[<>]/.test(employeeId))) {
        return sendSanitizedError(res, 400, 'Employee name and ID must not contain < or > characters.');
      }
      const dialerId = body.dialer_id !== undefined ? String(body.dialer_id || '').trim() : undefined;
      const dialerNumber = body.dialer_number !== undefined ? String(body.dialer_number || '').replace(/\D/g, '').slice(-10) : undefined;
      const mobileNumber = body.mobile_number !== undefined ? String(body.mobile_number || '').replace(/\D/g, '').slice(-10) : undefined;
      const email = body.email !== undefined ? String(body.email || '').trim().toLowerCase() : undefined;
      if (email !== undefined && email !== '' && !EMAIL_REGEX.test(email)) {
        return sendSanitizedError(res, 400, 'Invalid email address format.');
      }
      const wabaStatus = body.waba_status !== undefined && ['Connected', 'Not Connected', 'Pending'].includes(body.waba_status) ? body.waba_status : undefined;
      const joiningDate = body.joining_date !== undefined ? String(body.joining_date || '').trim() : undefined;
      const leavingDate = body.leaving_date !== undefined ? String(body.leaving_date || '').trim() : undefined;
      const teamName = body.team_name !== undefined ? normalizeTeamName(body.team_name) : undefined;
      const captainName = body.captain_name !== undefined ? String(body.captain_name || '').trim() : undefined;
      const managerName = body.manager_name !== undefined ? String(body.manager_name || '').trim() : undefined;
      const isPhysicalInput = body.isPhysical !== undefined
        ? Boolean(body.isPhysical)
        : (body.pool !== undefined ? String(body.pool || '').toLowerCase().includes('physical') : undefined);
      const poolInput = body.pool !== undefined
        ? ((String(body.pool || '').toLowerCase().includes('physical') || isPhysicalInput) ? 'Physical Joy' : 'Digital Joy')
        : (isPhysicalInput !== undefined ? (isPhysicalInput ? 'Physical Joy' : 'Digital Joy') : undefined);

      let updatedRmRec = null;
      let provisionedTempPwd = null;

      const { data: gov } = await updateDomain('governance', (cur) => {
        const dir = Array.isArray(cur.rmDirectory) ? [...cur.rmDirectory] : [];
        const empKey = employeeId ? employeeId.toLowerCase() : '';
        const mobKey = normMobile10(body.mobile_number);

        // Precedence: match by rm_name (canonicalNameKey / lowercase) or employee_id FIRST; mobile only as fallback
        let idx = dir.findIndex((r) => isSameEmployeeName(r.rm_name, rmName));
        if (idx === -1 && empKey) {
          idx = dir.findIndex((r) => {
            const rEmp = String(r.employee_id || r.emp_id || '').trim().toLowerCase();
            return rEmp && rEmp === empKey;
          });
        }
        if (idx === -1 && mobKey) {
          idx = dir.findIndex((r) => normMobile10(r.mobile_number) === mobKey);
        }

        let prevEmail = '';
        let targetRmName = rmName;
        let nextRec;

        if (idx === -1) {
          // Upsert-if-missing from trainingBatches / dailyAttendance
          const maxId = dir.reduce((mx, r) => Math.max(mx, Number(r.id) || 0), 300);
          const resolvedIsPhys = Boolean(isPhysicalInput);
          const resolvedPool = poolInput || (resolvedIsPhys ? 'Physical Joy' : 'Digital Joy');
          const resolvedMgr = managerName || 'Executive';
          const resolvedTeam = resolvedIsPhys
            ? (teamName || `${resolvedMgr} - Physical Team`)
            : (teamName || 'CenturyJoy');
          const resolvedCap = resolvedIsPhys
            ? '— (Physical)'
            : (captainName || resolvedTeam);
          nextRec = {
            id: maxId + 1,
            rm_name: rmName,
            employee_id: employeeId || '',
            emp_id: employeeId || '',
            team_name: resolvedTeam,
            captain_name: resolvedCap,
            manager_name: resolvedMgr,
            mobile_number: mobileNumber || '',
            dialer_id: dialerId || '',
            dialer_number: dialerNumber || '',
            waba_status: wabaStatus || 'Pending',
            email: (email && EMAIL_REGEX.test(email)) ? email : '',
            joining_date: joiningDate || new Date().toISOString().slice(0, 10),
            leaving_date: leavingDate || '',
            emp_status: leavingDate ? 'SEPARATED' : 'ACTIVE',
            status: leavingDate ? 'inactive' : 'active',
            isPhysical: resolvedIsPhys,
            pool: resolvedPool,
            designation: `Relationship Manager (${resolvedTeam})`
          };
          dir.push(nextRec);
        } else {
          prevEmail = String(dir[idx].email || '').trim().toLowerCase();
          targetRmName = dir[idx].rm_name || rmName;
          nextRec = { ...dir[idx] };
          if (employeeId !== undefined) {
            nextRec.employee_id = employeeId;
            nextRec.emp_id = employeeId;
          } else if (nextRec.employee_id && !nextRec.emp_id) {
            nextRec.emp_id = nextRec.employee_id;
          }
          if (dialerId !== undefined) nextRec.dialer_id = dialerId;
          if (dialerNumber !== undefined) nextRec.dialer_number = dialerNumber;
          if (mobileNumber !== undefined) nextRec.mobile_number = mobileNumber;
          if (email !== undefined) nextRec.email = email;
          if (wabaStatus !== undefined) nextRec.waba_status = wabaStatus;
          if (joiningDate !== undefined) nextRec.joining_date = joiningDate;
          if (poolInput !== undefined) nextRec.pool = poolInput;
          if (isPhysicalInput !== undefined) nextRec.isPhysical = isPhysicalInput;
          if (teamName !== undefined && teamName) nextRec.team_name = teamName;
          if (captainName !== undefined && captainName) nextRec.captain_name = captainName;
          if (managerName !== undefined && managerName) nextRec.manager_name = managerName;
          if (nextRec.isPhysical && (captainName === undefined || !nextRec.captain_name)) {
            nextRec.captain_name = '— (Physical)';
          }
          if (teamName && (!nextRec.designation || /^relationship manager/i.test(nextRec.designation))) {
            nextRec.designation = `Relationship Manager (${nextRec.team_name})`;
          }
          if (leavingDate !== undefined) {
            nextRec.leaving_date = leavingDate;
            if (leavingDate) {
              nextRec.status = 'inactive';
              nextRec.emp_status = 'SEPARATED';
            } else {
              nextRec.status = 'active';
              nextRec.emp_status = 'ACTIVE';
            }
          }
          dir[idx] = nextRec;
        }

        updatedRmRec = nextRec;

        // Update users BEFORE calling dedupeRmDirectoryList(dir, users)
        const users = Array.isArray(cur.users) ? [...cur.users] : [];
        let uIdx = users.findIndex((u) =>
          isSameEmployeeName(u.rmName || u.name, targetRmName) ||
          isSameEmployeeName(u.rmName || u.name, rmName)
        );
        if (uIdx === -1 && prevEmail) {
          uIdx = users.findIndex((u) => (u.email || '').toLowerCase() === prevEmail);
        }

        if (uIdx !== -1) {
          const u = users[uIdx];
          const nextU = { ...u };
          if (employeeId !== undefined) nextU.employeeId = employeeId;
          if (dialerId !== undefined) nextU.dialerId = dialerId || null;
          if (dialerNumber !== undefined) nextU.dialerNumber = dialerNumber;
          if (mobileNumber !== undefined) nextU.mobile = mobileNumber;
          if (wabaStatus !== undefined) nextU.wabaStatus = wabaStatus;
          if (email !== undefined && EMAIL_REGEX.test(email)) {
            const emailConflict = users.some((other, oi) => oi !== uIdx && (other.email || '').toLowerCase() === email);
            if (!emailConflict) nextU.email = email;
          }
          if (nextRec.team_name) nextU.teamName = nextRec.team_name;
          if (u.role === 'rm') {
            if (nextRec.captain_name) nextU.captainKey = nextRec.captain_name;
            if (nextRec.manager_name) nextU.managerKey = nextRec.manager_name;
            if (nextRec.team_name) nextU.designation = `Relationship Manager (${nextRec.team_name})`;
          }
          if (isPhysicalInput !== undefined) nextU.isPhysicalOnly = Boolean(nextRec.isPhysical);
          if (leavingDate !== undefined) nextU.status = leavingDate ? 'inactive' : 'active';
          users[uIdx] = nextU;
        } else if (!nextRec.isPhysical && EMAIL_REGEX.test(nextRec.email || '') && nextRec.status !== 'inactive') {
          const targetEmail = nextRec.email.toLowerCase();
          if (!users.some((u) => (u.email || '').toLowerCase() === targetEmail)) {
            const rawPwd = generateTemporaryPassword();
            const cred = hashPassword(rawPwd);
            provisionedTempPwd = rawPwd;
            const capKey = nextRec.captain_name || nextRec.team_name;
            users.push({
              name: escapeHtml(nextRec.rm_name.slice(0, 100)),
              email: targetEmail,
              role: 'rm',
              rmName: nextRec.rm_name,
              employeeId: nextRec.employee_id || '',
              dialerId: nextRec.dialer_id || null,
              dialerNumber: nextRec.dialer_number || '',
              wabaStatus: nextRec.waba_status || 'Pending',
              mobile: nextRec.mobile_number || '',
              managerKey: nextRec.manager_name || 'Executive',
              captainKey: capKey,
              teamName: nextRec.team_name,
              designation: `Relationship Manager (${nextRec.team_name})`,
              permittedModules: ['l2', 'productivity', 'qa'],
              mustChangePassword: true,
              passwordChanged: false,
              passwordSalt: cred.salt,
              passwordHash: cred.hash,
              status: 'active',
              isProtected: false,
              createdAt: new Date().toISOString()
            });
          }
        }

        const hierarchy = cur.hierarchy ? JSON.parse(JSON.stringify(cur.hierarchy)) : { tree: {}, lookup: {}, aliases: {} };
        hierarchy.tree = hierarchy.tree || {};
        hierarchy.lookup = hierarchy.lookup || {};
        removeFromHierarchyTree(hierarchy.tree, targetRmName);
        removeFromHierarchyLookup(hierarchy.lookup, targetRmName);
        if (!isSameEmployeeName(targetRmName, rmName)) {
          removeFromHierarchyTree(hierarchy.tree, rmName);
          removeFromHierarchyLookup(hierarchy.lookup, rmName);
        }
        if (!nextRec.leaving_date && !nextRec.isPhysical) {
          placeInHierarchy(
            hierarchy,
            nextRec.rm_name,
            nextRec.manager_name,
            nextRec.captain_name || nextRec.team_name,
            nextRec.team_name,
            false
          );
        }

        const nextDir = dedupeRmDirectoryList(dir, users);
        if (email === '') {
          const clearedIdx = nextDir.findIndex((r) => isSameEmployeeName(r.rm_name, nextRec.rm_name));
          if (clearedIdx !== -1) nextDir[clearedIdx] = { ...nextDir[clearedIdx], email: '' };
        }
        return { ...cur, rmDirectory: nextDir, hierarchy, users };
      }, { bumpManifest: false });

      const updatedEmpKey = String(updatedRmRec?.employee_id || '').trim().toLowerCase();
      const qaRes = await updateDomain('qaOps', (cur) => ({
        ...cur,
        trainingBatches: (cur.trainingBatches || []).map((batch) => ({
          ...batch,
          records: (batch.records || []).map((rec) => {
            const matched = isSameEmployeeName(rec.rmName, updatedRmRec?.rm_name || rmName) ||
              (updatedEmpKey && rec.employeeId && String(rec.employeeId).trim().toLowerCase() === updatedEmpKey);
            if (!matched) return rec;
            return {
              ...rec,
              rmName: updatedRmRec.rm_name || rec.rmName,
              employeeId: updatedRmRec.employee_id || rec.employeeId || '',
              team: normalizeTeamName(updatedRmRec.team_name || rec.team || ''),
              captain: updatedRmRec.captain_name || rec.captain || '',
              manager: updatedRmRec.manager_name || rec.manager || '',
              email: email !== undefined ? updatedRmRec.email : (updatedRmRec.email || rec.email || ''),
              mobile: updatedRmRec.mobile_number || rec.mobile || '',
              joiningDate: updatedRmRec.joining_date || rec.joiningDate || '',
              pool: updatedRmRec.pool || rec.pool || 'Digital Joy',
              isPhysical: updatedRmRec.isPhysical !== undefined ? Boolean(updatedRmRec.isPhysical) : Boolean(rec.isPhysical),
              attendanceByDate: rec.attendanceByDate ? { ...rec.attendanceByDate } : {}
            };
          })
        }))
      }), { bumpManifest: false });

      const latestManifest = await bumpManifestVersions(['governance', 'qaOps']);

      return res.status(200).json({
        success: true,
        rmDirectory: gov.rmDirectory,
        hierarchy: gov.hierarchy,
        users: (gov.users || []).map(sanitizeUserForClient),
        trainingBatches: qaRes.data.trainingBatches || [],
        ...(provisionedTempPwd ? { temporaryPassword: provisionedTempPwd } : {}),
        versions: latestManifest.versions
      });
    }

    // ------------------------------------------------------------------------
    // 5. GOVERNANCE: PUBLIC MODULE GATES, USERS CRUD, HIERARCHY & RM DIRECTORY
    // ------------------------------------------------------------------------
    if (action === 'update_public_modules') {
      if (!isAdmin) {
        return sendSanitizedError(res, 403, 'Only Super Admin can change Public Module Release Gates.');
      }
      const cfg = body.config || {};
      const nextConfig = {
        consolidated: Boolean(cfg.consolidated),
        divisions: Boolean(cfg.divisions),
        l2: Boolean(cfg.l2),
        productivity: Boolean(cfg.productivity),
        qa: Boolean(cfg.qa),
        qc_insights: Boolean(cfg.qc_insights),
        training: cfg.training !== false
      };
      const { manifest } = await updateDomain('governance', (cur) => ({
        ...cur,
        publicModulesConfig: nextConfig
      }));
      return res.status(200).json({ success: true, publicModulesConfig: nextConfig, versions: manifest.versions });
    }

    if (action === 'user_create') {
      if (!isAdmin) return sendSanitizedError(res, 403, 'Super Admin privileges required.');
      const u = body.user || {};
      const normalizedEmail = String(u.email || '').trim().toLowerCase();
      if (!u.name || !EMAIL_REGEX.test(normalizedEmail) || normalizedEmail.length > 254) {
        return sendSanitizedError(res, 400, 'Valid user name and official email are required.');
      }
      const targetRole = String(u.role || 'viewer').toLowerCase().trim();
      if (!ALLOWED_ROLES.includes(targetRole)) {
        return sendSanitizedError(res, 400, 'Invalid role selected.');
      }

      const suppliedPwd = String(u.initialPassword || '').trim();
      if (suppliedPwd && suppliedPwd.length < 6) {
        return sendSanitizedError(res, 400, 'Password must be at least 6 characters.');
      }
      const rawPwd = suppliedPwd || generateTemporaryPassword();
      const cred = hashPassword(rawPwd);

      let created = null;
      const { data: gov, manifest } = await updateDomain('governance', (cur) => {
        const list = cur.users || [];
        if (list.some((x) => (x.email || '').toLowerCase() === normalizedEmail)) {
          throw new Error(`A user with email "${normalizedEmail}" already exists.`);
        }
        created = {
          name: escapeHtml(String(u.name).trim().slice(0, 100)),
          email: normalizedEmail,
          role: targetRole,
          rmName: u.rmName || (targetRole === 'rm' ? String(u.name).trim().slice(0, 100) : null),
          dialerId: u.dialerId || null,
          mobile: u.mobile || '',
          managerKey: u.managerKey || 'all',
          captainKey: u.captainKey || null,
          teamName: u.teamName || null,
          qaScope: u.qaScope || (targetRole === 'auditor' ? 'self' : 'all'),
          canUploadQA: Boolean(u.canUploadQA),
          canUploadTelephony: Boolean(u.canUploadTelephony),
          canUploadL2: Boolean(u.canUploadL2),
          permittedModules: Array.isArray(u.permittedModules)
            ? u.permittedModules
            : (targetRole === 'rm' ? ['l2', 'productivity', 'qa'] : null),
          designation: String(u.designation || '').trim() || (targetRole === 'rm' ? `Relationship Manager (${u.teamName || 'Digital Joy'})` : 'Staff Member'),
          isPhysicalOnly: Boolean(u.isPhysicalOnly),
          mustChangePassword: true,
          passwordChanged: false,
          passwordSalt: cred.salt,
          passwordHash: cred.hash,
          status: 'active',
          isProtected: false,
          createdAt: new Date().toISOString(),
          temporaryPassword: rawPwd
        };
        const nextUsers = [...list, created];
        const nextDir = upsertUserIntoRmDirectory(cur, created);
        return { ...cur, users: nextUsers, rmDirectory: nextDir };
      });

      return res.status(200).json({
        success: true,
        user: sanitizeUserForClient(created),
        users: (gov.users || []).map(sanitizeUserForClient),
        rmDirectory: gov.rmDirectory || [],
        temporaryPassword: created.temporaryPassword,
        versions: manifest.versions
      });
    }

    if (action === 'sync_missing_logins') {
      if (!isAdmin) return sendSanitizedError(res, 403, 'Super Admin privileges required.');
      const filterTeam = String(body.teamName || '').trim().toLowerCase();
      const createdAccounts = [];

      const { data: gov, manifest } = await updateDomain('governance', (cur) => {
        const list = [...(cur.users || [])];
        const dir = cur.rmDirectory || [];
        const existingEmails = new Set(list.map((u) => String(u.email || '').trim().toLowerCase()).filter(Boolean));
        const existingNames = new Set(
          list.flatMap((u) => [u.rmName, u.name]).map((v) => String(v || '').trim().toLowerCase()).filter(Boolean)
        );
        const existingDialers = new Set(list.map((u) => String(u.dialerId || '').trim().toLowerCase()).filter(Boolean));

        for (const r of dir) {
          if (!r || r.status === 'inactive') continue;
          const rName = String(r.rm_name || '').trim();
          const rTeam = String(r.team_name || '').trim();
          if (!rName) continue;
          if (filterTeam && rTeam.toLowerCase() !== filterTeam) continue;

          const rEmail = String(r.email || '').trim().toLowerCase();
          const rDialer = String(r.dialer_id || '').trim().toLowerCase();
          if (
            (rEmail && existingEmails.has(rEmail)) ||
            existingNames.has(rName.toLowerCase()) ||
            (rDialer && existingDialers.has(rDialer))
          ) {
            continue;
          }

          let genEmail = rEmail;
          if (!genEmail || !EMAIL_REGEX.test(genEmail)) {
            const slug = rName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'rm';
            genEmail = `${slug}@centuryply.com`;
            let suffix = 2;
            while (existingEmails.has(genEmail)) {
              genEmail = `${slug}${suffix}@centuryply.com`;
              suffix += 1;
            }
          }

          const isCap = String(r.designation || '').toLowerCase().includes('captain') ||
            String(r.captain_name || '').trim().toLowerCase() === rName.toLowerCase();
          const role = isCap ? 'captain' : 'rm';
          const rawPwd = generateTemporaryPassword();
          const cred = hashPassword(rawPwd);

          const newUser = {
            name: escapeHtml(rName.slice(0, 100)),
            email: genEmail,
            role,
            rmName: rName.slice(0, 100),
            dialerId: r.dialer_id || null,
            mobile: r.mobile_number || '',
            managerKey: r.manager_name || 'all',
            captainKey: isCap ? rName : (r.captain_name || null),
            teamName: rTeam || 'Digital Joy',
            qaScope: 'self',
            canUploadQA: false,
            canUploadTelephony: false,
            canUploadL2: false,
            permittedModules: role === 'captain' ? ['consolidated', 'divisions', 'l2', 'productivity', 'qa'] : ['l2', 'productivity', 'qa'],
            designation: r.designation || (isCap ? `Team Captain (${rTeam || 'Digital Joy'})` : `Relationship Manager (${rTeam || 'Digital Joy'})`),
            isPhysicalOnly: false,
            mustChangePassword: true,
            passwordChanged: false,
            passwordSalt: cred.salt,
            passwordHash: cred.hash,
            status: 'active',
            isProtected: false,
            createdAt: new Date().toISOString(),
            temporaryPassword: rawPwd
          };

          list.push(newUser);
          existingEmails.add(genEmail);
          existingNames.add(rName.toLowerCase());
          if (rDialer) existingDialers.add(rDialer);
          createdAccounts.push({ name: rName, email: genEmail, role, teamName: rTeam, temporaryPassword: rawPwd });
        }

        return { ...cur, users: list };
      });

      return res.status(200).json({
        success: true,
        createdAccounts,
        users: (gov.users || []).map(sanitizeUserForClient),
        versions: manifest.versions
      });
    }

    if (action === 'deduplicate_rm_directory') {
      if (!isAdmin && sessionUser?.role !== 'hr_trainer') return sendSanitizedError(res, 403, 'Admin or HR / Trainer privileges required.');
      let removedCount = 0;

      const { data: gov, manifest } = await updateDomain('governance', (cur) => {
        const rawDir = cur.rmDirectory || [];
        const cleaned = dedupeRmDirectoryList(rawDir, cur.users || []);
        removedCount = Math.max(0, rawDir.length - cleaned.length);
        return { ...cur, rmDirectory: cleaned };
      });

      return res.status(200).json({
        success: true,
        removedCount,
        rmDirectory: gov.rmDirectory || [],
        versions: manifest.versions
      });
    }

    if (action === 'user_update') {
      if (!isAdmin) return sendSanitizedError(res, 403, 'Super Admin privileges required.');
      const targetEmail = String(body.email || '').trim().toLowerCase();
      const updates = body.updates || {};
      if (!targetEmail) return sendSanitizedError(res, 400, 'Target user email required.');

      let updatedUser = null;
      const { data: gov, manifest } = await updateDomain('governance', (cur) => {
        const list = cur.users || [];
        const idx = list.findIndex((x) => (x.email || '').toLowerCase() === targetEmail);
        if (idx === -1) throw new Error(`User "${targetEmail}" not found.`);

        const existing = list[idx];
        if (existing.isProtected && updates.role && updates.role !== 'admin') {
          throw new Error('Cannot downgrade protected developer / superadmin role.');
        }

        const {
          initialPassword, passwordHash, passwordSalt, isProtected,
          name, role, rmName, dialerId, mobile, managerKey, captainKey, teamName, qaScope,
          canUploadQA, canUploadTelephony, canUploadL2, permittedModules,
          designation, isPhysicalOnly, status
        } = updates;

        let nextCreds = {};
        if (typeof initialPassword === 'string' && initialPassword.trim().length > 0) {
          const pwdTrim = initialPassword.trim();
          if (pwdTrim.length < 6) {
            throw new Error('New password must be at least 6 characters.');
          }
          const cred = hashPassword(pwdTrim);
          nextCreds = {
            passwordSalt: cred.salt,
            passwordHash: cred.hash,
            mustChangePassword: true,
            passwordChanged: false,
            passwordUpdatedAt: new Date().toISOString()
          };
        }

        const safeProfile = {};
        if (name !== undefined) safeProfile.name = escapeHtml(String(name).trim().slice(0, 100));
        if (role !== undefined && ALLOWED_ROLES.includes(String(role).toLowerCase())) safeProfile.role = String(role).toLowerCase();
        if (rmName !== undefined) safeProfile.rmName = rmName;
        if (dialerId !== undefined) safeProfile.dialerId = dialerId;
        if (mobile !== undefined) safeProfile.mobile = mobile;
        if (managerKey !== undefined) safeProfile.managerKey = managerKey;
        if (captainKey !== undefined) safeProfile.captainKey = captainKey;
        if (teamName !== undefined) safeProfile.teamName = teamName;
        if (qaScope !== undefined) safeProfile.qaScope = qaScope;
        if (canUploadQA !== undefined) safeProfile.canUploadQA = Boolean(canUploadQA);
        if (canUploadTelephony !== undefined) safeProfile.canUploadTelephony = Boolean(canUploadTelephony);
        if (canUploadL2 !== undefined) safeProfile.canUploadL2 = Boolean(canUploadL2);
        if (Array.isArray(permittedModules) || permittedModules === null) safeProfile.permittedModules = permittedModules;
        if (designation !== undefined) safeProfile.designation = String(designation || '').trim();
        if (isPhysicalOnly !== undefined) safeProfile.isPhysicalOnly = Boolean(isPhysicalOnly);
        if (status === 'active' || status === 'suspended') safeProfile.status = status;

        updatedUser = {
          ...existing,
          ...safeProfile,
          ...nextCreds,
          updatedAt: new Date().toISOString()
        };
        const nextUsers = [...list];
        nextUsers[idx] = updatedUser;
        const nextDir = upsertUserIntoRmDirectory(cur, updatedUser);
        return { ...cur, users: nextUsers, rmDirectory: nextDir };
      });

      return res.status(200).json({
        success: true,
        user: sanitizeUserForClient(updatedUser),
        users: (gov.users || []).map(sanitizeUserForClient),
        rmDirectory: gov.rmDirectory || [],
        versions: manifest.versions
      });
    }

    if (action === 'user_delete' || action === 'user_toggle_status') {
      if (!isAdmin) return sendSanitizedError(res, 403, 'Super Admin privileges required.');
      const targetEmail = String(body.email || '').trim().toLowerCase();
      if (!targetEmail) return sendSanitizedError(res, 400, 'Target email required.');

      const { data: gov, manifest } = await updateDomain('governance', (cur) => {
        const list = cur.users || [];
        const target = list.find((x) => (x.email || '').toLowerCase() === targetEmail);
        if (!target) throw new Error('User not found.');
        if (target.isProtected) throw new Error('Protected system accounts cannot be deleted or suspended.');

        if (action === 'user_delete') {
          const nextUsers = list.filter((x) => (x.email || '').toLowerCase() !== targetEmail);
          const targetNames = new Set(
            [target.name, target.rmName].map((v) => String(v || '').trim().toLowerCase()).filter(Boolean)
          );
          const targetDialer = String(target.dialerId || '').trim().toLowerCase();
          const nextDir = (cur.rmDirectory || []).filter((r) => {
            const rEmail = String(r.email || '').trim().toLowerCase();
            const rName = String(r.rm_name || '').trim().toLowerCase();
            const rDialer = String(r.dialer_id || '').trim().toLowerCase();
            if (rEmail && rEmail === targetEmail) return false;
            if (targetNames.has(rName)) return false;
            if (targetDialer && rDialer && rDialer === targetDialer) return false;
            return true;
          });
          const nextTree = JSON.parse(JSON.stringify(cur.hierarchy?.tree || {}));
          for (const mk in nextTree) {
            for (const ck in nextTree[mk]) {
              nextTree[mk][ck] = (nextTree[mk][ck] || []).filter(
                (ag) => !targetNames.has(String(ag || '').trim().toLowerCase())
              );
            }
          }
          return {
            ...cur,
            users: nextUsers,
            rmDirectory: nextDir,
            hierarchy: { ...(cur.hierarchy || {}), tree: nextTree }
          };
        }
        const nextStatus = target.status === 'active' ? 'suspended' : 'active';
        return {
          ...cur,
          users: list.map((x) => ((x.email || '').toLowerCase() === targetEmail ? { ...x, status: nextStatus } : x))
        };
      });

      return res.status(200).json({
        success: true,
        users: (gov.users || []).map(sanitizeUserForClient),
        rmDirectory: gov.rmDirectory || [],
        hierarchy: gov.hierarchy || null,
        versions: manifest.versions
      });
    }

    if (action === 'promote_employee') {
      if (!isAdmin) return sendSanitizedError(res, 403, 'Super Admin privileges required.');
      const candidateName = String(body.candidateName || '').trim();
      const targetRole = body.targetRole === 'manager' ? 'manager' : 'captain';
      const teamName = String(body.teamName || '').trim();
      const managerName = String(body.managerName || 'Arijit Nath').trim();
      const officialEmail = String(body.officialEmail || '').trim().toLowerCase();
      const previousEmail = String(body.previousEmail || '').trim().toLowerCase();

      if (!candidateName) {
        return sendSanitizedError(res, 400, 'Candidate name is required for promotion.');
      }
      if (!EMAIL_REGEX.test(officialEmail) || !officialEmail.endsWith('@centuryply.com')) {
        return sendSanitizedError(res, 400, 'An official @centuryply.com email address is required for promoted Captains/Managers.');
      }

      const fullModules = ['consolidated', 'divisions', 'l2', 'productivity', 'qa'];
      const { data: gov, manifest: govManifest } = await updateDomain('governance', (cur) => {
        const list = cur.users || [];
        const candLower = candidateName.toLowerCase();
        const conflict = list.find(
          (u) =>
            (u.email || '').toLowerCase() === officialEmail &&
            (u.name || '').toLowerCase().trim() !== candLower &&
            (u.rmName || '').toLowerCase().trim() !== candLower &&
            (u.email || '').toLowerCase() !== previousEmail
        );
        if (conflict) {
          throw new Error(`Email "${officialEmail}" is already assigned to another user (${conflict.name}).`);
        }

        const idx = list.findIndex(
          (u) =>
            (previousEmail && (u.email || '').toLowerCase() === previousEmail) ||
            (u.rmName || '').toLowerCase().trim() === candLower ||
            (u.name || '').toLowerCase().trim() === candLower
        );

        const nextProfile = {
          name: escapeHtml(candidateName.slice(0, 100)),
          email: officialEmail,
          role: targetRole,
          managerKey: targetRole === 'manager' ? candidateName : managerName,
          captainKey: targetRole === 'captain' ? candidateName : null,
          teamName: teamName || null,
          designation: targetRole === 'manager' ? 'Senior Manager' : `Team Captain (${teamName || 'Pod'})`,
          permittedModules: fullModules,
          status: 'active',
          updatedAt: new Date().toISOString()
        };

        let nextUsers;
        if (idx !== -1) {
          nextUsers = [...list];
          nextUsers[idx] = { ...list[idx], ...nextProfile };
        } else {
          const rawPwd = generateTemporaryPassword();
          const cred = hashPassword(rawPwd);
          nextUsers = [
            ...list,
            {
              ...nextProfile,
              isPhysicalOnly: false,
              canUploadQA: false,
              canUploadL2: false,
              mustChangePassword: true,
              passwordChanged: false,
              passwordSalt: cred.salt,
              passwordHash: cred.hash,
              isProtected: false,
              createdAt: new Date().toISOString(),
              temporaryPassword: rawPwd
            }
          ];
        }
        return { ...cur, users: nextUsers };
      });

      let qaVersions = {};
      if (teamName) {
        const { manifest: qaManifest } = await updateDomain('qaOps', (cur) => {
          const chains = { ...(cur.teamEmailChains || {}) };
          const existingChain = chains[teamName] || {};
          const mgrEmail = `${managerName.toLowerCase().replace(/\s+/g, '.')}@centuryply.com`;
          const baseCc = Array.isArray(existingChain.cc)
            ? existingChain.cc
            : [mgrEmail, 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'];
          const nextCc = Array.from(
            new Set([mgrEmail, ...baseCc].filter((e) => e && e.toLowerCase() !== officialEmail && !e.toLowerCase().includes('mousumi')))
          );
          chains[teamName] = {
            to: [officialEmail],
            cc: nextCc
          };
          return { ...cur, teamEmailChains: chains };
        });
        qaVersions = qaManifest.versions;
      }

      return res.status(200).json({
        success: true,
        users: (gov.users || []).map(sanitizeUserForClient),
        versions: { ...govManifest.versions, ...qaVersions }
      });
    }

    if (action === 'update_hierarchy') {
      if (!isAdmin) return sendSanitizedError(res, 403, 'Super Admin privileges required.');
      if (!body.hierarchy || typeof body.hierarchy !== 'object') {
        return sendSanitizedError(res, 400, 'Valid hierarchy object required.');
      }
      const { manifest } = await updateDomain('governance', (cur) => ({
        ...cur,
        hierarchy: body.hierarchy
      }));
      return res.status(200).json({ success: true, versions: manifest.versions });
    }

    if (action === 'save_governance_snapshot') {
      // Used cleanly after complex RM mapping, offboarding, promotion, or team creation operations
      if (!isAdmin) return sendSanitizedError(res, 403, 'Super Admin privileges required.');
      const { patch } = body;
      if (!patch || typeof patch !== 'object') {
        return sendSanitizedError(res, 400, 'Governance patch required.');
      }

      const { manifest } = await updateDomain('governance', (cur) => ({
        ...cur,
        ...(patch.hierarchy !== undefined ? { hierarchy: patch.hierarchy } : {}),
        ...(patch.rmDirectory !== undefined ? { rmDirectory: dedupeRmDirectoryList(patch.rmDirectory, cur.users || []) } : {}),
        ...(patch.customTeams !== undefined ? { customTeams: patch.customTeams } : {}),
        ...(patch.removedTeams !== undefined ? { removedTeams: patch.removedTeams } : {}),
        ...(patch.lastOffboardAction !== undefined ? { lastOffboardAction: patch.lastOffboardAction } : {})
      }));

      let latestManifest = manifest;
      // Also sync QA audit team/captain/manager if an RM reassignment specified rmSync
      if (patch.qaAuditSync && patch.qaAuditSync.rmName) {
        const s = patch.qaAuditSync;
        const normTeam = s.teamName ? normalizeTeamName(s.teamName) : undefined;
        const qaRes = await updateDomain('qaOps', (cur) => ({
          ...cur,
          qaAudits: (cur.qaAudits || []).map((a) =>
            a.rm_name && a.rm_name.toLowerCase() === s.rmName.toLowerCase()
              ? {
                  ...a,
                  captain_name: s.captainName || a.captain_name,
                  manager_name: s.managerName || a.manager_name,
                  team_name: normTeam || a.team_name,
                  franchise: normTeam || a.franchise || a.team_name
                }
              : a
          )
        }));
        latestManifest = qaRes.manifest;
      }

      return res.status(200).json({ success: true, versions: latestManifest.versions });
    }

    // ------------------------------------------------------------------------
    // ADMIN: RESTORE SINGLE DOMAIN FROM BROWSER CACHE / BACKUP SNAPSHOT
    // ------------------------------------------------------------------------
    if (action === 'restore_domain_snapshot') {
      if (!isAdmin) {
        return sendSanitizedError(res, 403, 'Only Super Admin can restore domain snapshots.');
      }
      const domain = String(body.domain || '');
      if (!['tickets', 'telephony', 'qaOps', 'governance'].includes(domain)) {
        return sendSanitizedError(res, 400, 'Invalid snapshot domain.');
      }
      let snap = body.payload;
      if (body.gzRows) {
        snap = sanitizePayload(decompressGzipJson(body.gzRows));
      }
      if (!snap || (typeof snap !== 'object')) {
        return sendSanitizedError(res, 400, 'Snapshot payload missing.');
      }
      if (domain === 'tickets' || domain === 'telephony') {
        const arr = Array.isArray(snap) ? snap : [];
        const { manifest } = await updateDomain(domain, () => arr);
        return res.status(200).json({ success: true, domain, count: arr.length, versions: manifest.versions });
      }
      if (domain === 'qaOps') {
        const rmDir = govInitial?.rmDirectory || [];
        const normalizedQaAudits = Array.isArray(snap.qaAudits)
          ? snap.qaAudits.map((a) => normalizeQaAuditForSync(a, rmDir))
          : null;
        const { manifest } = await updateDomain('qaOps', (cur) => ({
          ...cur,
          ...snap,
          qaAudits: normalizedQaAudits !== null ? normalizedQaAudits : (cur.qaAudits || []),
          dialerCalls: Array.isArray(snap.dialerCalls) ? snap.dialerCalls : (cur.dialerCalls || []),
          uploadHistory: Array.isArray(snap.uploadHistory) ? snap.uploadHistory : (cur.uploadHistory || []),
          coachingLogs: Array.isArray(snap.coachingLogs) ? snap.coachingLogs : (cur.coachingLogs || []),
          trainingBatches: Array.isArray(snap.trainingBatches) ? snap.trainingBatches : (cur.trainingBatches || []),
          dailyAttendance: Array.isArray(snap.dailyAttendance) ? snap.dailyAttendance : (cur.dailyAttendance || [])
        }));
        return res.status(200).json({ success: true, domain, versions: manifest.versions });
      }
      // governance: preserve existing server-side password hashes while restoring directory/hierarchy/teams
      const { manifest } = await updateDomain('governance', (cur) => ({
        ...cur,
        ...(snap.hierarchy ? { hierarchy: snap.hierarchy } : {}),
        ...(Array.isArray(snap.rmDirectory) ? { rmDirectory: dedupeRmDirectoryList(snap.rmDirectory, cur.users) } : {}),
        ...(Array.isArray(snap.customTeams) ? { customTeams: snap.customTeams } : {}),
        ...(Array.isArray(snap.removedTeams) ? { removedTeams: snap.removedTeams } : {}),
        ...(snap.publicModulesConfig ? { publicModulesConfig: snap.publicModulesConfig } : {})
      }));
      return res.status(200).json({ success: true, domain, versions: manifest.versions });
    }

    if (action === 'training_batch_sync_to_lifecycle') {
      if (!['admin', 'hr_trainer'].includes(actor.role)) {
        return sendSanitizedError(res, 403, 'Only HR / Trainer or Super Admin can sync training batch to Employee Lifecycle.');
      }
      const targetBatchId = String(body.batchId || '').trim();
      if (!targetBatchId) return sendSanitizedError(res, 400, 'Batch ID is required.');

      const { data: gov } = await readDomain('governance');
      const govUsers = gov?.users || [];
      const govRmDirectory = gov?.rmDirectory || [];

      const { data: qaOps } = await readDomain('qaOps', { forceFresh: true });
      const targetBatch = (qaOps?.trainingBatches || []).find((b) => String(b.id) === targetBatchId || b.batchNo === targetBatchId);
      if (!targetBatch) return sendSanitizedError(res, 404, 'Training batch not found.');

      const syncedRecords = [];
      const alreadySyncedKeys = new Set();
      govRmDirectory.forEach((r) => alreadySyncedKeys.add(getLifecycleNameKey(r.rm_name)));

      const toSync = (targetBatch.records || []).filter((rec) => {
        const name = String(rec.rmName || rec.rm_name || '').trim();
        const key = getLifecycleNameKey(name);
        if (!name) return false;
        if (alreadySyncedKeys.has(key)) return false;
        if (rec.isPhysical && rec.skipUserAccount !== false) return false;
        return true;
      });

      if (toSync.length === 0) {
        return res.status(200).json({ success: true, message: 'All trainees already synced to Employee Lifecycle.', count: 0 });
      }

      // Create user accounts for Digital Joy trainees
      const usersToAdd = [];
      for (const rec of toSync) {
        const name = String(rec.rmName || rec.rm_name || '').replace(/\s+/g, ' ').trim();
        const empId = String(rec.employeeId || rec.emp_id || '').trim();
        const team = normalizeTeamName(String(rec.team || rec.team_name || '').trim());
        const captain = String(rec.captain || rec.captain_name || '').trim();
        const manager = String(rec.manager || rec.manager_name || '').trim() || 'Arijit Nath';
        const email = String(rec.email || '').trim().toLowerCase() || `${String(name || '').split(' ').slice(0, 2).join('.').toLowerCase()}@centuryply.com`;
        const mobile = normMobile10(rec.mobile || rec.mobile_number || '');
        const joiningDate = String(rec.joiningDate || rec.joining_date || '').trim();
        const pool = (String(rec.pool || '').toLowerCase().includes('physical') || rec.isPhysical) ? 'Physical Joy' : 'Digital Joy';
        const isPhysical = pool === 'Physical Joy';
        if (isPhysical) continue;

        if (!empId || !mobile || !team || !captain || !manager || !joiningDate) {
          continue; // Skip incomplete records
        }

        const rawPwd = generateTemporaryPassword();
        const cred = hashPassword(rawPwd);
        const capKey = captain || team;
        usersToAdd.push({
          name: name.slice(0, 100),
          email,
          role: 'rm',
          rmName: name,
          employeeId: empId,
          dialerId: rec.dialerId ? String(rec.dialerId).trim() : null,
          dialerNumber: normMobile10(rec.dialerNumber),
          wabaStatus: ['Connected', 'Not Connected', 'Pending'].includes(rec.wabaStatus) ? rec.wabaStatus : 'Pending',
          mobile,
          managerKey: manager,
          captainKey: capKey,
          teamName: team,
          designation: `Relationship Manager (${team})`,
          permittedModules: ['l2', 'productivity', 'qa'],
          mustChangePassword: true,
          passwordChanged: false,
          passwordSalt: cred.salt,
          passwordHash: cred.hash,
          status: 'active',
          isProtected: false,
          createdAt: new Date().toISOString()
        });
      }

      const govResult = await updateDomain('governance', (cur) => {
        const dir = Array.isArray(cur.rmDirectory) ? [...cur.rmDirectory] : [];
        const users = Array.isArray(cur.users) ? [...cur.users] : [];
        const nextId = dir.reduce((mx, r) => Math.max(mx, Number(r.id) || 0), 300) + 1;
        const hierarchy = cur.hierarchy ? JSON.parse(JSON.stringify(cur.hierarchy)) : { tree: {}, lookup: {}, aliases: {} };

        for (const rec of toSync) {
          const name = String(rec.rmName || rec.rm_name || '').replace(/\s+/g, ' ').trim();
          const empId = String(rec.employeeId || rec.emp_id || '').trim();
          const team = normalizeTeamName(String(rec.team || rec.team_name || '').trim());
          const captain = String(rec.captain || rec.captain_name || '').trim();
          const manager = String(rec.manager || rec.manager_name || '').trim() || 'Arijit Nath';
          const joiningDate = String(rec.joiningDate || rec.joining_date || '').trim();
          const mobile = normMobile10(rec.mobile || rec.mobile_number || '');
          const pool = (String(rec.pool || '').toLowerCase().includes('physical') || rec.isPhysical) ? 'Physical Joy' : 'Digital Joy';
          const isPhysical = pool === 'Physical Joy';
          const wabaStatus = ['Connected', 'Not Connected', 'Pending'].includes(rec.wabaStatus) ? rec.wabaStatus : 'Pending';

          if (!name || !empId || !mobile || !team) continue;

          dir.unshift({
            id: nextId + dir.length,
            rm_name: name,
            employee_id: empId,
            emp_id: empId,
            team_name: team,
            captain_name: isPhysical ? '— (Physical)' : captain || team,
            mobile_number: mobile,
            dialer_id: rec.dialerId ? String(rec.dialerId).trim() : '',
            dialer_number: rec.dialerNumber ? normMobile10(rec.dialerNumber) : '',
            waba_status: wabaStatus,
            manager_name: manager,
            email: rec.email || '',
            joining_date: joiningDate,
            leaving_date: '',
            emp_status: 'ACTIVE',
            status: 'active',
            isPhysical,
            pool
          });

          if (!isPhysical) {
            placeInHierarchy(hierarchy, name, manager, captain || team, team, false);
          }
        }

        return { ...cur, rmDirectory: dir, hierarchy, users: [...users, ...usersToAdd] };
      }, { bumpManifest: false });

      const latestManifest = await bumpManifestVersions(['governance']);
      return res.status(200).json({
        success: true,
        syncedCount: toSync.length,
        userAccountsCreated: usersToAdd.length,
        rmDirectory: govResult.data?.rmDirectory || govRmDirectory,
        versions: latestManifest.versions
      });
    }

    return sendSanitizedError(res, 400, `Unrecognized mutation action: ${escapeHtml(action)}`);
  } catch (err) {
    if (err.message && /already exists|not found|Protected|Cannot downgrade|Maximum|Expected/i.test(err.message)) {
      return sendSanitizedError(res, 400, err.message);
    }
    // Enhanced error message for debugging (always includes actual error for investigation)
    const debugMessage = `Failed to synchronize changes with cloud database. Details: ${err.message || err} | ${err.stack ? err.stack.split('\n')[0] : ''}`;
    return sendSanitizedError(res, 500, debugMessage, err);
  }
}
