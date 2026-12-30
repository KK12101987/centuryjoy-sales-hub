/**
 * Pure ESM QA Audit Normalization & Export Helpers
 * Shared across browser React modules, Node tests, and Vercel Serverless / Google Bridge sync.
 * Zero DOM/React/Vite-specific imports and zero static JSON imports.
 */

export const QA_HISTORY_CSV_HEADERS = [
  { label: 'Audit ID', key: 'id' },
  { label: 'Franchise / Team', key: 'franchise_team' },
  { label: 'Relationship Manager (RM)', key: 'rm_name' },
  { label: 'Assigned Team Captain', key: 'captain_name' },
  { label: 'Senior Manager', key: 'manager_name' },
  { label: 'Customer Mobile No.', key: 'mobile_number' },
  { label: 'Call Duration (MM:SS)', key: 'call_duration_mmss' },
  { label: 'Call Date', key: 'call_date' },
  { label: 'Audit Date', key: 'audit_date' },
  { label: 'Auditor Name', key: 'auditor_name' },
  { label: 'greeting', key: 'greeting' },
  { label: 'project_reg', key: 'project_reg' },
  { label: 'need_discovery', key: 'need_discovery' },
  { label: 'upsell', key: 'upsell' },
  { label: 'marketing_benefit', key: 'marketing_benefit' },
  { label: 'softskills', key: 'softskills' },
  { label: 'objection_handling', key: 'objection_handling' },
  { label: 'call_closure', key: 'call_closure' },
  { label: 'overall_score', key: 'overall_score' },
  { label: 'QA Score %', key: 'scoreFormatted' },
  { label: 'Compliance Status', key: 'status' },
  { label: 'Missed Checkpoints', key: 'pointer_missed' },
  { label: 'Auditor Remarks', key: 'observation' }
];

const CANONICAL_PARAM_KEYS = [
  'greeting',
  'project_reg',
  'need_discovery',
  'upsell',
  'marketing_benefit',
  'softskills',
  'objection_handling',
  'call_closure'
];

const MONTH_ABBR = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12
};

function isEmptyLike(raw) {
  if (raw === null || raw === undefined) return true;
  const s = String(raw).trim();
  if (!s) return true;
  return /^(n\/?a|—|-|null|undefined)$/i.test(s);
}

function formatSecondsAsMMSS(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '';
  const rounded = Math.round(totalSeconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Formats call duration into canonical MM:SS (allowing MM >= 60, e.g. "62:05").
 * Returns '' for empty, 'N/A', '—', or invalid values without fabricating defaults.
 */
export function formatCallDurationMMSS(raw) {
  if (isEmptyLike(raw)) return '';

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return '';
    if (raw < 1) return formatSecondsAsMMSS(raw * 86400);
    return formatSecondsAsMMSS(raw);
  }

  const trimmed = String(raw).trim();

  // "HH:MM:SS"
  const hmsMatch = trimmed.match(/^(\d{1,5}):(\d{1,2}):(\d{1,2})$/);
  if (hmsMatch) {
    const h = Number(hmsMatch[1]);
    const m = Number(hmsMatch[2]);
    const s = Number(hmsMatch[3]);
    if (Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)) {
      return formatSecondsAsMMSS(h * 3600 + m * 60 + s);
    }
  }

  // "M:SS" or "MM:SS" (including MM >= 60)
  const msMatch = trimmed.match(/^(\d{1,5}):(\d{1,2})$/);
  if (msMatch) {
    const m = Number(msMatch[1]);
    const s = Number(msMatch[2]);
    if (Number.isFinite(m) && Number.isFinite(s)) {
      return formatSecondsAsMMSS(m * 60 + s);
    }
  }

  const numeric = Number(trimmed.replace(/,/g, ''));
  if (Number.isFinite(numeric) && numeric > 0) {
    if (numeric < 1) return formatSecondsAsMMSS(numeric * 86400);
    return formatSecondsAsMMSS(numeric);
  }

  return '';
}

function buildValidIsoDate(year, month, day) {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1900 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return '';
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() + 1 !== month ||
    d.getUTCDate() !== day
  ) {
    return '';
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Formats ISO dates, ISO datetimes, DD-MM-YYYY, DD/MM/YYYY, DD-MMM-YYYY, and Excel serials
 * into canonical "YYYY-MM-DD". Returns '' when missing or unparseable (never falls back to today).
 */
export function formatIsoDateOnly(raw) {
  if (isEmptyLike(raw)) return '';

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return '';
    return raw.toISOString().slice(0, 10);
  }

  const excelSerial =
    typeof raw === 'number'
      ? raw
      : /^\d{5}(\.\d+)?$/.test(String(raw).trim())
        ? Number(String(raw).trim())
        : NaN;
  if (Number.isFinite(excelSerial) && excelSerial > 20000 && excelSerial < 100000) {
    const epochMs = Date.UTC(1899, 11, 30);
    const d = new Date(epochMs + Math.floor(excelSerial) * 86400000);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }

  const s = String(raw).trim();

  // YYYY-MM-DD or YYYY/MM/DD (including ISO datetimes)
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return buildValidIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD-MMM-YYYY or DD-MMM-YY
  const mmmMatch = s.match(/^(\d{1,2})[-/\s]([a-zA-Z]{3,4})[-/\s](\d{2,4})(?:\s.*)?$/);
  if (mmmMatch) {
    const day = Number(mmmMatch[1]);
    const month = MONTH_ABBR[mmmMatch[2].toLowerCase()];
    let year = Number(mmmMatch[3]);
    if (year < 100) year += 2000;
    if (month) {
      return buildValidIsoDate(year, month, day);
    }
  }

  // DD-MM-YYYY or DD/MM/YYYY (or MM/DD/YYYY when second part > 12)
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})(?:\s.*)?$/);
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    let day = p1;
    let month = p2;
    if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    }
    return buildValidIsoDate(year, month, day);
  }

  return '';
}

/**
 * Strips synthetic placeholders ("N/A (Historical Call)", "N/A", "NA", "—") -> ''.
 */
export function sanitizeCustomerMobile(raw) {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim();
  if (!s) return '';
  if (/^(n\/?a(\s*\(historical\s*call\))?|—|-|null|undefined)$/i.test(s)) {
    return '';
  }
  return s;
}

function pickScore(...candidates) {
  for (const val of candidates) {
    if (val === undefined || val === null) continue;
    if (typeof val === 'number') {
      if (Number.isFinite(val)) return val;
      continue;
    }
    const s = String(val).trim();
    if (!s) continue;
    if (/^n\/?a$/i.test(s)) return 'N/A';
    const num = Number(s);
    if (Number.isFinite(num)) return num;
  }
  return '';
}

/**
 * Extracts all 8 canonical QA parameter scores plus overall_score cleanly,
 * preserving numeric 0 and 'N/A' without using falsy || fallbacks.
 */
export function extractQaParameters(audit) {
  const a = audit && typeof audit === 'object' ? audit : {};
  const p = a.parameters && typeof a.parameters === 'object' && !Array.isArray(a.parameters) ? a.parameters : {};

  const greeting = pickScore(p.greeting, a.greeting, p.introduction, a.introduction);
  const project_reg = pickScore(p.project_reg, a.project_reg, p.project_registration, a.project_registration);
  const need_discovery = pickScore(
    p.need_discovery,
    a.need_discovery,
    p.requirement_understanding,
    a.requirement_understanding,
    p.pricing_requirement,
    a.pricing_requirement
  );
  const upsell = pickScore(
    p.upsell,
    a.upsell,
    p.product_fitment,
    a.product_fitment,
    p.cross_upsell,
    a.cross_upsell
  );
  const marketing_benefit = pickScore(p.marketing_benefit, a.marketing_benefit);
  const softskills = pickScore(p.softskills, a.softskills, p.softskill, a.softskill);
  const objection_handling = pickScore(p.objection_handling, a.objection_handling);
  const call_closure = pickScore(p.call_closure, a.call_closure);
  const overall_score = a.is_fatal
    ? 0
    : pickScore(p.overall_score, a.overall_score, a.percentage, a.total_score);

  return {
    greeting,
    project_reg,
    need_discovery,
    upsell,
    marketing_benefit,
    softskills,
    objection_handling,
    call_closure,
    overall_score
  };
}

function normLookupKey(val) {
  return String(val || '')
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, '_');
}

function buildRmLookup(rmDirectory = []) {
  const map = new Map();
  if (!Array.isArray(rmDirectory)) return () => null;

  for (const rm of rmDirectory) {
    if (!rm || rm.status === 'inactive') continue;
    if (rm.rm_name) {
      const lower = String(rm.rm_name).toLowerCase().trim();
      map.set(lower, rm);
      map.set(normLookupKey(rm.rm_name), rm);
    }
    if (rm.dialer_id) {
      String(rm.dialer_id)
        .split(/[,;|]+/)
        .map((d) => d.trim())
        .filter(Boolean)
        .forEach((d) => {
          map.set(d.toLowerCase(), rm);
          map.set(normLookupKey(d), rm);
        });
    }
  }

  // Known spelling variant alias
  if (map.has('swastika kolla') && !map.has('swasitka kolla')) {
    map.set('swasitka kolla', map.get('swastika kolla'));
  }

  return (rmName, agentId) => {
    const ag = String(agentId || '').toLowerCase().trim();
    const nm = String(rmName || '').toLowerCase().trim();
    return (
      (ag ? map.get(ag) || map.get(normLookupKey(ag)) : null) ||
      (nm ? map.get(nm) || map.get(normLookupKey(nm)) : null) ||
      null
    );
  };
}

function isExplicitSupervisionValue(val) {
  if (!val) return false;
  const s = String(val).trim();
  return /direct\s*supervision/i.test(s) || /—\s*\(physical\)/i.test(s);
}

/**
 * Normalizes a QA audit record for storage / Google Bridge sync / frontend resolution:
 * - Preserves all original fields
 * - Strips synthetic mobile placeholders
 * - Resolves team_name & franchise prioritizing live rmDirectory
 * - Enriches rm_name / captain_name / manager_name without overwriting explicit Direct Supervision / Physical markers
 * - Guarantees numeric overall_score (0 if is_fatal)
 * - Syncs canonical parameter keys inside audit.parameters while preserving extra keys
 */
export function normalizeQaAuditForSync(audit, rmDirectory = []) {
  if (!audit || typeof audit !== 'object') return audit;

  const findRm = buildRmLookup(rmDirectory);
  const dirMatch = findRm(audit.rm_name, audit.agent_id);

  const cleanedMobile = sanitizeCustomerMobile(
    audit.mobile_number ?? audit.phone_no ?? audit.customer_mobile
  );

  const resolvedTeam = dirMatch?.team_name || audit.team_name || audit.franchise || '';
  const resolvedRmName = dirMatch?.rm_name || audit.rm_name || '';
  const resolvedCaptain = isExplicitSupervisionValue(audit.captain_name)
    ? audit.captain_name
    : (dirMatch?.captain_name || audit.captain_name || '');
  const resolvedManager = isExplicitSupervisionValue(audit.manager_name)
    ? audit.manager_name
    : (dirMatch?.manager_name || audit.manager_name || '');

  const extracted = extractQaParameters(audit);
  const existingParams =
    audit.parameters && typeof audit.parameters === 'object' && !Array.isArray(audit.parameters)
      ? { ...audit.parameters }
      : {};

  for (const key of CANONICAL_PARAM_KEYS) {
    if (extracted[key] !== '') {
      existingParams[key] = extracted[key];
    }
  }

  const numericOverall = audit.is_fatal
    ? 0
    : (extracted.overall_score !== '' &&
        extracted.overall_score !== 'N/A' &&
        Number.isFinite(Number(extracted.overall_score))
        ? Number(extracted.overall_score)
        : 0);

  return {
    ...audit,
    mobile_number: cleanedMobile,
    rm_name: resolvedRmName,
    captain_name: resolvedCaptain,
    manager_name: resolvedManager,
    team_name: resolvedTeam,
    franchise: resolvedTeam,
    overall_score: numericOverall,
    parameters: existingParams
  };
}

/**
 * Builds flattened 23-column rows matching QA_HISTORY_CSV_HEADERS for CSV export.
 * Enforces privacy & data integrity:
 * - Customer Mobile No. comes strictly from audit record (never rmDirectory.mobile_number)
 * - Call Date never falls back to audit_date
 * - Missing durations / dates stay '' (never fabricated)
 */
export function buildQaHistoryExportRows(audits, rmDirectory = []) {
  if (!Array.isArray(audits) || audits.length === 0) return [];
  const findRm = buildRmLookup(rmDirectory);

  return audits.map((audit) => {
    const a = audit && typeof audit === 'object' ? audit : {};
    const dirMatch = findRm(a.rm_name, a.agent_id);
    const params = extractQaParameters(a);

    const captainName = isExplicitSupervisionValue(a.captain_name)
      ? a.captain_name
      : (dirMatch?.captain_name || a.captain_name || '');
    const managerName = isExplicitSupervisionValue(a.manager_name)
      ? a.manager_name
      : (dirMatch?.manager_name || a.manager_name || '');

    const overallScore = a.is_fatal ? 0 : params.overall_score;
    const scoreFormatted = a.is_fatal
      ? '0%'
      : overallScore === 'N/A'
        ? 'N/A'
        : overallScore !== ''
          ? `${overallScore}%`
          : '';

    const status = a.is_fatal
      ? 'FATAL BREACH (0%)'
      : overallScore !== '' && overallScore !== 'N/A' && Number(overallScore) >= 85
        ? 'BENCHMARK MET'
        : 'COACHING';

    return {
      id: a.id ?? a.audit_id ?? '',
      franchise_team: dirMatch?.team_name || a.team_name || a.franchise || '',
      rm_name: dirMatch?.rm_name || a.rm_name || '',
      captain_name: captainName,
      manager_name: managerName,
      mobile_number: sanitizeCustomerMobile(a.mobile_number || a.phone_no || a.customer_mobile || ''),
      call_duration_mmss: formatCallDurationMMSS(a.call_duration ?? a.duration),
      call_date: formatIsoDateOnly(a.call_date),
      audit_date: formatIsoDateOnly(a.audit_date || a.created_at),
      auditor_name: a.auditor_name || '',
      greeting: params.greeting,
      project_reg: params.project_reg,
      need_discovery: params.need_discovery,
      upsell: params.upsell,
      marketing_benefit: params.marketing_benefit,
      softskills: params.softskills,
      objection_handling: params.objection_handling,
      call_closure: params.call_closure,
      overall_score: overallScore,
      scoreFormatted,
      status,
      pointer_missed: a.pointer_missed || '',
      observation: a.observation || a.feedback || a.observations || ''
    };
  });
}
