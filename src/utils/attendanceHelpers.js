// Pure parser & classifier for Biometric / HRMS Daily Attendance Report CSVs.

export function toTrimProper(str) {
  return String(str || '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function normalizeNameKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const KNOWN_NAME_ALIASES = {
  jutimaimojumder: 'jutirmoymazumder',
  arunrajsinghrahel: 'arunrajsinghrehal',
  swasitkakolla: 'swastikakolla'
};

export function canonicalNameKey(str) {
  const k = normalizeNameKey(str);
  return KNOWN_NAME_ALIASES[k] || k;
}

export function parseDmyDate(raw) {
  const s = String(raw || '').trim();
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  const ymd = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) {
    const [, yyyy, mm, dd] = ymd;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  return '';
}

export function parseCsvRecords(csvText) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (ch === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(cell);
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] ?? '').trim();
    });
    return obj;
  });
}

export function classifyAttendanceStatus(rawStatus, durationMins = 0) {
  const s = String(rawStatus || '').trim().toLowerCase();

  if (s.includes('out of office')) {
    return {
      code: 'OOO',
      label: 'Out Of Office (Present)',
      isPresent: true,
      isCallingDay: false,
      isRegularized: false,
      regPending: false
    };
  }
  if (s.includes('weeklyoff') || s.includes('weekly off')) {
    return {
      code: 'WO',
      label: 'Weekly Off',
      isPresent: false,
      isCallingDay: false,
      isRegularized: false,
      regPending: false
    };
  }
  if (s.includes('leave - approved') || s.includes('leave approved')) {
    return {
      code: 'L',
      label: 'Leave - Approved',
      isPresent: false,
      isCallingDay: false,
      isRegularized: false,
      regPending: false
    };
  }
  if (s.includes('leave - rejected') || s.includes('leave rejected')) {
    return {
      code: 'A',
      label: 'Leave - Rejected',
      isPresent: false,
      isCallingDay: false,
      isRegularized: false,
      regPending: false
    };
  }
  if (s.includes('regularization - approved')) {
    return {
      code: 'P',
      label: 'Present (Regularized)',
      isPresent: true,
      isCallingDay: true,
      isRegularized: true,
      regPending: false
    };
  }
  if (s.includes('regularization - applied')) {
    return {
      code: 'P',
      label: 'Present (Reg. Pending)',
      isPresent: true,
      isCallingDay: true,
      isRegularized: false,
      regPending: true
    };
  }
  if (s.includes('absent') && !s.includes('present')) {
    return {
      code: 'A',
      label: 'Absent',
      isPresent: false,
      isCallingDay: false,
      isRegularized: false,
      regPending: false
    };
  }
  if (s.includes('present') || Number(durationMins) > 0) {
    return {
      code: 'P',
      label: 'Present',
      isPresent: true,
      isCallingDay: true,
      isRegularized: false,
      regPending: false
    };
  }
  return {
    code: 'A',
    label: rawStatus || 'Absent',
    isPresent: false,
    isCallingDay: false,
    isRegularized: false,
    regPending: false
  };
}

const ALLOWED_VIBRANT_FIRST_NAMES = ['silpa', 'chandrima', 'debaroti'];

export function parseDailyAttendanceCsv(csvText, rmDirectory = []) {
  const rawRows = parseCsvRecords(csvText);

  const byEmpId = new Map();
  const byName = new Map();
  for (const rm of rmDirectory) {
    if (rm.emp_id) byEmpId.set(String(rm.emp_id).trim().toUpperCase(), rm);
    if (rm.rm_name) byName.set(canonicalNameKey(rm.rm_name), rm);
  }

  const records = [];
  const backfillEmpIds = new Map(); // dirId/rm_name -> empCode
  let skippedSoul = 0;
  let skippedVibrantExtra = 0;
  let skippedUnmatched = 0;

  for (const row of rawRows) {
    const franchise = String(row['Franchise'] || '').trim();
    const fLower = franchise.toLowerCase();

    // Rule 3a: Skip Soul (Golpark)
    if (fLower.includes('soul')) {
      skippedSoul++;
      continue;
    }

    const properName = toTrimProper(row['Name']);
    const empCode = String(row['Employee Code'] || '').trim().toUpperCase();
    const date = parseDmyDate(row['Attendancedate']);
    if (!properName || !date) continue;

    // Rule 3b: For Vibrant Infocomm Private Limited, ONLY Silpa, Chandrima, and Debaroti are included
    if (fLower.includes('vibrant')) {
      const firstWord = properName.split(' ')[0].toLowerCase();
      if (!ALLOWED_VIBRANT_FIRST_NAMES.includes(firstWord)) {
        skippedVibrantExtra++;
        continue;
      }
    }

    // Rule 2: Match by Employee Code first, then canonical Name
    const dirMatch =
      (empCode && byEmpId.get(empCode)) ||
      byName.get(canonicalNameKey(properName)) ||
      null;

    // Only import employees belonging to active/known pods (skip unrelated non-directory rows)
    if (!dirMatch) {
      skippedUnmatched++;
      continue;
    }

    if (empCode && !dirMatch.emp_id) {
      backfillEmpIds.set(dirMatch.id || dirMatch.rm_name, {
        rm_name: dirMatch.rm_name,
        emp_id: empCode
      });
    }

    const rawDur = String(row['Duration'] || '0').trim();
    const durationMins = rawDur.includes(':') ? 0 : (Number(rawDur) || 0);
    const statusInfo = classifyAttendanceStatus(row['Status'], durationMins);

    records.push({
      id: `${empCode || canonicalNameKey(dirMatch.rm_name)}__${date}`,
      empCode: empCode || dirMatch.emp_id || '',
      rmName: dirMatch.rm_name || properName,
      csvName: properName,
      franchise,
      teamName: dirMatch.team_name || franchise,
      captainName: dirMatch.captain_name || '',
      managerName: dirMatch.manager_name || '',
      date,
      dayOfWeek: String(row['Day Of Week'] || '').trim(),
      actualIntime: String(row['Actual Intime'] || '').trim(),
      intime: String(row['Intime'] || '').trim(),
      actualOuttime: String(row['Actual Outtime'] || '').trim(),
      outtime: String(row['Outtime'] || '').trim(),
      durationMins,
      rawStatus: String(row['Status'] || '').trim(),
      ...statusInfo
    });
  }

  return {
    records,
    backfillEmpIds: Array.from(backfillEmpIds.values()),
    skippedSoul,
    skippedVibrantExtra,
    skippedUnmatched,
    totalParsedRows: rawRows.length
  };
}
