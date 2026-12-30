import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import * as XLSX from 'xlsx';
import { countWorkingDays, aggregateTelephonyRows } from '../src/utils/telephonyHelpers.js';
import {
  toTrimProper,
  parseDmyDate,
  formatExcelTime,
  classifyAttendanceStatus,
  parseDailyAttendanceCsv,
  parseDailyAttendanceRows
} from '../src/utils/attendanceHelpers.js';
import { parseHistoricalAttendanceFile } from '../src/utils/trainingHelpers.js';
import { createSeedUsers, applyDigitalJoyGovernanceSync } from '../api/_store.js';

// Register lightweight JSON import-attribute shim so Vite-style JSON imports in src/utils/auth.js load in Node ESM
const jsonImportHook = `export async function load(url, ctx, next) {
  if (url.endsWith('.json') && !ctx.importAttributes?.type) {
    return next(url, { ...ctx, importAttributes: { ...ctx.importAttributes, type: 'json' } });
  }
  return next(url, ctx);
}`;
register('data:text/javascript;base64,' + Buffer.from(jsonImportHook).toString('base64'), import.meta.url);

const {
  ROLES,
  SEED_USERS,
  getRoleStandardModules,
  getPermittedModules
} = await import('../src/utils/auth.js');

test('countWorkingDays excludes Sundays between 2026-12-01 and 2026-12-17', () => {
  assert.equal(countWorkingDays('2026-12-01', '2026-12-17'), 15);
  assert.equal(countWorkingDays('2026-12-18', '2026-12-18'), 1);
});

test('aggregateTelephonyRows hides single-day >16h open session unless incx=true', () => {
  const rows = [
    { d: '2026-12-15', r: 'Agent A', n: 50, k: 20, nc: 30, h: 1200, l: 70000, i: 10000, b: 1000, bp: 800, bnp: 200, x: 1 }
  ];
  const hidden = aggregateTelephonyRows(rows, false);
  assert.equal(hidden.n, 50);
  assert.equal(hidden.rd, 1);
  assert.equal(hidden.vd, 0);
  assert.equal(hidden.l, 0);

  const shown = aggregateTelephonyRows(rows, true);
  assert.equal(shown.vd, 1);
  assert.equal(shown.l, 70000);
});

test('aggregateTelephonyRows keeps multi-day cumulative rows visible and divides by working days', () => {
  const rows = [
    {
      d: '2026-12-17',
      r: 'Chandrima Bhattyacharya',
      n: 182,
      k: 49,
      nc: 133,
      h: 5194,
      l: 259268, // 72:01:08
      i: 120000,
      b: 18000,
      bp: 15000,
      bnp: 3000,
      x: 0,
      isCumulative: true,
      days: 15
    }
  ];
  const agg = aggregateTelephonyRows(rows, false);
  assert.equal(agg.rd, 15);
  assert.equal(agg.vd, 15);
  assert.equal(agg.n, 182);
  assert.equal(agg.l, 259268);
  assert.ok(Math.abs(agg.n / agg.rd - 12.1333) < 0.01);
});

test('aggregateTelephonyRows excludes non-calling (OOO/Absent) 0-call rows from denominator', () => {
  const rows = [
    { d: '2026-12-08', r: 'Agent A', n: 40, k: 15, nc: 25, h: 900, l: 25000, i: 5000, b: 1000, bp: 800, bnp: 200, x: 0 },
    { d: '2026-12-09', r: 'Agent A', n: 0, k: 0, nc: 0, h: 0, l: 0, i: 0, b: 0, bp: 0, bnp: 0, x: 0, excludeNonCalling: true }
  ];
  const agg = aggregateTelephonyRows(rows, false);
  assert.equal(agg.rd, 1);
  assert.equal(agg.vd, 1);
  assert.equal(agg.n, 40);
});

test('toTrimProper and parseDmyDate handle messy names and DD-MM-YYYY dates', () => {
  assert.equal(toTrimProper('  SNEHA   BISWAS  MUKHERJEE '), 'Sneha Biswas Mukherjee');
  assert.equal(toTrimProper('Arunraj singh Rahel'), 'Arunraj Singh Rahel');
  assert.equal(parseDmyDate('09-12-2026'), '2026-12-09');
  assert.equal(parseDmyDate('21-11-2026'), '2026-11-21');
});

test('classifyAttendanceStatus distinguishes OOO, Regularized, Present, and Absent', () => {
  const ooo = classifyAttendanceStatus('Out Of Office Work - Approved', 480);
  assert.equal(ooo.code, 'OOO');
  assert.equal(ooo.isPresent, true);
  assert.equal(ooo.isCallingDay, false);

  const oooApplied = classifyAttendanceStatus('Out Of Office Work - Applied', 0);
  assert.equal(oooApplied.code, 'P');
  assert.equal(oooApplied.isPresent, true);
  assert.equal(oooApplied.isCallingDay, true);

  const reg = classifyAttendanceStatus('Late Coming Regularization - Approved', 510);
  assert.equal(reg.code, 'P');
  assert.equal(reg.isPresent, true);
  assert.equal(reg.isCallingDay, true);
  assert.equal(reg.isRegularized, true);

  const abs = classifyAttendanceStatus('Absent', 0);
  assert.equal(abs.code, 'A');
  assert.equal(abs.isPresent, false);
  assert.equal(abs.isCallingDay, false);
});

test('parseDailyAttendanceCsv skips Soul, restricts Vibrant to Silpa/Chandrima/Debaroti, and backfills emp_id', () => {
  const csv = [
    'Name,"Employee Code",Franchise,Attendancedate,"Day Of Week","Actual Intime",Intime,"Actual Outtime",Outtime,Duration,Status',
    '"Pallabi Banerjee",H1HR202407304,"Soul (Golpark)",09-12-2026,Wednesday,10:00,10:00,18:50,18:50,530,Present',
    '"Kausik Pillai",CENP47,"Vibrant Infocomm Private Limited",08-12-2026,Tuesday,12:42,12:42,18:46,18:46,364,"Late Coming Regularization - Applied"',
    '"Debaroti Dutta",H1HR202406976,"Vibrant Infocomm Private Limited",08-12-2026,Tuesday,09:40,09:40,18:50,18:50,550,Present',
    '"Arunraj singh Rahel",CENP13,"Soar Zone",09-12-2026,Wednesday,10:10,10:10,18:50,18:50,520,"Out Of Office Work - Approved"'
  ].join('\n');

  const dir = [
    { id: '1', rm_name: 'Debaroti Dutta', emp_id: '', team_name: 'Vibrant' },
    { id: '2', rm_name: 'Arunraj Singh Rehal', emp_id: 'CENP13', team_name: 'SoarZone-I' },
    { id: '3', rm_name: 'Kausik Pillai', emp_id: 'CENP47', team_name: 'Vibrant' }
  ];

  const parsed = parseDailyAttendanceCsv(csv, dir);
  assert.equal(parsed.skippedSoul, 1);
  assert.equal(parsed.skippedVibrantExtra, 1);
  assert.equal(parsed.records.length, 2);
  assert.equal(parsed.backfillEmpIds.length, 1);
  assert.equal(parsed.backfillEmpIds[0].emp_id, 'H1HR202406976');
  assert.equal(parsed.records[1].isCallingDay, false);
  assert.equal(parsed.records[1].isPresent, true);
});

test('Real Dailyattendancereport CSV parses cleanly if present on disk', (t) => {
  const path = 'C:\\Users\\User\\Downloads\\Dailyattendancereport_1796888992.csv';
  if (!fs.existsSync(path)) {
    t.skip('Sample download file not present');
    return;
  }
  const csv = fs.readFileSync(path, 'utf8');
  const dir = [
    { id: 'v1', rm_name: 'Silpa Palchina', emp_id: '', team_name: 'Vibrant' },
    { id: 'v2', rm_name: 'Chandrima Bhattyacharya', emp_id: '', team_name: 'Vibrant' },
    { id: 'v3', rm_name: 'Debaroti Dutta', emp_id: '', team_name: 'Vibrant' }
  ];
  const parsed = parseDailyAttendanceCsv(csv, dir);
  assert.ok(parsed.skippedSoul > 0);
  assert.ok(parsed.skippedVibrantExtra > 0);
  assert.ok(parsed.records.every((r) => !r.franchise.toLowerCase().includes('soul')));
  assert.ok(parsed.records.every((r) => ['Silpa Palchina', 'Chandrima Bhattyacharya', 'Debaroti Dutta'].includes(r.rmName)));
});

test('Excel serial dates/times and Daily Attendance Report_17122026.xlsx parse cleanly', (t) => {
  assert.equal(parseDmyDate(46347), '2026-11-21');
  assert.equal(formatExcelTime(0.4409722222222222), '10:35');
  assert.equal(formatExcelTime(0), '00:00');

  const xlsxPath = 'C:\\Users\\User\\Downloads\\Daily Attendance Report_17122026.xlsx';
  if (!fs.existsSync(xlsxPath)) {
    t.skip('Sample xlsx file not present');
    return;
  }
  const xlsxMod = XLSX.read ? XLSX : XLSX.default;
  const wb = xlsxMod.read(fs.readFileSync(xlsxPath), { type: 'buffer' });
  const rows = xlsxMod.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  const dir = [
    { id: 'v1', rm_name: 'Silpa Palchina', emp_id: '', team_name: 'Vibrant' },
    { id: 'v2', rm_name: 'Chandrima Bhattyacharya', emp_id: '', team_name: 'Vibrant' },
    { id: 'v3', rm_name: 'Debaroti Dutta', emp_id: '', team_name: 'Vibrant' },
    { id: 'c1', rm_name: 'Abhishek Chatterjee', emp_id: 'H1HR202200333', team_name: 'Catlyst-I' }
  ];
  const parsed = parseDailyAttendanceRows(rows, dir);
  assert.ok(parsed.skippedSoul > 0);
  assert.ok(parsed.skippedVibrantExtra > 0);
  assert.ok(parsed.records.some((r) => r.date === '2026-12-17'));
  assert.ok(parsed.records.every((r) => !r.franchise.toLowerCase().includes('soul')));
});

test('parseHistoricalAttendanceFile detects Physical Joy pool with missing Team Captain', (t) => {
  const xlsxPath = 'C:\\Users\\User\\Downloads\\Batch Attendance Nov 2026_Batch 2.xlsx';
  if (!fs.existsSync(xlsxPath)) {
    t.skip('Batch 2 xlsx file not present');
    return;
  }
  const buf = fs.readFileSync(xlsxPath);
  const res = parseHistoricalAttendanceFile(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), [], 'topic', 'NHTB Batch 2');
  const allRecs = (res.batches || []).flatMap((b) => b.records || []);
  const prasad = allRecs.find((r) => r.rmName === 'Prasad Pawar');
  assert.ok(prasad);
  assert.equal(prasad.isPhysical, true);
  assert.equal(prasad.pool, 'Physical Joy');
  assert.equal(prasad.manager, 'Niladri Bhadra');
  assert.equal(prasad.team, 'Niladri Bhadra - Physical Team');
  assert.equal(prasad.captain, '— (Physical)');
});

const ALL_PUBLIC_MODULES = {
  consolidated: true,
  divisions: true,
  l2: true,
  productivity: true,
  qa: true,
  qc_insights: true,
  training: true
};

const L2_ONLY_PUBLIC_MODULES = {
  consolidated: false,
  divisions: false,
  l2: true,
  productivity: false,
  qa: false,
  qc_insights: false,
  training: false
};

test('auth.js SEED_USERS and getRoleStandardModules align Suvra Sen, Arindam Mitra, and non-target roles', () => {
  const suvraMatches = SEED_USERS.filter((u) => (u.name || '').toLowerCase() === 'suvra sen');
  assert.equal(suvraMatches.length, 1);
  const suvra = suvraMatches[0];
  assert.equal(suvra.email, 'suvra.centuryply@gmail.com');
  assert.equal(suvra.role, ROLES.CAPTAIN);
  assert.equal(suvra.mustChangePassword, false);
  assert.equal(suvra.passwordChanged, true);
  assert.deepEqual(suvra.permittedModules, ['consolidated', 'divisions', 'l2', 'productivity']);

  const arindam = SEED_USERS.find((u) => u.email === 'arindam.centuryply@gmail.com');
  assert.ok(arindam);
  assert.equal(arindam.role, ROLES.AUDITOR);
  assert.deepEqual(arindam.permittedModules, ['qa', 'productivity', 'consolidated']);

  assert.deepEqual(
    getRoleStandardModules({ email: 'suvra.centuryply@gmail.com', role: ROLES.CAPTAIN, teamName: 'Unity-I' }),
    ['l2', 'productivity', 'consolidated', 'divisions']
  );
  assert.deepEqual(
    getRoleStandardModules({ email: 'arindam.centuryply@gmail.com', role: ROLES.AUDITOR }),
    ['qa', 'productivity', 'consolidated']
  );

  const kushal = SEED_USERS.find((u) => u.email === 'kushal.centuryply@gmail.com');
  const pradip = SEED_USERS.find((u) => u.email === 'pradip.centuryply@gmail.com');
  const sayan = SEED_USERS.find((u) => u.email === 'sayanbanik.centuryply@gmail.com');
  const standardRm = SEED_USERS.find((u) => u.role === ROLES.RM);
  assert.ok(kushal && pradip && sayan && standardRm);

  const roleExpectations = [
    { user: suvra, expectedAll: ['consolidated', 'divisions', 'l2', 'productivity'], expectedL2Only: ['l2'] },
    { user: arindam, expectedAll: ['qa', 'productivity', 'consolidated'], expectedL2Only: [] },
    {
      user: kushal,
      expectedStandard: ['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training', 'users'],
      expectedAll: ['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training'],
      expectedL2Only: ['l2']
    },
    { user: pradip, expectedStandard: ['training'], expectedAll: ['training'], expectedL2Only: [] },
    { user: sayan, expectedStandard: ['qa'], expectedAll: ['qa'], expectedL2Only: [] },
    { user: standardRm, expectedStandard: ['l2', 'productivity', 'qa'], expectedAll: ['l2', 'productivity', 'qa'], expectedL2Only: ['l2'] }
  ];

  for (const { user, expectedStandard, expectedAll, expectedL2Only } of roleExpectations) {
    if (expectedStandard) {
      assert.deepEqual(getRoleStandardModules(user), expectedStandard, `standard modules for ${user.email}`);
    }
    assert.deepEqual(getPermittedModules(user, ALL_PUBLIC_MODULES), expectedAll, `full public gates for ${user.email}`);
    assert.deepEqual(getPermittedModules(user, L2_ONLY_PUBLIC_MODULES), expectedL2Only, `L2-only gate for ${user.email}`);
  }
});

test('api/_store.js createSeedUsers() seeds Suvra Sen without password-reset trap and aligns Arindam Mitra', () => {
  const seeded = createSeedUsers();

  const suvraMatches = seeded.filter(
    (u) => (u.name || '').toLowerCase() === 'suvra sen' || (u.email || '').toLowerCase().includes('suvra')
  );
  assert.equal(suvraMatches.length, 1);
  const suvra = suvraMatches[0];
  assert.equal(suvra.email, 'suvra.centuryply@gmail.com');
  assert.equal(suvra.role, 'captain');
  assert.equal(suvra.mustChangePassword, false);
  assert.equal(suvra.passwordChanged, true);
  assert.equal(suvra.temporaryPassword, undefined);
  assert.ok(suvra.passwordSalt && suvra.passwordHash);
  assert.deepEqual(suvra.permittedModules, ['consolidated', 'divisions', 'l2', 'productivity']);

  const arindam = seeded.find((u) => u.email === 'arindam.centuryply@gmail.com');
  assert.ok(arindam);
  assert.equal(arindam.role, 'auditor');
  assert.deepEqual(arindam.permittedModules, ['qa', 'productivity', 'consolidated']);
});

test('api/_store.js applyDigitalJoyGovernanceSync() upgrades v2 fixture to v6, reconciles gates/users, and preserves runtime directory/hierarchy', () => {
  const v2Fixture = {
    governanceSyncVersion: '2026-12-30-complete-user-roster-v2',
    publicModulesConfig: {
      consolidated: false,
      divisions: false,
      l2: true,
      productivity: false,
      qa: false,
      qc_insights: false
    },
    hierarchy: {
      'Arijit Nath': { teams: ['Unity-I', 'Unity-II', 'Custom-Pod-X'] }
    },
    rmDirectory: [
      { id: 240, rm_name: 'Suvra Sen', email: 'suvra.sen@centuryply.com', team_name: 'Unity-I' },
      { id: 999, rm_name: 'Runtime Custom RM', email: 'runtime.rm@centuryply.com', team_name: 'Custom-Pod-X', customFlag: 'keep-me' }
    ],
    users: [
      {
        name: 'Arindam Mitra',
        email: 'arindam.centuryply@gmail.com',
        role: 'auditor',
        qaScope: 'all',
        managerKey: 'all',
        permittedModules: ['productivity', 'qa', 'training'],
        mustChangePassword: false,
        passwordChanged: true
      },
      {
        name: 'Suvra Sen',
        email: 'suvra.sen@centuryply@gmail.com',
        role: 'rm',
        permittedModules: ['l2'],
        mustChangePassword: true,
        passwordChanged: false
      },
      {
        name: 'Suvra Sen',
        email: 'suvra.sen@centuryply.com',
        role: 'rm',
        permittedModules: ['l2', 'productivity', 'qa'],
        mustChangePassword: true,
        passwordChanged: false
      },
      {
        name: 'Suvra Sen',
        email: 'suvra.centuryply@gmail.com',
        role: 'captain',
        permittedModules: ['l2'],
        mustChangePassword: false,
        passwordChanged: true,
        passwordSalt: 'b53db62c9c2ff3d924ab1f44022f9a96',
        passwordHash: 'custom-runtime-hash'
      }
    ]
  };

  const migrated = applyDigitalJoyGovernanceSync(v2Fixture);

  assert.equal(migrated.governanceSyncVersion, '2026-12-30-complete-user-roster-v6');
  assert.deepEqual(migrated.publicModulesConfig, ALL_PUBLIC_MODULES);

  const suvraMatches = migrated.users.filter(
    (u) => (u.name || '').toLowerCase() === 'suvra sen' || (u.email || '').toLowerCase().includes('suvra')
  );
  assert.equal(suvraMatches.length, 1);
  assert.equal(suvraMatches[0].email, 'suvra.centuryply@gmail.com');
  assert.equal(suvraMatches[0].emailLower, 'suvra.centuryply@gmail.com');
  assert.equal(suvraMatches[0].role, 'captain');
  assert.equal(suvraMatches[0].teamName, 'Unity-I');
  assert.equal(suvraMatches[0].captainKey, 'Suvra Sen');
  assert.equal(suvraMatches[0].managerKey, 'Arijit Nath');
  assert.deepEqual(suvraMatches[0].permittedModules, ['consolidated', 'divisions', 'l2', 'productivity']);
  assert.equal(suvraMatches[0].passwordHash, 'custom-runtime-hash');

  const arindamMatches = migrated.users.filter((u) => u.email === 'arindam.centuryply@gmail.com');
  assert.equal(arindamMatches.length, 1);
  assert.deepEqual(arindamMatches[0].permittedModules, ['qa', 'productivity', 'consolidated']);

  assert.deepEqual(migrated.hierarchy, v2Fixture.hierarchy);
  assert.equal(migrated.rmDirectory.length, 2);
  assert.equal(migrated.rmDirectory.find((r) => r.id === 240)?.email, 'suvra.centuryply@gmail.com');
  assert.deepEqual(migrated.rmDirectory.find((r) => r.id === 999), v2Fixture.rmDirectory[1]);
});

test('governance_seed.json aligns v6 version, all 7 publicModulesConfig flags, Suvra Sen, and Arindam Mitra', () => {
  const seed = JSON.parse(fs.readFileSync(new URL('../governance_seed.json', import.meta.url), 'utf8'));

  assert.equal(seed.governanceSyncVersion, '2026-12-30-complete-user-roster-v6');
  assert.deepEqual(seed.publicModulesConfig, ALL_PUBLIC_MODULES);

  const suvraMatches = seed.users.filter(
    (u) => (u.name || '').toLowerCase() === 'suvra sen' || (u.email || '').toLowerCase().includes('suvra')
  );
  assert.equal(suvraMatches.length, 1);
  const suvra = suvraMatches[0];
  assert.equal(suvra.email, 'suvra.centuryply@gmail.com');
  assert.equal(suvra.role, 'captain');
  assert.equal(suvra.mustChangePassword, false);
  assert.equal(suvra.passwordChanged, true);
  assert.deepEqual(suvra.permittedModules, ['consolidated', 'divisions', 'l2', 'productivity']);
  assert.equal(suvra.permittedModules.includes('qa'), false);

  const arindam = seed.users.find((u) => u.email === 'arindam.centuryply@gmail.com');
  assert.ok(arindam);
  assert.equal(arindam.role, 'auditor');
  assert.deepEqual(arindam.permittedModules, ['qa', 'productivity', 'consolidated']);
});
