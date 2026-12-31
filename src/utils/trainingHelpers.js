import * as XLSX from 'xlsx';

export const KNOWN_TRAINERS = [
  'Pradip Chakraborty',
  'Dhriti Sundar Bose',
  'Kushal Kar',
  'Arindam Mitra',
];

export function toTitleCaseName(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function normalizeTeamName(name) {
  if (!name) return '';
  const clean = String(name).trim().replace(/\s+/g, ' ');
  const stripped = clean.replace(/^team\s+/i, '');
  if (/^unity[-_\s]*(2|ii)$/i.test(stripped)) return 'Unity-II';
  if (/^unity[-_\s]*(1|i)$/i.test(stripped)) return 'Unity-I';
  if (/^cat[a]?lyst[-_\s]*(2|ii)$/i.test(stripped)) return 'Catlyst-II';
  if (/^cat[a]?lyst[-_\s]*(1|i)$/i.test(stripped)) return 'Catlyst-I';
  if (/^soar\s*zone[-_\s]*(2|ii)$/i.test(stripped)) return 'SoarZone-II';
  if (/^soar\s*zone[-_\s]*(1|i)$/i.test(stripped)) return 'SoarZone-I';
  return clean;
}

/**
 * Normalizes a training batch object so legacy and new batch shapes
 * consistently expose `batchName`, `days`, `records`, `trainers`, and `dayTrainers`.
 */
export function normalizeBatch(batch = {}) {
  const startDate = String(batch.startDate || new Date().toISOString().slice(0, 10)).trim();
  const days = Array.isArray(batch.days) && batch.days.length > 0
    ? [...new Set(batch.days.map((d) => String(d).trim()).filter(Boolean))].sort()
    : [startDate];

  const rawRecords = Array.isArray(batch.records)
    ? batch.records
    : Array.isArray(batch.attendees)
      ? batch.attendees
      : [];

  const records = rawRecords.map((rec) => {
    if (typeof rec === 'string') {
      return {
        rmName: rec,
        employeeId: '',
        team: '',
        captain: '',
        manager: '',
        pool: '',
        isPhysical: false,
        email: '',
        mobile: '',
        joiningDate: '',
        dialerId: '',
        dialerNumber: '',
        wabaStatus: '',
        attendanceByDate: {},
      };
    }
    const rawPool = String(rec.pool || '').trim();
    const isPhysical = Boolean(rec.isPhysical) || rawPool.toLowerCase().includes('physical');
    return {
      rmName: String(rec.rmName || rec.rm_name || rec.name || '').trim(),
      employeeId: String(rec.employeeId || rec.employee_id || rec.emp_id || '').trim(),
      team: normalizeTeamName(String(rec.team || rec.team_name || '').trim()),
      captain: String(rec.captain || rec.captain_name || '').trim(),
      manager: String(rec.manager || rec.manager_name || '').trim(),
      pool: isPhysical ? 'Physical Joy' : rawPool,
      isPhysical,
      email: String(rec.email || '').trim().toLowerCase(),
      mobile: String(rec.mobile || rec.mobile_number || '').trim(),
      joiningDate: String(rec.joiningDate || rec.joining_date || '').trim(),
      dialerId: String(rec.dialerId || rec.dialer_id || '').trim(),
      dialerNumber: String(rec.dialerNumber || rec.dialer_number || '').trim(),
      wabaStatus: String(rec.wabaStatus || rec.waba_status || '').trim(),
      attendanceByDate: rec.attendanceByDate && typeof rec.attendanceByDate === 'object'
        ? { ...rec.attendanceByDate }
        : {},
    };
  }).filter((r) => r.rmName);

  const trainers = Array.isArray(batch.trainers) && batch.trainers.length > 0
    ? batch.trainers.map((t) => String(t).trim()).filter(Boolean)
    : String(batch.trainerName || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

  return {
    ...batch,
    batchNo: batch.batchNo || batch.batchNumber || '',
    batchName: batch.batchName || batch.topic || 'Induction & Product Training',
    topic: batch.topic || batch.batchName || 'Induction & Product Training',
    startDate,
    endDate: batch.endDate || days[days.length - 1] || startDate,
    days,
    records,
    trainers,
    trainerName: trainers.join(', ') || batch.trainerName || '',
    dayTrainers: batch.dayTrainers && typeof batch.dayTrainers === 'object' ? { ...batch.dayTrainers } : {},
    isHistorical: Boolean(batch.isHistorical),
  };
}

export function isSundayDate(dateStr = '') {
  const s = String(dateStr || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !isNaN(d.getTime()) && d.getUTCDay() === 0;
}

export function getWeekdayLabel(dateStr = '') {
  const s = String(dateStr || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const d = new Date(`${s}T00:00:00Z`);
  if (isNaN(d.getTime())) return '';
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] || '';
}

/**
 * Calculates attended days and attendance percentage for one trainee record.
 * P = 1.0, HD = 0.5, A = 0.0. Sundays and Week Offs (WO) are excluded from working days.
 */
export function calcRecordAttendance(record, days = []) {
  const byDate = record?.attendanceByDate || {};
  let attendedDays = 0;
  let markedDays = 0;
  let workingDays = 0;

  for (const d of days) {
    const val = String(byDate[d] || '').toUpperCase().trim();
    const isWo = val === 'WO' || val === 'W O' || val === 'WEEK OFF';
    if (isWo || (isSundayDate(d) && !val)) continue;
    workingDays += 1;
    if (!val) continue;
    markedDays += 1;
    if (val === 'P' || val === 'PRESENT') attendedDays += 1;
    else if (val === 'HD' || val === 'HALF' || val === 'HALF-DAY') attendedDays += 0.5;
  }

  const denom = markedDays > 0 ? markedDays : workingDays;
  const pct = denom > 0 ? Math.round((attendedDays / denom) * 1000) / 10 : 0;
  return { attendedDays, markedDays, totalDays: workingDays, pct };
}

/**
 * Computes overall trainee count and average attendance % for a batch.
 */
export function calcBatchAttendanceSummary(batch) {
  const norm = normalizeBatch(batch);
  const traineeCount = norm.records.length;
  const dayCount = norm.days.length;
  if (traineeCount === 0) {
    return { traineeCount: 0, dayCount, avgPct: 0 };
  }
  const sumPct = norm.records.reduce((acc, rec) => acc + calcRecordAttendance(rec, norm.days).pct, 0);
  return {
    traineeCount,
    dayCount,
    avgPct: Math.round((sumPct / traineeCount) * 10) / 10,
  };
}

function normalizeDateToken(raw) {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const mon = dmy[2].padStart(2, '0');
    let yr = dmy[3];
    if (yr.length === 2) yr = `20${yr}`;
    else if (yr.length === 3 && yr.startsWith('20')) yr = `202${yr.slice(2)}`;
    else if (yr.length === 3) yr = `2${yr}`;
    return `${yr}-${mon}-${day}`;
  }
  if (/^\d{5}$/.test(s)) {
    const serial = parseInt(s, 10);
    const utc = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    if (!isNaN(utc.getTime())) return utc.toISOString().slice(0, 10);
  }
  return null;
}

function normalizeStatusCode(raw) {
  const v = String(raw || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!v || v === '-' || v === '—') return '';
  if (v === 'P' || v === 'PRESENT' || v === '1') return 'P';
  if (v === 'HD' || v === 'HALF' || v === 'HALF DAY' || v === 'HALF-DAY' || v === '0.5') return 'HD';
  if (v === 'A' || v === 'ABSENT' || v === '0') return 'A';
  if (v === 'WO' || v === 'W O' || v === 'W/O' || v === 'WEEK OFF' || v === 'WEEKOFF' || v === 'OFF') return 'WO';
  return '';
}

/**
 * Parses an uploaded .xlsx or .csv training attendance sheet into per-day batch groups.
 * Supports historical files WITHOUT batch numbers, grouping by:
 *   - 'single': all rows combined into one batch
 *   - 'topic': grouped by Batch Name / Topic column
 *   - 'month': auto-split by YYYY-MM of each training date
 */
export function parseHistoricalAttendanceFile(arrayBuffer, rmDirectory = [], groupBy = 'topic', defaultBatchTitle = '') {
  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, raw: true, defval: '' });
  if (!Array.isArray(aoa) || aoa.length < 2) {
    throw new Error('The uploaded file has no data rows.');
  }
  const rawHeaders = aoa[0] || [];
  const rows = aoa.slice(1).map((vals) => {
    const obj = {};
    rawHeaders.forEach((h, idx) => {
      const key = String(h ?? '').trim() || `__EMPTY_${idx}`;
      obj[key] = vals[idx] ?? '';
    });
    return obj;
  });

  const rmByName = new Map();
  const rmByEmpId = new Map();
  const captainMetaMap = new Map();
  (rmDirectory || []).forEach((r) => {
    if (r.rm_name) rmByName.set(r.rm_name.toLowerCase().trim(), r);
    if (r.employee_id) rmByEmpId.set(String(r.employee_id).toLowerCase().trim(), r);
    const cap = String(r.captain_name || '').trim();
    const team = String(r.team_name || '').trim();
    const mgr = String(r.manager_name || '').trim();
    if (cap && team && r.status !== 'inactive' && !captainMetaMap.has(cap.toLowerCase())) {
      captainMetaMap.set(cap.toLowerCase(), { captain: cap, team, manager: mgr });
    }
  });

  const headers = Object.keys(rows[0] || {});
  const dateHeaders = [];
  headers.forEach((h) => {
    const parsed = normalizeDateToken(h);
    if (parsed) dateHeaders.push({ header: h, date: parsed });
  });

  const groupsMap = new Map();
  const unmatchedSet = new Set();

  const ensureGroup = (groupKey, defaultName) => {
    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        groupKey,
        batchName: defaultName || 'Historical Training Batch',
        daysSet: new Set(),
        recordsMap: new Map(),
        trainersSet: new Set(),
        dayTrainers: {},
      });
    }
    return groupsMap.get(groupKey);
  };

  for (const row of rows) {
    const normRow = {};
    Object.entries(row).forEach(([k, v]) => {
      normRow[String(k).toLowerCase().trim()] = v;
    });

    const rawEmpId = String(normRow['employee id'] || normRow['employee_id'] || normRow['emp id'] || '').trim();
    const rawName = String(normRow['employee name'] || normRow['rm name'] || normRow['rm_name'] || normRow['name'] || normRow['trainee'] || '').trim();
    const dirMatch = (rawEmpId && rmByEmpId.get(rawEmpId.toLowerCase())) || (rawName && rmByName.get(rawName.toLowerCase()));
    const rmName = dirMatch?.rm_name || toTitleCaseName(rawName);
    if (!rmName) continue;
    if (!dirMatch) unmatchedSet.add(rmName);

    const rowTopic = String(
      normRow['batch name'] || normRow['batch_name'] || normRow['topic'] || normRow['training type'] || ''
    ).trim();
    const rowTrainer = String(normRow['trainer'] || normRow['trainer name'] || normRow['conducted by'] || '').trim();

    const addCellToGroup = (groupKey, batchTitle, dateStr, code) => {
      const grp = ensureGroup(groupKey, batchTitle);
      if (rowTrainer) {
        grp.trainersSet.add(rowTrainer);
        if (dateStr && !grp.dayTrainers[dateStr]) grp.dayTrainers[dateStr] = rowTrainer;
      }
      if (dateStr) grp.daysSet.add(dateStr);

      const rmKey = rmName.toLowerCase();
      if (!grp.recordsMap.has(rmKey)) {
        const rawCapRaw = String(normRow['team captain'] || normRow['captain'] || normRow['captain_name'] || normRow['reporting'] || '').trim();
        const rawCap = /^[-—]+$/.test(rawCapRaw) ? '' : rawCapRaw;
        const capMeta = rawCap ? captainMetaMap.get(rawCap.toLowerCase()) : null;
        const rawTeam = String(normRow['team'] || normRow['team_name'] || normRow['franchisee'] || normRow['franchise'] || '').trim();
        const rawMgrRaw = String(normRow['manager'] || normRow['manager_name'] || '').trim();
        const normMgr = (() => {
          const t = toTitleCaseName(rawMgrRaw);
          if (t.toLowerCase() === 'arjit nath') return 'Arijit Nath';
          return t;
        })();
        const rawPool = String(normRow['pool'] || '').trim();
        const isPhysical = rawPool.toLowerCase().includes('physical') || (!rawCap && !capMeta && Boolean(normMgr) && !dirMatch);
        const resolvedMgr = dirMatch?.manager_name || capMeta?.manager || normMgr;
        const resolvedCap = dirMatch?.captain_name || capMeta?.captain || (isPhysical ? '— (Physical)' : rawCap);
        const resolvedTeam = dirMatch?.team_name || capMeta?.team || (isPhysical ? (resolvedMgr ? `${resolvedMgr} - Physical Team` : 'Physical Team') : rawTeam);
        const rawEmail = String(normRow['email id'] || normRow['email'] || '').trim().toLowerCase();
        const rawMobile = String(normRow['mobile number'] || normRow['ph no.'] || normRow['ph no'] || normRow['mobile'] || normRow['mobile_number'] || normRow['phone'] || '').replace(/\D/g, '').slice(-10);
        const rawDoj = normalizeDateToken(normRow['doj'] || normRow['joining date'] || normRow['joining_date'] || '') || '';

        grp.recordsMap.set(rmKey, {
          rmName,
          employeeId: dirMatch?.employee_id || rawEmpId,
          team: normalizeTeamName(resolvedTeam),
          captain: resolvedCap,
          manager: resolvedMgr,
          pool: isPhysical ? 'Physical Joy' : (rawPool || 'Digital Joy'),
          isPhysical,
          email: dirMatch?.email || rawEmail,
          mobile: dirMatch?.mobile_number || rawMobile,
          joiningDate: dirMatch?.joining_date || rawDoj,
          attendanceByDate: {},
        });
      }
      const effectiveCode = code || (dateStr && isSundayDate(dateStr) ? 'WO' : '');
      if (dateStr && effectiveCode) {
        grp.recordsMap.get(rmKey).attendanceByDate[dateStr] = effectiveCode;
      }
    };

    const fallbackTitle = defaultBatchTitle || 'Historical Training Batch';

    if (dateHeaders.length > 0) {
      dateHeaders.forEach(({ header, date }) => {
        const code = normalizeStatusCode(row[header]);
        const key = groupBy === 'single'
          ? 'ALL'
          : groupBy === 'month'
            ? date.slice(0, 7)
            : (rowTopic || fallbackTitle);
        const title = groupBy === 'month'
          ? (rowTopic || `${fallbackTitle} (${date.slice(0, 7)})`)
          : (rowTopic || fallbackTitle);
        addCellToGroup(key, title, date, code);
      });
    } else {
      const rowDate = normalizeDateToken(normRow['date'] || normRow['training date'] || normRow['day']);
      const rowStatus = normalizeStatusCode(normRow['status'] || normRow['attendance'] || normRow['att']);
      const effectiveDate = rowDate || new Date().toISOString().slice(0, 10);
      const key = groupBy === 'single'
        ? 'ALL'
        : groupBy === 'month'
          ? effectiveDate.slice(0, 7)
          : (rowTopic || fallbackTitle);
      const title = groupBy === 'month'
        ? (rowTopic || `${fallbackTitle} (${effectiveDate.slice(0, 7)})`)
        : (rowTopic || fallbackTitle);
      addCellToGroup(key, title, effectiveDate, rowStatus);
    }
  }

  const batches = [...groupsMap.values()].map((grp) => {
    const days = [...grp.daysSet].sort();
    if (days.length === 0) days.push(new Date().toISOString().slice(0, 10));
    const trainers = [...grp.trainersSet];
    return {
      batchName: grp.batchName,
      startDate: days[0],
      endDate: days[days.length - 1],
      days,
      records: [...grp.recordsMap.values()],
      trainers,
      dayTrainers: grp.dayTrainers,
      isHistorical: true,
    };
  });

  const first = batches[0] || {
    batchName: 'Historical Training Batch',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    days: [new Date().toISOString().slice(0, 10)],
    records: [],
    trainers: [],
    dayTrainers: {},
  };

  return {
    ...first,
    batches,
    unmatchedNames: [...unmatchedSet],
  };
}

/**
 * Merges imported days and trainee attendance into an existing batch without overwriting prior days.
 */
export function mergeRecordsIntoBatch(existingBatch, importedBatch, fallbackTrainer = '') {
  const base = normalizeBatch(existingBatch);
  const mergedDays = [...new Set([...base.days, ...(importedBatch.days || [])])].sort();
  const byRm = new Map(base.records.map((r) => [r.rmName.toLowerCase(), { ...r, attendanceByDate: { ...r.attendanceByDate } }]));

  for (const impRec of importedBatch.records || []) {
    const k = impRec.rmName.toLowerCase();
    if (!byRm.has(k)) {
      byRm.set(k, { ...impRec, attendanceByDate: { ...impRec.attendanceByDate } });
    } else {
      const cur = byRm.get(k);
      cur.attendanceByDate = { ...cur.attendanceByDate, ...(impRec.attendanceByDate || {}) };
    }
  }

  const mergedTrainers = [...new Set([
    ...base.trainers,
    ...(importedBatch.trainers || []),
    ...(fallbackTrainer ? [fallbackTrainer] : []),
  ])];

  const mergedDayTrainers = { ...base.dayTrainers, ...(importedBatch.dayTrainers || {}) };
  if (fallbackTrainer) {
    (importedBatch.days || []).forEach((d) => {
      if (!mergedDayTrainers[d]) mergedDayTrainers[d] = fallbackTrainer;
    });
  }

  return {
    ...base,
    days: mergedDays,
    endDate: mergedDays[mergedDays.length - 1] || base.endDate,
    records: [...byRm.values()],
    trainers: mergedTrainers,
    dayTrainers: mergedDayTrainers,
  };
}
