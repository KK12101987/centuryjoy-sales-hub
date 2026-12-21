import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useData } from '../../context/DataContext';
import { getAllowedUploadTabs, canViewUploadLog, isDeveloperUser } from '../../utils/auth';
import { verifyWatermarkIntegrity } from '../../utils/integrity';
import { exportToCsv } from '../../utils/exportCsv';
import { aggregateTelephonyRows } from '../../utils/telephonyHelpers';
import { canonicalNameKey } from '../../utils/attendanceHelpers';
import { 
  Search, 
  ChevronRight, 
  ChevronDown, 
  Download, 
  Upload, 
  Calendar as CalendarIcon,
  User,
  Clock,
  Trash2,
  ShieldAlert,
  Check,
  X,
  FileSpreadsheet
} from 'lucide-react';

const nf = new Intl.NumberFormat('en-IN');
const f1 = (v) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
const p2 = (n) => String(n).padStart(2, '0');

const fmtT = (s) => {
  if (s == null || isNaN(s)) return '—';
  s = Math.round(s);
  return p2(Math.floor(s / 3600)) + ':' + p2(Math.floor((s % 3600) / 60)) + ':' + p2(s % 60);
};

const fmtTotalT = (s) => {
  if (s == null || isNaN(s)) return '—';
  s = Math.round(s);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h + ':' + p2(m) + ':' + p2(sec);
};

const fmtP = (v) => (v == null || isNaN(v) ? '—' : f1(v) + '%');

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MON = [
  'January', 'February', 'March', 'April', 'May', 'June', 
  'July', 'August', 'September', 'October', 'November', 'December'
];

const LV = {
  manager: ['m', 'c', 'r'],
  agency: ['a', 'm', 'c', 'r'],
  captain: ['c', 'r'],
  rm: ['r']
};

const LVN = { m: 'Manager', a: 'Agency', c: 'Captain', r: 'RM' };
const titleBreadcrumbs = {
  manager: 'Manager › Captain › RM',
  agency: 'Agency › Manager › Captain › RM',
  captain: 'Captain › RM',
  rm: 'RM'
};

const M = {
  n: { t: 'Total calls', get: (a) => (a.avg ? (a.rd ? a.n / a.rd : 0) : a.n), fmt: (v) => (v == null ? '—' : Number.isInteger(v) ? nf.format(v) : f1(v)) },
  k: { t: 'Connected calls', get: (a) => a.k, fmt: (v) => (v == null ? '—' : nf.format(v)) },
  nc: { t: 'Not connected calls', get: (a) => a.nc, fmt: (v) => (v == null ? '—' : nf.format(v)) },
  kp: { t: 'Connection %', get: (a) => (a.n ? (a.k / a.n) * 100 : 0), fmt: fmtP },
  l: { t: 'Logged-in time', get: (a) => (a.vd ? (a.avg ? a.l / a.vd : a.l) : null), fmt: fmtT },
  i: { t: 'Idle time', get: (a) => (a.vd ? (a.avg ? a.i / a.vd : a.i) : null), fmt: fmtT },
  ip: { t: 'Idle %', get: (a) => (a.l ? (a.i / a.l) * 100 : null), fmt: fmtP },
  h: { t: 'AHT', get: (a) => (a.k ? a.h / a.k : null), fmt: fmtT },
  b: { t: 'Total Break time', get: (a) => (a.vd ? (a.avg ? a.b / a.vd : a.b) : null), fmt: fmtT },
  bp: { t: 'Productive Break time', get: (a) => (a.vd ? (a.avg ? a.bp / a.vd : a.bp) : null), fmt: fmtT },
  bnp: { t: 'Non-Productive Break time', get: (a) => (a.vd ? (a.avg ? a.bnp / a.vd : a.bnp) : null), fmt: fmtT },
  brkp: { t: 'Non-Prod. Break %', get: (a) => (a.l ? (a.bnp / a.l) * 100 : null), fmt: fmtP }
};

const agg = aggregateTelephonyRows;

function buildTree(rs, keys, lv = 0, path = '', incx = false) {
  const g = new Map();
  for (const r of rs) {
    const k = r[keys[lv]] || 'Unassigned';
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(r);
  }
  return [...g].map(([k, x]) => {
    const id = path + '/' + k;
    const node = { id, label: k, key: keys[lv], lv, a: agg(x, incx), recs: x };
    const f = x[0];
    if (keys[lv] === 'c' && keys[0] === 'm') node.sub = f.m + ' · ' + f.a;
    else if (keys[lv] === 'c' && keys[0] === 'a') node.sub = f.m;
    else if (keys[lv] === 'r' && lv > 0) node.sub = f.c + ' · ' + f.m;
    else if (keys[lv] === 'm' && keys[0] === 'm') node.sub = f.a;

    if (lv < keys.length - 1) {
      node.ch = buildTree(x, keys, lv + 1, id, incx);
    }
    return node;
  });
}

function sortNodes(ns, sort) {
  const g = (n) => {
    const k = sort.k;
    if (k === 'name') return String(n.label).toLowerCase();
    if (k === 'rms') return n.a.rms;
    if (k === 'n') return n.a.n;
    if (k === 'k') return n.a.k;
    if (k === 'nc') return n.a.nc;
    if (M[k]) {
      const v = M[k].get(n.a);
      return v == null ? -1 : v;
    }
    return -1;
  };

  ns.sort((x, y) => {
    const a = g(x), b = g(y);
    const c = a < b ? -1 : a > b ? 1 : 0;
    return c * sort.dir || String(x.label).localeCompare(String(y.label));
  });

  ns.forEach((n) => n.ch && sortNodes(n.ch, sort));
  return ns;
}

function allNodeIds(ns, o = []) {
  ns.forEach((n) => {
    if (n.ch) {
      o.push(n.id);
      allNodeIds(n.ch, o);
    }
  });
  return o;
}

export default function RMProductivity() {
  const { 
    telephony, 
    userScopedTelephony,
    scopedTelephony,
    selectedMonth, 
    selectMonth,
    openUploadModal,
    currentUser,
    isDevDevice,
    scopeFilter,
    latestUploaders,
    rmDirectory,
    dailyAttendance,
    publicModulesConfig,
    purgeAllTelephony,
    aprArchives,
    listAprArchives,
    downloadOriginalAprFile
  } = useData();

  const canViewLog = canViewUploadLog(currentUser, isDevDevice);
  const isDev = Boolean(currentUser && isDeveloperUser(currentUser));
  const [showPurgeConfirm, setShowPurgeConfirm] = useState(false);
  const [purgeNotification, setPurgeNotification] = useState('');
  const [isPurging, setIsPurging] = useState(false);
  const [showAprArchiveModal, setShowAprArchiveModal] = useState(false);
  const [aprArchiveLoading, setAprArchiveLoading] = useState(false);
  const [aprArchiveError, setAprArchiveError] = useState('');

  // Rule 22 Watermark Integrity Verification
  useEffect(() => {
    verifyWatermarkIntegrity();
  }, []);

  const allowedUploadTabs = getAllowedUploadTabs(currentUser, publicModulesConfig);
  const canUploadTelephony = allowedUploadTabs.includes('telephony');

  // Filter States
  const [currentMonth, setCurrentMonth] = useState(() => selectedMonth || '2026-11');
  const [viewBy, setViewBy] = useState('manager'); // 'manager' | 'agency' | 'captain' | 'rm'
  const [selectedPeriods, setSelectedPeriods] = useState(['ALL']);
  const [searchQuery, setSearchQuery] = useState('');
  const [includeOpenSessions, setIncludeOpenSessions] = useState(false);
  const [sortConfig, setSortConfig] = useState({ k: 'n', dir: -1 });
  const [openNodes, setOpenNodes] = useState(new Set());
  const [selectedRow, setSelectedRow] = useState(null);

  // Calendar Dropdown State
  const [isCalOpen, setIsCalOpen] = useState(false);
  const [tempRangeStart, setTempRangeStart] = useState(null);
  const calRef = useRef(null);

  // Close calendar popover on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (calRef.current && !calRef.current.contains(e.target)) {
        setIsCalOpen(false);
        setTempRangeStart(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync with global month if changed externally
  useEffect(() => {
    if (selectedMonth && selectedMonth !== currentMonth) {
      setCurrentMonth(selectedMonth);
      setSelectedPeriods(['ALL']);
      setTempRangeStart(null);
    }
  }, [selectedMonth]);

  const handleMonthChange = (e) => {
    const val = e.target.value;
    setCurrentMonth(val);
    selectMonth(val);
    setSelectedPeriods(['ALL']);
    setTempRangeStart(null);
  };

  const availableTelephonyMonths = useMemo(() => {
    const src = userScopedTelephony || telephony || [];
    const set = new Set();
    src.forEach((r) => {
      if (r.d && /^\d{4}-\d{2}/.test(String(r.d))) set.add(String(r.d).slice(0, 7));
    });
    if (currentMonth && currentMonth !== 'all') set.add(currentMonth);
    return Array.from(set).sort((a, b) => b.localeCompare(a)).map((ym) => {
      const [y, m] = ym.split('-').map(Number);
      const label = FULL_MON[m - 1] ? `${FULL_MON[m - 1].slice(0, 3)}-${String(y).slice(-2)}` : ym;
      return { key: ym, label };
    });
  }, [userScopedTelephony, telephony, currentMonth]);

  const inactiveRmSet = useMemo(() => {
    const s = new Set();
    (rmDirectory || []).forEach((r) => {
      if (r.status === 'inactive' && r.rm_name) s.add(r.rm_name.trim().toLowerCase());
    });
    return s;
  }, [rmDirectory]);

  const liveDirLookup = useMemo(() => {
    const map = new Map();
    const normKey = (v) => String(v || '').toLowerCase().trim().replace(/[\s_\-]+/g, '_');
    for (const rm of rmDirectory || []) {
      if (!rm || rm.status === 'inactive') continue;
      if (rm.rm_name) {
        map.set(rm.rm_name.toLowerCase().trim(), rm);
        map.set(normKey(rm.rm_name), rm);
      }
      if (rm.dialer_id) {
        String(rm.dialer_id)
          .split(/[,;|]+/)
          .map((d) => d.trim())
          .filter(Boolean)
          .forEach((d) => {
            map.set(d.toLowerCase(), rm);
            map.set(normKey(d), rm);
          });
      }
    }
    const swastika = map.get('swastika kolla');
    if (swastika) map.set('swasitka kolla', swastika);
    const ashwani = map.get('ashwani kumar mahato');
    if (ashwani) {
      map.set('ashwani', ashwani);
      map.set('amahato', ashwani);
    }
    return map;
  }, [rmDirectory]);

  const attByRmDate = useMemo(() => {
    const map = new Map();
    for (const a of dailyAttendance || []) {
      if (a?.rmName && a?.date) {
        map.set(`${canonicalNameKey(a.rmName)}__${a.date}`, a);
      }
    }
    return map;
  }, [dailyAttendance]);

  const filteredDailyAtt = useMemo(() => {
    return (dailyAttendance || []).filter((a) => {
      if (currentMonth !== 'all' && a.date && !a.date.startsWith(currentMonth)) return false;
      if (selectedPeriods.length > 0 && !selectedPeriods.includes('ALL') && !selectedPeriods.includes(a.date)) return false;
      return true;
    });
  }, [dailyAttendance, currentMonth, selectedPeriods]);

  const getAttStatsForRecs = (recs) => {
    if (!filteredDailyAtt.length || !recs || !recs.length) return { p: 0, ooo: 0, ab: 0 };
    const rmKeys = new Set(recs.map((r) => canonicalNameKey(r.r)));
    let p = 0, ooo = 0, ab = 0;
    for (const a of filteredDailyAtt) {
      if (!rmKeys.has(canonicalNameKey(a.rmName))) continue;
      if (a.code === 'P') p++;
      else if (a.code === 'OOO') ooo++;
      else if (a.code === 'A' || a.code === 'L') ab++;
    }
    return { p, ooo, ab };
  };

  const renderAttBadge = (stats) => {
    if (!stats || stats.p + stats.ooo + stats.ab === 0) return <span className="text-slate-400">—</span>;
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">{stats.p}P</span>
        {stats.ooo > 0 && <span className="font-semibold text-sky-600 dark:text-sky-400">· {stats.ooo} OOO</span>}
        {stats.ab > 0 && <span className="font-semibold text-rose-500">· {stats.ab}A</span>}
      </span>
    );
  };

  // Base raw records filtered by month and supervisory scope, normalized against live rmDirectory
  const monthFiltered = useMemo(() => {
    const base = userScopedTelephony || scopedTelephony || telephony || [];
    const normKey = (v) => String(v || '').toLowerCase().trim().replace(/[\s_\-]+/g, '_');
    return base
      .map((r) => {
        const rawR = String(r.r || '').toLowerCase().trim();
        const rawAg = String(r.agentId || '').toLowerCase().trim();
        const live = (rawAg ? (liveDirLookup.get(rawAg) || liveDirLookup.get(normKey(rawAg))) : null) || liveDirLookup.get(rawR) || liveDirLookup.get(normKey(rawR));
        const mapped = !live ? r : {
          ...r,
          r: live.rm_name || r.r,
          c: live.captain_name || r.c,
          m: live.manager_name || r.m,
          a: live.team_name || r.a,
        };
        const isSingleDay = !mapped.isCumulative && !(Number(mapped.days) > 1);
        const callCount = mapped.n !== undefined ? mapped.n : (mapped.t || 0);
        if (isSingleDay && callCount === 0 && mapped.d) {
          const att = attByRmDate.get(`${canonicalNameKey(mapped.r)}__${mapped.d}`);
          if (att && !att.isCallingDay) {
            return { ...mapped, excludeNonCalling: true };
          }
        }
        return mapped;
      })
      .filter((r) => {
        if (r.r && inactiveRmSet.has(String(r.r).trim().toLowerCase())) return false;
        if (scopeFilter?.manager && scopeFilter.manager !== 'all' && r.m !== scopeFilter.manager) return false;
        if (scopeFilter?.captain && scopeFilter.captain !== 'all' && r.c !== scopeFilter.captain && r.a !== scopeFilter.captain) return false;
        if (currentMonth === 'all') return true;
        return r.d && r.d.startsWith(currentMonth);
      });
  }, [userScopedTelephony, scopedTelephony, telephony, liveDirLookup, attByRmDate, inactiveRmSet, scopeFilter, currentMonth]);

  // Available unique dates in the current scoped month
  const availableDates = useMemo(() => {
    return [...new Set(monthFiltered.map((r) => r.d))].sort();
  }, [monthFiltered]);

  // Period filtered records
  const periodFiltered = useMemo(() => {
    let recs = monthFiltered;
    if (selectedPeriods.length > 0 && !selectedPeriods.includes('ALL')) {
      recs = recs.filter((r) => selectedPeriods.includes(r.d));
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      recs = recs.filter((r) => {
        const rName = String(r.r || '').toLowerCase();
        const cName = String(r.c || '').toLowerCase();
        const mName = String(r.m || '').toLowerCase();
        const aName = String(r.a || '').toLowerCase();
        return rName.includes(q) || cName.includes(q) || mName.includes(q) || aName.includes(q);
      });
    }
    return recs;
  }, [monthFiltered, selectedPeriods, searchQuery]);

  // Total summary aggregation
  const totalSummary = useMemo(() => {
    return agg(periodFiltered, includeOpenSessions);
  }, [periodFiltered, includeOpenSessions]);

  // Flag RMs / daily rows where Non-Productive Break Time exceeds Logged-in Time
  const breakOverLoginAnomalies = useMemo(() => {
    const canonMap = new Map([['swasitka kolla', 'Swastika Kolla']]);
    for (const rm of rmDirectory || []) {
      if (rm?.rm_name) canonMap.set(rm.rm_name.toLowerCase().trim(), rm.rm_name);
      if (rm?.dialer_id && rm?.rm_name) canonMap.set(rm.dialer_id.toLowerCase().trim(), rm.rm_name);
    }
    return periodFiltered
      .filter((r) => {
        const isOpenSingleDay = Boolean(r.x) && !r.isCumulative && !(Number(r.days) > 1);
        if (isOpenSingleDay && !includeOpenSessions) return false;
        return (r.l || 0) >= 60 && (r.bnp || 0) > (r.l || 0);
      })
      .map((r) => ({
        ...r,
        r: canonMap.get(String(r.r || '').toLowerCase().trim()) || r.r
      }));
  }, [periodFiltered, rmDirectory, includeOpenSessions]);

  const anomalyRmSet = useMemo(() => {
    return new Set(breakOverLoginAnomalies.map((r) => r.r));
  }, [breakOverLoginAnomalies]);

  // Build hierarchical tree
  const hierarchyTree = useMemo(() => {
    const keys = LV[viewBy] || LV.manager;
    const tree = buildTree(periodFiltered, keys, 0, '', includeOpenSessions);
    return sortNodes(tree, sortConfig);
  }, [periodFiltered, viewBy, includeOpenSessions, sortConfig]);

  // Expand / Collapse Handlers
  const handleExpandAll = () => {
    const all = allNodeIds(hierarchyTree);
    setOpenNodes(new Set(all));
  };

  const handleCollapseAll = () => {
    setOpenNodes(new Set());
  };

  const toggleNode = (id) => {
    setOpenNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSort = (colKey) => {
    setSortConfig((prev) => {
      if (prev.k === colKey) {
        return { k: colKey, dir: -prev.dir };
      }
      return { k: colKey, dir: colKey === 'name' ? 1 : -1 };
    });
  };

  // Calendar Presets
  const applyPreset = (preset) => {
    setTempRangeStart(null);
    if (!availableDates.length) return;
    if (preset === 'all') {
      setSelectedPeriods(['ALL']);
    } else if (preset === 'today') {
      setSelectedPeriods([availableDates[availableDates.length - 1]]);
    } else if (preset === 'yesterday') {
      setSelectedPeriods(availableDates.length > 1 ? [availableDates[availableDates.length - 2]] : [availableDates[0]]);
    } else if (preset === 'last7') {
      setSelectedPeriods(availableDates.slice(Math.max(0, availableDates.length - 7)));
    }
    setIsCalOpen(false);
  };

  // Calendar Day Click
  const handleCalDayClick = (dStr) => {
    if (!tempRangeStart) {
      setTempRangeStart(dStr);
      setSelectedPeriods([dStr]);
    } else {
      const startIdx = availableDates.indexOf(tempRangeStart);
      const endIdx = availableDates.indexOf(dStr);
      if (startIdx > -1 && endIdx > -1) {
        setSelectedPeriods(availableDates.slice(Math.min(startIdx, endIdx), Math.max(startIdx, endIdx) + 1));
      } else {
        setSelectedPeriods([dStr]);
      }
      setTempRangeStart(null);
      setIsCalOpen(false);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!periodFiltered.length) {
      alert('No data to export.');
      return;
    }
    const headers = [
      'Date', 'Manager', 'Agency', 'RM Captain', 'RM', 
      'Total Calls', 'Connected Calls', 'Not Connected Calls', 
      'Connection %', 'Logged-in Time', 'Idle Time', 'Idle %', 
      'AHT', 'Productive Break', 'Non-Productive Break', 'Non-Prod. Break %'
    ];
    const rows = periodFiltered.map((r) => {
      const kp = r.n ? ((r.k / r.n) * 100).toFixed(1) + '%' : '0.0%';
      const ip = r.l ? ((r.i / r.l) * 100).toFixed(1) + '%' : '0.0%';
      const brkp = r.l ? (((r.bnp || 0) / r.l) * 100).toFixed(1) + '%' : '0.0%';
      const aht = r.k ? fmtT(r.h / r.k) : '—';
      return [
        r.d,
        `"${r.m || ''}"`,
        `"${r.a || ''}"`,
        `"${r.c || ''}"`,
        `"${r.r || ''}"`,
        r.n,
        r.k,
        r.nc,
        kp,
        fmtT(r.l),
        fmtT(r.i),
        ip,
        aht,
        fmtT(r.bp || 0),
        fmtT(r.bnp || 0),
        brkp
      ].join(',');
    });

    const csvString = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `RM_Productivity_${currentMonth}_Export.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download Raw APR Data (flat row-by-row raw fields + original spreadsheet columns if preserved)
  const handleDownloadRawApr = () => {
    if (!periodFiltered.length) {
      alert('No raw APR records available for the selected filters.');
      return;
    }
    const extraKeys = [];
    const seenExtra = new Set();
    periodFiltered.forEach((r) => {
      if (r.rawRow && typeof r.rawRow === 'object') {
        Object.keys(r.rawRow).forEach((k) => {
          if (!seenExtra.has(k)) {
            seenExtra.add(k);
            extraKeys.push(k);
          }
        });
      }
    });
    const rows = periodFiltered.map((r) => {
      const base = {
        'Date': r.d || '',
        'Manager': r.m || '',
        'Team / Process': r.a || '',
        'RM Captain': r.c || '',
        'RM Name': r.r || '',
        'Agent ID': r.agentId || '',
        'Total Calls': r.n ?? 0,
        'Connected': r.k ?? 0,
        'Not Connected': r.nc ?? 0,
        'Logged-in Time': fmtT(r.l),
        'Idle Time': fmtT(r.i),
        'Total Break Time': fmtT(r.b),
        'Productive Break': fmtT(r.bp),
        'Non-Productive Break': fmtT(r.bnp),
        'Talk Time': r.talk !== undefined ? fmtT(r.talk) : fmtT(r.h),
        'Hold Time': r.hold !== undefined ? fmtT(r.hold) : '—',
        'Wrap Up': r.wrap !== undefined ? fmtT(r.wrap) : '—',
        'Lunch Break': r.lunch !== undefined ? fmtT(r.lunch) : '—',
        'Biobreak': r.bio !== undefined ? fmtT(r.bio) : '—',
        'Tea Break': r.tea !== undefined ? fmtT(r.tea) : '—',
        'Handle Time': fmtT(r.h),
        'Open Session (>16h)': r.x ? 'Yes' : 'No',
      };
      extraKeys.forEach((ek) => {
        base[`APR Raw: ${ek}`] = r.rawRow?.[ek] ?? '';
      });
      return base;
    });
    exportToCsv(`RM_Raw_APR_${currentMonth}_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  // Dropdown Label
  const dateDropdownLabel = useMemo(() => {
    if (selectedPeriods.includes('ALL') || selectedPeriods.length === 0) return 'All Days in Month';
    if (selectedPeriods.length === 1) {
      const [y, m, d] = selectedPeriods[0].split('-');
      return `${d}-${m}-${y}`;
    }
    return `${selectedPeriods.length} days selected`;
  }, [selectedPeriods]);

  // Render Calendar Grid Days
  const calendarGrid = useMemo(() => {
    if (!currentMonth || currentMonth === 'all') {
      return (
        <div className="col-span-7 text-center text-slate-400 text-xs py-3">
          Select a specific month to view calendar grid.
        </div>
      );
    }
    const [y, m] = currentMonth.split('-').map(Number);
    const firstDayIndex = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const totalDays = new Date(y, m, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(<div key={`empty-${i}`} className="aspect-square opacity-0"></div>);
    }
    for (let d = 1; d <= totalDays; d++) {
      const dStr = `${y}-${p2(m)}-${p2(d)}`;
      const hasData = availableDates.includes(dStr);
      const isSel = selectedPeriods.includes('ALL') || selectedPeriods.includes(dStr);

      cells.push(
        <button
          key={dStr}
          type="button"
          disabled={!hasData}
          onClick={() => handleCalDayClick(dStr)}
          className={`aspect-square flex items-center justify-center text-xs rounded transition-all ${
            !hasData
              ? 'text-slate-600 dark:text-slate-600 cursor-not-allowed opacity-30'
              : isSel
              ? 'bg-blue-600 text-white font-bold shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-500/20'
          }`}
        >
          {d}
        </button>
      );
    }
    return cells;
  }, [currentMonth, availableDates, selectedPeriods]);

  // Recursive Table Row Renderer
  const renderTreeRows = (nodes, pad = 0) => {
    const rows = [];
    for (const node of nodes) {
      const hasKids = !!node.ch;
      const isOpen = hasKids && (openNodes.has(node.id) || !!searchQuery);
      const isSelected = selectedRow && selectedRow.id === node.id;
      const isLeaf = !hasKids;
      const a = node.a;

      const callsText = a.rd > 1 ? (
        <span>
          <b className="font-semibold text-slate-900 dark:text-slate-100">{nf.format(a.n)}</b>{' '}
          <small className="text-slate-400 font-normal">({f1(a.n / a.rd)}/d)</small>
        </span>
      ) : (
        <b className="font-semibold text-slate-900 dark:text-slate-100">{nf.format(a.n)}</b>
      );

      const connText = (
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          {nf.format(a.k)}
        </span>
      );

      const notConnText = (
        <span className="font-semibold text-amber-500 dark:text-amber-400">
          {nf.format(a.nc)}
        </span>
      );

      const connRateText = (
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {fmtP(M.kp.get(a))}
        </span>
      );

      const idlePctVal = M.ip.get(a) || 0;
      const idleAlert = idlePctVal > 25 ? 'text-amber-500 dark:text-amber-400 font-semibold' : 'text-slate-700 dark:text-slate-300';

      const breakPctVal = M.brkp.get(a) || 0;
      const hasBreakOverLogin = (a.l > 0 && a.bnp > a.l) || (isLeaf && anomalyRmSet.has(node.label));
      const breakAlert = hasBreakOverLogin
        ? 'text-rose-600 dark:text-rose-400 font-bold'
        : breakPctVal > 20
          ? 'text-amber-500 dark:text-amber-400 font-semibold'
          : 'text-emerald-600 dark:text-emerald-400 font-semibold';

      rows.push(
        <tr
          key={node.id}
          onClick={() => {
            if (hasKids) toggleNode(node.id);
            setSelectedRow((prev) => (prev?.id === node.id ? null : node));
          }}
          className={`border-b border-slate-200 dark:border-slate-800/80 transition-colors cursor-pointer select-none ${
            isSelected
              ? 'bg-blue-500/10 dark:bg-blue-600/15'
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          {/* Label / Tree toggler */}
          <td className="py-2.5 px-3 sticky left-0 bg-white dark:bg-[#111827] z-10 whitespace-nowrap">
            <div className="flex items-center gap-1.5" style={{ paddingLeft: `${pad * 20}px` }}>
              <span className="w-4 text-center text-slate-400 text-xs inline-block">
                {hasKids ? (
                  isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 inline text-slate-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 inline text-slate-400" />
                  )
                ) : (
                  <span className="w-3.5 inline-block" />
                )}
              </span>
              <span className="font-medium text-xs text-slate-900 dark:text-slate-100">
                {node.label}
                {node.sub && (
                  <small className="text-slate-400 font-normal ml-1">· {node.sub}</small>
                )}
              </span>
              {hasBreakOverLogin && (
                <span
                  className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-[10px] font-bold"
                  title="Non-Productive Break Time (LUNCH + BIOBREAK + TEA_BREAK) exceeds Logged-in Time"
                >
                  Non-Prod Break &gt; Login
                </span>
              )}
            </div>
          </td>

          {/* HEAD COUNT */}
          <td className="py-2.5 px-3 text-right text-xs text-slate-700 dark:text-slate-300">
            {isLeaf ? '' : a.rms}
          </td>

          {/* ATTENDANCE */}
          <td className="py-2.5 px-3 text-right text-xs">
            {renderAttBadge(getAttStatsForRecs(node.recs))}
          </td>

          {/* TOTAL CALLS */}
          <td className="py-2.5 px-3 text-right text-xs">
            {callsText}
          </td>

          {/* CONNECTED */}
          <td className="py-2.5 px-3 text-right text-xs">
            {connText}
          </td>

          {/* NOT CONNECTED */}
          <td className="py-2.5 px-3 text-right text-xs">
            {notConnText}
          </td>

          {/* CONN % */}
          <td className="py-2.5 px-3 text-right text-xs">
            {connRateText}
          </td>

          {/* LOGGED-IN */}
          <td className="py-2.5 px-3 text-right text-xs font-mono text-slate-900 dark:text-slate-100">
            {fmtT(M.l.get(a))}
          </td>

          {/* IDLE */}
          <td className="py-2.5 px-3 text-right text-xs font-mono text-slate-900 dark:text-slate-100">
            {fmtT(M.i.get(a))}
          </td>

          {/* IDLE % */}
          <td className={`py-2.5 px-3 text-right text-xs ${idleAlert}`}>
            {fmtP(M.ip.get(a))}
          </td>

          {/* AHT */}
          <td className="py-2.5 px-3 text-right text-xs font-mono text-slate-900 dark:text-slate-100">
            {fmtT(M.h.get(a))}
          </td>

          {/* PROD. BREAK */}
          <td className="py-2.5 px-3 text-right text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
            {fmtT(M.bp.get(a))}
          </td>

          {/* NON-PROD. BREAK */}
          <td className="py-2.5 px-3 text-right text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
            {fmtT(M.bnp.get(a))}
          </td>

          {/* NON-PROD. % */}
          <td className={`py-2.5 px-3 text-right text-xs ${breakAlert}`}>
            {fmtP(M.brkp.get(a))}
          </td>
        </tr>
      );

      if (isOpen && node.ch) {
        rows.push(...renderTreeRows(node.ch, pad + 1));
      }
    }
    return rows;
  };

  const currentMonthTitle = useMemo(() => {
    if (!currentMonth || currentMonth === 'all') return 'All Months';
    const [y, m] = currentMonth.split('-').map(Number);
    return `${FULL_MON[m - 1]} ${y}`;
  }, [currentMonth]);

  const latestTelephonyDateFormatted = useMemo(() => {
    if (!availableDates || availableDates.length === 0) return '—';
    const maxDateStr = availableDates[availableDates.length - 1];
    const [y, m, d] = maxDateStr.split('-');
    if (y && m && d) return `${d}/${m}/${y}`;
    return maxDateStr;
  }, [availableDates]);

  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100 font-sans">
      
      {/* Top Title & Ingestion Status Ribbon */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-extrabold text-sm text-slate-900 dark:text-white tracking-tight">
            RM Telephony Productivity
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-900/80 shadow-sm">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>{currentMonthTitle}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800/90 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-sm">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Updated till : {latestTelephonyDateFormatted}</span>
          </span>
          {canViewLog ? (
            <button
              type="button"
              onClick={() => openUploadModal('history')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/50 shadow-sm cursor-pointer transition-all group"
              title="Click to view Central Upload Records & Ingestion Ledger"
            >
              <User className="w-3.5 h-3.5 text-emerald-500 group-hover:scale-110 transition-transform" />
              <span>Uploaded by : {latestUploaders?.telephony || '—'}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/50 shadow-sm">
              <User className="w-3.5 h-3.5 text-emerald-500" />
              <span>Uploaded by : {latestUploaders?.telephony || '—'}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={async () => {
              setShowAprArchiveModal(true);
              setAprArchiveError('');
              setAprArchiveLoading(true);
              try {
                await listAprArchives();
              } catch (err) {
                setAprArchiveError(err?.message || 'Failed to load archived APR files.');
              } finally {
                setAprArchiveLoading(false);
              }
            }}
            className="h-8 px-3 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
            title="Download exact original APR files uploaded to the portal"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Original APR Files</span>
          </button>
          {canUploadTelephony && (
            <button
              type="button"
              onClick={() => openUploadModal('telephony')}
              className="h-8 px-3 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload APR</span>
            </button>
          )}
          {isDev && (telephony || []).length > 0 && (
            <button
              type="button"
              onClick={() => setShowPurgeConfirm(true)}
              className="h-8 px-3 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              title="Developer Only: Permanently purge all RM Telephony records from cloud"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Purge Data (Dev)</span>
            </button>
          )}
        </div>
      </div>

      {purgeNotification && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-500" />
            <span>{purgeNotification}</span>
          </div>
          <button type="button" onClick={() => setPurgeNotification('')} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showPurgeConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0e1320] border border-rose-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-500">
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30">
                <ShieldAlert className="w-6 h-6 text-rose-500" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Purge RM Telephony Data</h3>
                <p className="text-xs text-rose-500 font-mono">Developer Restricted Action</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently purge all <strong>{(telephony || []).length.toLocaleString()}</strong> RM Telephony records across all dates and logins from the cloud database?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isPurging}
                onClick={() => setShowPurgeConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPurging}
                onClick={async () => {
                  try {
                    setIsPurging(true);
                    await purgeAllTelephony();
                    setShowPurgeConfirm(false);
                    setPurgeNotification('All RM Telephony records have been permanently purged from cloud.');
                    setTimeout(() => setPurgeNotification(''), 5000);
                  } catch (err) {
                    alert(err?.message || 'Failed to purge telephony data.');
                  } finally {
                    setIsPurging(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg cursor-pointer"
              >
                {isPurging ? 'Purging...' : 'Confirm Purge'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. TOP FILTER CONTROLS BAR */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm flex flex-wrap items-end gap-3 sm:gap-4">
        
        {/* Month Selector */}
        <div className="flex flex-col gap-1 min-w-[130px]">
          <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Month
          </label>
          <select
            value={currentMonth}
            onChange={handleMonthChange}
            className="h-9 px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#161b23] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
          >
            {availableTelephonyMonths.map((m) => (
              <option key={m.key} value={m.key}>{m.label}</option>
            ))}
            <option value="all">All months</option>
          </select>
        </div>

        {/* View By Selector */}
        <div className="flex flex-col gap-1 min-w-[140px]">
          <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            View By
          </label>
          <select
            value={viewBy}
            onChange={(e) => {
              setViewBy(e.target.value);
              setOpenNodes(new Set());
              setSelectedRow(null);
            }}
            className="h-9 px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#161b23] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
          >
            <option value="manager">Manager wise</option>
            <option value="agency">Agency wise</option>
            <option value="captain">Captain wise</option>
            <option value="rm">RM wise</option>
          </select>
        </div>

        {/* Date Multi-Select Popover */}
        <div className="flex flex-col gap-1 relative min-w-[190px]" ref={calRef}>
          <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Select Dates (Multi-Select)
          </label>
          <button
            type="button"
            onClick={() => setIsCalOpen((prev) => !prev)}
            className="h-9 px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#161b23] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 flex items-center justify-between gap-2 hover:border-slate-400 transition-colors font-medium"
          >
            <span className="truncate">{dateDropdownLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          </button>

          {/* Popover Dropdown */}
          {isCalOpen && (
            <div className="absolute top-16 left-0 w-72 bg-white dark:bg-[#161b23] border border-slate-300 dark:border-slate-700 rounded-xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-100">
              
              {/* Presets */}
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => applyPreset('all')}
                  className="text-[11px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:border-blue-500"
                >
                  Full Month
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('last7')}
                  className="text-[11px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:border-blue-500"
                >
                  Last 7 Days
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('yesterday')}
                  className="text-[11px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:border-blue-500"
                >
                  Yesterday
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('today')}
                  className="text-[11px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:border-blue-500"
                >
                  Today
                </button>
              </div>

              {/* Month Header */}
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1.5 flex items-center justify-between">
                <span>{currentMonthTitle}</span>
                <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
              </div>

              {/* Day Name Headers */}
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase font-bold text-slate-400 mb-1">
                <span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1 mb-2">
                {calendarGrid}
              </div>

              <div className="text-[10px] text-slate-400 text-center mb-2 italic">
                Click start date &amp; end date to select range
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPeriods(['ALL']);
                    setTempRangeStart(null);
                    setIsCalOpen(false);
                  }}
                  className="text-blue-500 hover:text-blue-600 font-semibold text-[11px]"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPeriods(['ALL']);
                    setTempRangeStart(null);
                    setIsCalOpen(false);
                  }}
                  className="text-slate-400 hover:text-slate-300 text-[11px]"
                >
                  Reset
                </button>
              </div>

            </div>
          )}
        </div>

        {/* Search Input */}
        <div className="flex flex-col gap-1 flex-1 min-w-[180px] max-w-xs">
          <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Search
          </label>
          <div className="relative">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Manager, captain or RM"
              className="h-9 w-full pl-3 pr-8 text-xs bg-slate-50 dark:bg-[#161b23] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>
        </div>

        {/* Spacer */}
        <div className="flex-1 hidden md:block" />

        {/* Include Open Sessions Checkbox */}
        <label className="flex items-center gap-2 h-9 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeOpenSessions}
            onChange={(e) => setIncludeOpenSessions(e.target.checked)}
            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 accent-blue-600"
          />
          <span>Include open sessions (&gt;16 h)</span>
        </label>

        {/* Upload button is in the top header card above */}

      </div>

      {/* 2. THE 6 OPERATIONAL KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        
        {/* Card 1: AVG CALLS / RM / DAY */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            AVG CALLS / RM / DAY
          </div>
          <div className="text-2xl font-bold font-sans text-slate-900 dark:text-slate-100 leading-tight">
            {totalSummary.rd ? f1(totalSummary.n / totalSummary.rd) : '0.0'}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {nf.format(totalSummary.n)} total calls
          </div>
        </div>

        {/* Card 2: CALL CONNECTIVITY */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            CALL CONNECTIVITY
          </div>
          <div className="text-2xl font-bold font-sans text-slate-900 dark:text-slate-100 leading-tight">
            {fmtP(M.kp.get(totalSummary))}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {nf.format(totalSummary.k)} conn · {nf.format(totalSummary.nc)} not conn
          </div>
        </div>

        {/* Card 3: AVG LOGGED-IN / RM / DAY */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            AVG LOGGED-IN / RM / DAY
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 leading-tight">
            {fmtT(M.l.get(totalSummary))}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {fmtTotalT(totalSummary.l)} total
          </div>
        </div>

        {/* Card 4: AVG IDLE / RM / DAY */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            AVG IDLE / RM / DAY
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 leading-tight">
            {fmtT(M.i.get(totalSummary))}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {fmtP(M.ip.get(totalSummary))} of logged-in
          </div>
        </div>

        {/* Card 5: AHT */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            AHT
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 leading-tight">
            {fmtT(M.h.get(totalSummary))}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {nf.format(totalSummary.k)} connected calls
          </div>
        </div>

        {/* Card 6: AVG NON-PROD BREAK / RM / DAY */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            AVG NON-PROD BREAK / RM / DAY
          </div>
          <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
            {fmtT(M.bnp.get(totalSummary))}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {fmtP(M.brkp.get(totalSummary))} of login · Prod: {fmtT(M.bp.get(totalSummary))}
          </div>
        </div>

      </div>

      {/* 3. DRILL-DOWN HIERARCHICAL TABLE CARD */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        
        {/* Table Toolbar Header */}
        <div className="p-3.5 sm:px-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {titleBreadcrumbs[viewBy] || 'Manager › Captain › RM'} · Selected Dates
              </h2>
              <p className="text-[11px] text-slate-400">
                Click a row to expand/focus. Click column headers to sort.
              </p>
            </div>
            {canViewLog ? (
              <button
                type="button"
                onClick={() => openUploadModal('history')}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 shadow-2xs cursor-pointer transition-all"
                title="Click to view Central Upload Records & Ingestion Ledger"
              >
                <User className="w-3 h-3 text-slate-400" />
                <span>Uploaded by : {latestUploaders?.telephony || 'Nasima Banu'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 shadow-2xs">
                <User className="w-3 h-3 text-slate-400" />
                <span>Uploaded by : {latestUploaders?.telephony || 'Nasima Banu'}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExpandAll}
              className="px-2.5 py-1 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors"
            >
              Expand all
            </button>
            <button
              type="button"
              onClick={handleCollapseAll}
              className="px-2.5 py-1 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors"
            >
              Collapse all
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-2.5 py-1 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadRawApr}
              className="px-2.5 py-1 text-xs font-semibold border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Download flat row-by-row raw APR data for the current filter"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Download Raw APR</span>
            </button>
          </div>
        </div>

        {/* Dedicated Break > Login Anomaly Alert Banner with Proper Heading */}
        {breakOverLoginAnomalies.length > 0 ? (
          <div className="px-4 py-3 bg-rose-50/90 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900/50">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <h4 className="text-xs font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wide">
                Non-Productive Break Exceeded Login Hours Alert ({breakOverLoginAnomalies.length} {breakOverLoginAnomalies.length === 1 ? 'Instance' : 'Instances'})
              </h4>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-rose-600 text-white shadow-2xs">
                Total Non-Prod Break: {fmtTotalT(breakOverLoginAnomalies.reduce((s, r) => s + (r.bnp || 0), 0))}
              </span>
              <span className="text-[11px] text-rose-600/90 dark:text-rose-400/80 hidden sm:inline">
                • Non-Productive = LUNCH + BIOBREAK + TEA_BREAK | Productive = CRM_UPDATE, CALL_LISTENING, TEAM_MEET, etc.
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {breakOverLoginAnomalies.map((r, idx) => (
                <span
                  key={`${r.r}-${r.d}-${idx}`}
                  title={`${r.r} (${r.d}): Non-Prod Break ${fmtT(r.bnp || 0)} vs Login ${fmtT(r.l)} (${fmtP(((r.bnp || 0) / r.l) * 100)})`}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white/90 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 shadow-2xs"
                >
                  {r.r}
                  <span className="ml-1 text-[10px] font-mono text-rose-500 dark:text-rose-400">[{r.d}]</span>
                  <span className="ml-1.5 pl-1.5 border-l border-rose-200 dark:border-rose-800 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    {fmtT(r.bnp || 0)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="px-4 py-2 bg-emerald-50/70 dark:bg-emerald-950/20 border-b border-emerald-200/70 dark:border-emerald-900/40 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
              <span>✓ Non-Productive Break Exceeded Login Hours Alert: 0 Anomalies</span>
            </div>
            <span className="text-slate-500 dark:text-slate-400">
              Non-Productive = LUNCH + BIOBREAK + TEA_BREAK • Productive = CRM_UPDATE, CALL_LISTENING, TEAM_MEET, etc.
            </span>
          </div>
        )}

        {/* Scrollable Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold tracking-wider text-slate-400 bg-slate-50/60 dark:bg-slate-900/40">
                <th
                  onClick={() => handleSort('name')}
                  className="py-2.5 px-3 cursor-pointer hover:text-blue-500 sticky left-0 bg-slate-50 dark:bg-[#111827] z-20"
                >
                  {LVN[LV[viewBy][0]] || 'MANAGER'}
                </th>
                <th onClick={() => handleSort('rms')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  HEAD COUNT
                </th>
                <th className="py-2.5 px-3 text-right" title="Present (Calling) · Out Of Office · Absent/Leave from Daily Attendance Log for selected month">
                  ATTENDANCE ({currentMonth === 'all' ? 'ALL' : currentMonth})
                </th>
                <th onClick={() => handleSort('n')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  TOTAL CALLS
                </th>
                <th onClick={() => handleSort('k')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  CONNECTED
                </th>
                <th onClick={() => handleSort('nc')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  NOT CONNECTED
                </th>
                <th onClick={() => handleSort('kp')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  CONN %
                </th>
                <th onClick={() => handleSort('l')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  LOGGED-IN
                </th>
                <th onClick={() => handleSort('i')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  IDLE
                </th>
                <th onClick={() => handleSort('ip')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  IDLE %
                </th>
                <th onClick={() => handleSort('h')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500">
                  AHT
                </th>
                <th onClick={() => handleSort('bp')} className="py-2.5 px-3 text-right cursor-pointer hover:text-emerald-500 text-emerald-700 dark:text-emerald-400" title="All breaks except LUNCH, BIOBREAK & TEA_BREAK">
                  PROD. BREAK
                </th>
                <th onClick={() => handleSort('bnp')} className="py-2.5 px-3 text-right cursor-pointer hover:text-amber-500 text-amber-700 dark:text-amber-400" title="LUNCH + BIOBREAK + TEA_BREAK">
                  NON-PROD. BREAK
                </th>
                <th onClick={() => handleSort('brkp')} className="py-2.5 px-3 text-right cursor-pointer hover:text-blue-500" title="Non-Productive Break % of Logged-in Time">
                  NON-PROD. %
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              
              {/* Summary Row: All teams */}
              <tr className="bg-slate-100/70 dark:bg-slate-800/60 font-semibold border-b border-slate-200 dark:border-slate-800">
                <td className="py-2.5 px-3 sticky left-0 bg-slate-100 dark:bg-slate-800 z-10 whitespace-nowrap">
                  <div className="flex items-center gap-1.5 pl-6">
                    <span className="text-xs text-slate-900 dark:text-slate-100">All teams</span>
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right text-xs text-slate-900 dark:text-slate-100">
                  {totalSummary.rms}
                </td>
                <td className="py-2.5 px-3 text-right text-xs">
                  {renderAttBadge(getAttStatsForRecs(periodFiltered))}
                </td>
                <td className="py-2.5 px-3 text-right text-xs text-slate-900 dark:text-slate-100">
                  <b>{nf.format(totalSummary.n)}</b>{' '}
                  <small className="text-slate-400 font-normal">
                    ({totalSummary.rd ? f1(totalSummary.n / totalSummary.rd) : '0.0'}/d)
                  </small>
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {nf.format(totalSummary.k)}
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-semibold text-amber-500 dark:text-amber-400">
                  {nf.format(totalSummary.nc)}
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {fmtP(M.kp.get(totalSummary))}
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-mono text-slate-900 dark:text-slate-100">
                  {fmtT(M.l.get(totalSummary))}
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-mono text-slate-900 dark:text-slate-100">
                  {fmtT(M.i.get(totalSummary))}
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-semibold text-amber-500 dark:text-amber-400">
                  {fmtP(M.ip.get(totalSummary))}
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-mono text-slate-900 dark:text-slate-100">
                  {fmtT(M.h.get(totalSummary))}
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {fmtT(M.bp.get(totalSummary))}
                </td>
                <td className="py-2.5 px-3 text-right text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
                  {fmtT(M.bnp.get(totalSummary))}
                </td>
                <td className={`py-2.5 px-3 text-right text-xs font-semibold ${(M.brkp.get(totalSummary) || 0) > 20 ? 'text-amber-500 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {fmtP(M.brkp.get(totalSummary))}
                </td>
              </tr>

              {/* Dynamic Hierarchical Tree Nodes */}
              {renderTreeRows(hierarchyTree, 0)}

            </tbody>
          </table>
        </div>

      </div>

      {/* Original Uploaded APR Files Modal */}
      {showAprArchiveModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                  <span>Original Uploaded APR Files</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Re-download the exact APR spreadsheets uploaded via the Upload Center (archived on every upload).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAprArchiveModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {aprArchiveError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {aprArchiveError}
              </div>
            )}

            <div className="max-h-[360px] overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">File Name</th>
                    <th className="py-2.5 px-3">Uploaded By</th>
                    <th className="py-2.5 px-3">Rows</th>
                    <th className="py-2.5 px-3 text-right">Download</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {aprArchiveLoading ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">Loading archived APR files...</td>
                    </tr>
                  ) : (!aprArchives || aprArchives.length === 0) ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        No original APR files archived yet. Upload an APR file via <strong>Upload APR</strong> to archive it here, or use <strong>Download Raw APR</strong> for existing data.
                      </td>
                    </tr>
                  ) : (
                    aprArchives.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{a.fileName}</div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(a.uploadedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })} IST
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{a.uploadedBy || '—'}</td>
                        <td className="py-2.5 px-3 font-mono">{a.rowCount || 0}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await downloadOriginalAprFile(a.id);
                              } catch (err) {
                                setAprArchiveError(err?.message || 'Download failed.');
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
