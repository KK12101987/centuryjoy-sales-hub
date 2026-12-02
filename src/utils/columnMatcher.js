import hierarchyData from '../data/hierarchy.json';

// Target canonical schema fields
export const CANONICAL_FIELDS = [
  { key: 'ticketNo', label: 'Ticket Number', required: true, aliases: ['ticket no', 'ticketno', 'ticket', 'ticket_no', 'ticket number', 'ticket id', 'crm ticket', 'crm id', 'crm no', 'sr no', 'complaint no', 'case id', 'ticket_id'] },
  { key: 'finalTotalAmount', label: 'Total Amount', required: true, aliases: ['final total amount', 'total amount', 'final amount', 'amount', 'net amount', 'value', 'approved amount', 'grand total', 'ticket amount'] },
  { key: 'l2ApprovedDate', label: 'L2 Approved Date', required: false, aliases: ['l2 approved date', 'l2 approved date time', 'l2 approval date', 'l2 approved on', 'l2 approved', 'approved date', 'approval date', 'approved on', 'disbursement date', 'l2 date', 'approved_date', 'date'] },
  { key: 'relationshipManager', label: 'Relationship Manager', required: false, aliases: ['relationship manager', 'rm name', 'rmname', 'rm', 'created by', 'createdby', 'account manager', 'sales person', 'executive', 'owner', 'agent', 'creator'] },
  { key: 'l2Assign', label: 'L2 Approver / Assignee', required: false, aliases: ['l2 assign', 'l2 approver', 'l2 approved user', 'l2 assigned to', 'l2 user name', 'l2 user', 'assignee', 'l2 assignee', 'reviewer', 'approver', 'approved by'] },
  { key: 'architectName', label: 'Architect / Firm Name', required: false, aliases: ['architect name', 'architect', 'arch name', 'customer', 'customer name', 'user name', 'party name', 'name'] },
  { key: 'userCode', label: 'User Code', required: false, aliases: ['user code', 'usercode', 'architect code', 'party code', 'member code', 'code'] },
  { key: 'source', label: 'Source Channel', required: false, aliases: ['source', 'ticket source', 'lead source', 'source channel', 'channel', 'app / web', 'platform', 'app source', 'medium', 'created from'] },
  { key: 'createdDate', label: 'Created Date', required: false, aliases: ['created date', 'creation date', 'created on', 'create date', 'created_date'] },
  { key: 'l1ApprovedDateTime', label: 'L1 Approved Date', required: false, aliases: ['l1 approved date time', 'l1 approved date', 'l1 date', 'l1 approved', 'l1 date time'] },
  { key: 'l1ApprovedUser', label: 'L1 Approver User', required: false, aliases: ['l1 approved user', 'l1 user', 'l1 approver', 'l1 reviewer'] },
  { key: 'isAuditable', label: 'Is Auditable (Disregarded for Audit Status)', required: false, aliases: ['is auditable', 'is_auditable', 'audit status'] },
  { key: 'invType', label: 'Invoice Type (Audit Compliance Driver)', required: false, aliases: ['inv type', 'invoice type', 'inv_type', 'invoice_type', 'type of invoice', 'invoice category', 'audit type', 'audit category', 'auditable type', 'bill type'] },
  { key: 'team', label: 'Team / Pod', required: false, aliases: ['team', 'team name', 'pod', 'pod name', 'team pod', 'franchise', 'division', 'group', 'branch', 'cluster'] }
];

const cleanToken = (s) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function autoDetectColumnMapping(headers) {
  const mapping = {};
  const usedHeaders = new Set();
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    clean: cleanToken(h),
  }));

  // Pass 1: Exact normalized matches first across all fields
  for (const field of CANONICAL_FIELDS) {
    const cleanAliases = field.aliases.map(cleanToken);
    for (const nh of normalizedHeaders) {
      if (usedHeaders.has(nh.raw) || !nh.clean) continue;
      if (cleanAliases.includes(nh.clean)) {
        mapping[field.key] = nh.raw;
        usedHeaders.add(nh.raw);
        break;
      }
    }
  }

  // Pass 2: Safe substring fallback for remaining unmapped fields
  for (const field of CANONICAL_FIELDS) {
    if (mapping[field.key]) continue;
    const cleanAliases = field.aliases.map(cleanToken).filter((a) => a.length >= 3);
    for (const nh of normalizedHeaders) {
      if (usedHeaders.has(nh.raw) || nh.clean.length < 3) continue;
      const isMatch = cleanAliases.some((alias) => {
        if (nh.clean.includes(alias)) return true;
        return nh.clean.length >= 4 && alias.includes(nh.clean);
      });
      if (isMatch) {
        mapping[field.key] = nh.raw;
        usedHeaders.add(nh.raw);
        break;
      }
    }
  }

  return mapping;
}

export function normalizeName(name) {
  if (!name || typeof name !== 'string') return '';
  return name
    .trim()
    .replace(/^(mr\.?|mrs\.?|ms\.?|dr\.?)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const MONTH_ABBR = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

/**
 * Parses Excel dates (serial numbers, Date instances, ISO, DD-MMM-YY, or slash strings) into YYYY-MM-DD
 * without IST->UTC -1 day drift. Returns '' for unparseable text.
 */
export function parseDate(val) {
  if (!val && val !== 0) return '';
  if (val instanceof Date && !isNaN(val)) {
    const adjusted = new Date(val.getTime() + 60000);
    const yyyy = adjusted.getFullYear();
    const mm = String(adjusted.getMonth() + 1).padStart(2, '0');
    const dd = String(adjusted.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  const numVal = typeof val === 'number' ? val : (/^\d{5}(\.\d+)?$/.test(String(val).trim()) ? Number(val) : NaN);
  if (!isNaN(numVal) && numVal > 20000 && numVal < 100000) {
    const epochMs = Date.UTC(1899, 11, 30);
    const d = new Date(epochMs + Math.floor(numVal) * 86400000);
    return isNaN(d) ? '' : d.toISOString().split('T')[0];
  }
  const s = String(val).trim();
  if (!s) return '';

  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // DD-MMM-YYYY or DD-MMM-YY (e.g. 29-Nov-2026 / 29 Nov 26)
  const mmmMatch = s.match(/^(\d{1,2})[-/\s]([a-zA-Z]{3,4})[-/\s](\d{2,4})/);
  if (mmmMatch) {
    const day = Number(mmmMatch[1]);
    const mon = MONTH_ABBR[mmmMatch[2].toLowerCase()];
    let yr = Number(mmmMatch[3]);
    if (yr < 100) yr += 2000;
    if (mon && day >= 1 && day <= 31 && yr >= 1990 && yr <= 2100) {
      return `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY, DD-MM-YYYY, MM/DD/YYYY, DD/MM/YY
  const parts = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (parts) {
    let p1 = Number(parts[1]);
    let p2 = Number(parts[2]);
    let yr = Number(parts[3]);
    if (yr < 100) yr += 2000;
    let day = p1;
    let month = p2;
    if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && yr >= 1990 && yr <= 2100) {
      return `${yr}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(s);
  if (!isNaN(parsed) && parsed.getFullYear() > 1990 && parsed.getFullYear() < 2100) {
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const dd = String(parsed.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return '';
}

/**
 * Sanitizes numeric amount (handles 'Rs. 50,000', '₹1,25,000.50', etc.)
 */
export function parseAmount(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : Math.round(val * 100) / 100;
  if (!val) return 0;
  const cleaned = String(val)
    .trim()
    .replace(/^[^0-9-]+/, '')
    .replace(/,/g, '')
    .replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : Math.round(num * 100) / 100;
}

/**
 * Normalizes display strings cleanly at ingestion (CSV formula escaping happens at export time).
 */
export function sanitizeString(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

const CANONICAL_TEAM_MAP = [
  { keys: ['unity 1', 'unity i', 'unity-1', 'unity-i'], team: 'Unity-I', captain: 'Arijit Nath', manager: 'Arijit Nath' },
  { keys: ['unity 2', 'unity ii', 'unity-2', 'unity-ii', 'vibrant'], team: 'Unity-II', captain: 'Arshi Afreen Jamal', manager: 'Arijit Nath' },
  { keys: ['catlyst 1', 'catlyst i', 'catlyst-1', 'catlyst-i', 'catalyst 1', 'catalyst i'], team: 'Catlyst-I', captain: 'Pallabi Chura', manager: 'Surajit Laha' },
  { keys: ['catlyst 2', 'catlyst ii', 'catlyst-2', 'catlyst-ii', 'catalyst 2', 'catalyst ii'], team: 'Catlyst-II', captain: 'Nasima Banu', manager: 'Surajit Laha' },
  { keys: ['soarzone 1', 'soarzone i', 'soarzone-1', 'soarzone-i', 'apex'], team: 'SoarZone-I', captain: 'Shiuli Bhattacharjee', manager: 'Niladri Bhadra' },
  { keys: ['soarzone 2', 'soarzone ii', 'soarzone-2', 'soarzone-ii', 'dynamic'], team: 'SoarZone-II', captain: 'Ranjana Mohajan', manager: 'Niladri Bhadra' },
  { keys: ['zenith'], team: 'Zenith Pod', captain: 'Silpa Palchina', manager: 'Arijit Nath' },
];

/**
 * Normalizes uploaded rows into canonical ticket records joined with live governance hierarchy.
 * Respects CenturyJoyApp (Physical) vs CenturyJoy (Digital) and strictly drives
 * Auditable / Non-Auditable status from Invoice Type (Inv Type).
 */
export function transformUploadedData(rows, mapping, govContext = {}) {
  const staticLookup = hierarchyData.lookup || {};
  const aliases = hierarchyData.aliases || {};

  // Build live lookup prioritizing active rmDirectory & live hierarchy.tree
  const liveLookup = { ...staticLookup };
  const liveTeamLookup = {};

  const tree = govContext?.hierarchy?.tree || {};
  for (const [mgr, capObj] of Object.entries(tree)) {
    for (const [cap, members] of Object.entries(capObj || {})) {
      if (Array.isArray(members)) {
        for (const m of members) {
          const nm = normalizeName(m);
          if (nm) liveLookup[nm] = { manager: mgr, captain: cap, member: m };
        }
      }
    }
  }

  for (const rm of govContext?.rmDirectory || []) {
    if (!rm?.rm_name) continue;
    const nm = normalizeName(rm.rm_name);
    if (nm) {
      liveLookup[nm] = {
        manager: rm.manager_name || liveLookup[nm]?.manager || 'Unassigned / Other',
        captain: rm.captain_name || liveLookup[nm]?.captain || 'Unassigned / Other',
        member: rm.rm_name,
        team: rm.team_name,
      };
    }
    if (rm.team_name && rm.manager_name) {
      liveTeamLookup[cleanToken(rm.team_name)] = {
        team: rm.team_name,
        captain: rm.captain_name || 'Direct Supervision',
        manager: rm.manager_name,
      };
    }
  }

  // Filter out blank/trailing/total summary rows
  const validRows = rows.filter((row) => {
    const tNo = String(mapping['ticketNo'] ? row[mapping['ticketNo']] || '' : '').trim();
    const rm = String(mapping['relationshipManager'] ? row[mapping['relationshipManager']] || '' : '').trim();
    const src = String(mapping['source'] ? row[mapping['source']] || '' : '').trim();
    const joined = `${tNo} ${rm} ${src}`.toLowerCase();
    if (/^(grand\s*)?total$/i.test(tNo) || /^(grand\s*)?total$/i.test(rm) || joined.includes('grand total')) {
      return false;
    }
    return Boolean(tNo || rm);
  });

  return validRows.map((row, idx) => {
    const getVal = (key) => (mapping[key] ? row[mapping[key]] : undefined);

    const rawRM = String(getVal('relationshipManager') || getVal('createdBy') || 'Unassigned').trim();
    const normRM = normalizeName(rawRM);
    const mappedRM = aliases[normRM] || normRM;
    const rmEntry = liveLookup[mappedRM];

    let manager = rmEntry?.manager || 'Unassigned / Other';
    let captain = rmEntry?.captain || 'Unassigned / Other';
    const canonicalRM = rmEntry?.member || rawRM;

    // Determine Source & Stream (Golden CRM Rule)
    const rawSource = String(getVal('source') || '').trim();
    const rawTeam = String(getVal('team') || '').trim();
    const srcLow = rawSource.toLowerCase();
    const tLow = rawTeam.toLowerCase();

    let isPhysical = false;
    let stream = 'Digital Pod';

    if (
      srcLow.includes('centuryjoyapp') ||
      /\b(physical|field|offline)\b/.test(srcLow) ||
      srcLow === 'app'
    ) {
      isPhysical = true;
      stream = 'Physical Team';
    } else if (
      srcLow.includes('centuryjoy') ||
      /\b(web|digital)\b/.test(srcLow)
    ) {
      isPhysical = false;
      stream = 'Digital Pod';
    } else if (
      tLow.includes('physical') ||
      tLow.includes('gujrat') ||
      manager === 'Amit Singal' ||
      (rmEntry && rmEntry.captain === rmEntry.manager && manager !== 'Unassigned / Other')
    ) {
      isPhysical = true;
      stream = 'Physical Team';
    }

    if (isPhysical) {
      captain = 'None (Direct Supervision)';
      if (tLow.includes('surajit')) manager = 'Surajit Laha';
      else if (tLow.includes('arijit')) manager = 'Arijit Nath';
      else if (tLow.includes('niladri') || tLow.includes('gujrat')) manager = 'Niladri Bhadra';
      else if (tLow.includes('amit')) manager = 'Amit Singal';
    } else if (manager === 'Unassigned / Other' || captain === 'Unassigned / Other') {
      const tClean = cleanToken(rawTeam);
      const teamHit =
        liveTeamLookup[tClean] ||
        CANONICAL_TEAM_MAP.find((entry) => entry.keys.some((k) => tClean.includes(cleanToken(k))));

      if (teamHit) {
        manager = teamHit.manager;
        captain = teamHit.captain;
      } else if (tLow.includes('pallabi') || tLow.includes('nasima')) {
        manager = 'Surajit Laha';
        captain = tLow.includes('pallabi') ? 'Pallabi Chura' : 'Nasima Banu';
      } else if (tLow.includes('arshi') || tLow.includes('arijit')) {
        manager = 'Arijit Nath';
        captain = tLow.includes('arshi') ? 'Arshi Afreen Jamal' : (rmEntry?.captain || 'Arshi Afreen Jamal');
      } else if (tLow.includes('shiuli') || tLow.includes('ranjana')) {
        manager = 'Niladri Bhadra';
        captain = tLow.includes('shiuli') ? 'Shiuli Bhattacharjee' : 'Ranjana Mohajan';
      }
    }

    const teamDisplay = isPhysical
      ? `${manager} - Physical Team`
      : `Pod - ${captain}`;

    // Invoice Type: Disregard "Is Auditable", use ONLY "Invoice Type" (Inv Type)
    const rawInvType = String(getVal('invType') || '').trim();
    const invType = rawInvType.toLowerCase().includes('non') ? 'Non-Auditable' : 'Auditable';

    const l2DateStr = parseDate(getVal('l2ApprovedDate'));
    const createdStr = parseDate(getVal('createdDate'));
    const l1Str = parseDate(getVal('l1ApprovedDateTime'));

    let tatL1 = null;
    let tatCreated = null;

    if (l2DateStr && l1Str) {
      const dL2 = new Date(l2DateStr);
      const dL1 = new Date(l1Str);
      if (!isNaN(dL2) && !isNaN(dL1)) {
        tatL1 = Math.round(((dL2 - dL1) / (1000 * 3600 * 24)) * 100) / 100;
      }
    }

    if (l2DateStr && createdStr) {
      const dL2 = new Date(l2DateStr);
      const dC = new Date(createdStr);
      if (!isNaN(dL2) && !isNaN(dC)) {
        tatCreated = Math.round(((dL2 - dC) / (1000 * 3600 * 24)) * 100) / 100;
      }
    }

    const ticketNo = sanitizeString(getVal('ticketNo') || `TKT-${Date.now()}-${idx}`);
    const amount = parseAmount(getVal('finalTotalAmount'));

    return {
      ticketNo,
      l2ApprovedDate: l2DateStr || createdStr || '',
      createdDate: createdStr || l2DateStr || '',
      l1ApprovedDateTime: l1Str || '',
      source: sanitizeString(rawSource || (isPhysical ? 'CenturyJoyApp' : 'CenturyJoy')),
      architectName: sanitizeString(getVal('architectName') || 'N/A'),
      userCode: sanitizeString(getVal('userCode') || 'N/A'),
      relationshipManager: canonicalRM,
      createdBy: sanitizeString(getVal('createdBy') || canonicalRM),
      finalTotalAmount: amount,
      isAuditable: invType === 'Auditable' ? 'Yes' : 'No',
      invType,
      l1ApprovedUser: sanitizeString(getVal('l1ApprovedUser') || 'Auto'),
      l2Assign: sanitizeString(getVal('l2Assign') || 'Unassigned'),
      l2Status: 'Approved',
      team: sanitizeString(rawTeam || rmEntry?.team || (isPhysical ? `${manager} - Physical` : captain)),
      teamDisplay,
      captain,
      manager,
      stream,
      isPhysical,
      tatL1ToL2Days: tatL1,
      tatCreatedToL2Days: tatCreated,
    };
  });
}
