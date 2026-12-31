import React, { useState, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { 
  X, 
  UploadCloud, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertTriangle, 
  CreditCard,
  PhoneCall,
  Download,
  Headphones,
  Check,
  Eye,
  Edit2,
  Trash2,
  Plus,
  ShieldCheck,
  Search,
  Save
} from 'lucide-react';
import { 
  CANONICAL_FIELDS, 
  autoDetectColumnMapping, 
  transformUploadedData,
  parseDate 
} from '../../utils/columnMatcher';
import { useData } from '../../context/DataContext';
import { normalizeRecordingUrl, normalizeTeamName } from '../../utils/formatters';
import { formatIsoDateOnly, sanitizeCustomerMobile } from '../../utils/qaHelpers';
import { countWorkingDays } from '../../utils/telephonyHelpers';
import { parseDailyAttendanceCsv, parseDailyAttendanceRows } from '../../utils/attendanceHelpers';
import { getAllowedUploadTabs, canViewUploadLog, canEditUploadLog, isDeveloperUser } from '../../utils/auth';
import rosterSeed from '../../data/rosterSeed.json';

export default function UploadCenterModal({ isOpen, onClose, initialTab = 'l2' }) {
  const { 
    importTickets, 
    addTelephonyRows, 
    importDailyAttendance,
    archiveAprFile,
    addQaAuditsBulk, 
    addDialerCalls,
    rmDirectory,
    hierarchy,
    customTeams,
    publicModulesConfig,
    currentUser,
    uploadHistory,
    updateUploadRecord,
    deleteUploadRecord,
    addUploadRecord,
    isDevDevice
  } = useData();

  const allowedTabs = getAllowedUploadTabs(currentUser, publicModulesConfig);
  const canViewLog = canViewUploadLog(currentUser, isDevDevice);
  const isDeveloper = canEditUploadLog(currentUser, isDevDevice);

  // Initialize activeTab to requested tab only if allowed, else first allowed tab
  const getInitialTab = () => {
    if (initialTab && (allowedTabs.includes(initialTab) || (initialTab === 'history' && canViewLog))) return initialTab;
    return allowedTabs[0] || (canViewLog ? 'history' : 'l2');
  };

  const [activeTab, setActiveTab] = useState(getInitialTab); // 'l2' | 'telephony' | 'qa' | 'dialer' | 'history'

  // Sync activeTab when modal opens or initialTab changes
  React.useEffect(() => {
    if (isOpen && initialTab) {
      if (allowedTabs.includes(initialTab) || (initialTab === 'history' && canViewLog)) {
        setActiveTab(initialTab);
      }
    }
  }, [isOpen, initialTab, canViewLog]);

  // Sync activeTab when allowedTabs changes (allow 'history' tab only if canViewLog)
  React.useEffect(() => {
    if (activeTab === 'history' && canViewLog) return;
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0] || (canViewLog ? 'history' : 'l2'));
    }
  }, [allowedTabs, activeTab, canViewLog]);
  
  // Shared state
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  // Tab 1: L2 Ingestion State
  const [l2RawHeaders, setL2RawHeaders] = useState([]);
  const [l2RawRows, setL2RawRows] = useState([]);
  const [l2ColumnMapping, setL2ColumnMapping] = useState({});
  const isPrimarySuperAdmin = isDeveloperUser(currentUser);
  const isAllowAppendModeDisabled = currentUser?.allowAppendMode === false;
  const [l2IngestMode, setL2IngestMode] = useState(isAllowAppendModeDisabled ? 'replace' : 'append');
  const [l2ShowPreview, setL2ShowPreview] = useState(false);

  // Tab 2: Telephony Ingestion State
  const [telRows, setTelRows] = useState([]);
  const [telRawArchive, setTelRawArchive] = useState(null);
  const [telMode, setTelMode] = useState('append');
  const [telHasDateCol, setTelHasDateCol] = useState(true);
  const [telReportDate, setTelReportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [telIsCumulative, setTelIsCumulative] = useState(false);
  const [telRangeStart, setTelRangeStart] = useState(() => `${new Date().toISOString().slice(0, 8)}01`);
  const [telRangeEnd, setTelRangeEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [telWorkingDays, setTelWorkingDays] = useState(() => countWorkingDays(`${new Date().toISOString().slice(0, 8)}01`, new Date().toISOString().slice(0, 10)));
  const [missingRMs, setMissingRMs] = useState([]);

  // Tab 2B: Daily Attendance Log State
  const [attPreview, setAttPreview] = useState(null);
  const [attMode, setAttMode] = useState('append');
  const [rmAssignments, setRmAssignments] = useState({});

  // Tab 3: QA Ingestion State
  const [qaRows, setQaRows] = useState([]);
  const [qaMode, setQaMode] = useState('append');
  const [qaAuditorName, setQaAuditorName] = useState(() => currentUser?.name || 'Arindam Mitra');

  // Tab 4: Dialer Ingestion State
  const [dialerRows, setDialerRows] = useState([]);
  const [dialerMode, setDialerMode] = useState('append');
  // Tab 5: Universal Upload Records Log State
  const [historyFilter, setHistoryFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');
  const [editingRecord, setEditingRecord] = useState(null);
  const [isAddingManual, setIsAddingManual] = useState(false);
  const [manualForm, setManualForm] = useState({
    domain: 'l2',
    systemName: 'L2 Financial Approvals & Payouts',
    fileName: '',
    uploaderName: currentUser?.name || 'Surajit Laha',
    uploaderRole: currentUser?.role || 'Divisional Head (Finance & L2 Ops)',
    recordsCount: '',
    mode: 'replace',
    status: 'VERIFIED'
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Reset form when switching tabs
  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setFile(null);
    setStatusMsg({ type: '', text: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ==========================================
  // TAB 1: L2 FINANCIAL PROCESSING
  // ==========================================
  const processL2File = (uploadedFile) => {
    setStatusMsg({ type: '', text: '' });
    setFile(uploadedFile);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        try {
          setTelRawArchive({
            fileName: uploadedFile?.name || 'Agent_Performance_Report.csv',
            mimeType: uploadedFile?.type || (String(uploadedFile?.name || '').endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv'),
            base64Content: btoa(bstr)
          });
        } catch {
          setTelRawArchive(null);
        }
        const isCsv = String(uploadedFile?.name || '').toLowerCase().endsWith('.csv');
        const wb = XLSX.read(bstr, { type: 'binary', raw: isCsv, cellDates: false });
        const firstSheetName = wb.SheetNames[0];
        const ws = wb.Sheets[firstSheetName];
        const data = XLSX.utils.sheet_to_json(ws, { defval: '' });

        if (!data || data.length === 0) {
          setStatusMsg({ type: 'error', text: 'Uploaded sheet is empty or contains no readable data.' });
          setIsProcessing(false);
          return;
        }

        const headers = Object.keys(data[0] || {});
        setL2RawHeaders(headers);
        setL2RawRows(data);

        const detected = autoDetectColumnMapping(headers);
        setL2ColumnMapping(detected);
        setIsProcessing(false);
      } catch (err) {
        console.error('File parsing error:', err);
        setStatusMsg({ type: 'error', text: `Failed to parse file: ${err.message || 'Unknown format'}` });
        setIsProcessing(false);
      }
    };
    reader.readAsBinaryString(uploadedFile);
  };

  const handleL2MappingChange = (canonicalKey, selectedRawHeader) => {
    setL2ColumnMapping((prev) => ({
      ...prev,
      [canonicalKey]: selectedRawHeader || undefined
    }));
  };

  const handleConfirmL2Import = async () => {
    if (isProcessing) return;
    if (!l2ColumnMapping.ticketNo || !l2ColumnMapping.finalTotalAmount) {
      setStatusMsg({ type: 'error', text: 'Please map both "Ticket Number" and "Total Amount" before proceeding.' });
      return;
    }

    try {
      setIsProcessing(true);
      const normalizedRecords = transformUploadedData(l2RawRows, l2ColumnMapping, { rmDirectory, hierarchy, customTeams });
      await importTickets(normalizedRecords, l2IngestMode, {
        fileName: file?.name || 'L2_Disbursement_Nov26.xlsx',
        uploaderName: currentUser?.name || 'Authorized Uploader',
        uploaderRole: currentUser?.designation || currentUser?.role || 'Authorized Uploader'
      });
      setIsProcessing(false);
      setStatusMsg({ type: 'success', text: `Successfully synced ${normalizedRecords.length.toLocaleString()} L2 tickets to cloud (${l2IngestMode === 'replace' ? 'dataset replaced' : 'appended'}).` });
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      setIsProcessing(false);
      setStatusMsg({ type: 'error', text: `Cloud import failed: ${err.message}` });
    }
  };

  // ==========================================
  // TAB 2: TELEPHONY PROCESSING & TEMPLATE
  // ==========================================
  const downloadTelephonyTemplate = () => {
    const headers = [
      "DATE", "FULL NAME", "AGENT ID", "PROCESS", "TOTAL CALLS", "ANSWERED", "MISSED", 
      "TOTAL IN CALLS", "CONNECTED", "NOT CONNECTED", "TOTAL OUT CALLS", "ANSWERED", 
      "MISSED", "TOTAL RECEIVED TRANSFER CALLS", "LOGGED IN DURATION", "IDLE TIME", 
      "TALK TIME", "HOLD TIME", "WRAP UP", "RINGING", "DIALING", "BREAK TIME", 
      "IDLE TIME", "TALK TIME", "HOLD TIME", "WRAP UP", "AHT", "BREAK COUNT", 
      "LUNCH", "BIOBREAK", "CRM_UPDATE", "CALL_CUG", "WHATSAPP_CALL", "ACQUIS_MEET", 
      "BILL_UPLOAD", "CALL_LISTENING", "TEA_BREAK", "LUNCH_BREAK", "BIO_BREAK", 
      "OPERATION_WORK", "TEAM_MEET", "TRANING_BREAK", "WhatsApp", "CRM", "TEAMMEETING", 
      "FIRSTLOGIN", "OUTBOUND"
    ];
    const subheaders = [""];
    const ws = XLSX.utils.aoa_to_sheet([headers, subheaders]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Agent Performance Report");
    XLSX.writeFile(wb, "Agent_Performance_Template.xlsx");
  };

  // Telephony helper parsers
  const normalizeAgentKey = (str) => String(str || '').toLowerCase().trim().replace(/[\s_\-]+/g, '_');

  const parseExcelDuration = (val) => {
    if (val == null || val === '') return 0;
    if (typeof val === 'number') {
      if (val > 0 && val < 100) return Math.round(val * 86400); // Excel fraction of day (including >24h multi-day sessions)
      return Math.round(val);
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      const hmsMatch = trimmed.match(/(\d{1,5}):(\d{2})(?::(\d{2}))?/);
      if (hmsMatch) {
        const a = Number(hmsMatch[1]) || 0;
        const b = Number(hmsMatch[2]) || 0;
        const c = hmsMatch[3] !== undefined ? (Number(hmsMatch[3]) || 0) : null;
        return c !== null ? a * 3600 + b * 60 + c : a * 60 + b;
      }
      const num = Number(trimmed.replace(/,/g, ''));
      if (!isNaN(num)) return num > 0 && num < 100 ? Math.round(num * 86400) : Math.round(num);
    }
    return 0;
  };

  const formatDurationHMS = (val) => {
    if (val === null || val === undefined) return '';
    const trimmed = String(val).trim();
    if (!trimmed || /^(n\/?a|—|-)$/i.test(trimmed)) return '';
    if (/^\d{1,3}:\d{2}:\d{2}$/.test(trimmed)) {
      const [h, m, s] = trimmed.split(':').map(Number);
      if (m < 60 && s < 60) {
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      }
    }
    const secs = parseExcelDuration(val);
    if (!secs || secs <= 0) return '';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const parseExcelDate = (val) => {
    if (val === null || val === undefined || String(val).trim() === '') return '';
    return formatIsoDateOnly(val) || parseDate(val) || '';
  };

  const processTelephonyFile = (uploadedFile) => {
    setStatusMsg({ type: '', text: '' });
    setFile(uploadedFile);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        try {
          setTelRawArchive({
            fileName: uploadedFile?.name || 'Agent_Performance_Report.csv',
            mimeType: uploadedFile?.type || (String(uploadedFile?.name || '').endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv'),
            base64Content: btoa(bstr)
          });
        } catch {
          setTelRawArchive(null);
        }
        const isCsv = String(uploadedFile?.name || '').toLowerCase().endsWith('.csv');
        const wb = XLSX.read(bstr, { type: 'binary', raw: isCsv, cellDates: false });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        let headerRowIdx = 0;
        for (let i = 0; i < Math.min(10, matrix.length); i++) {
          const upperCells = (matrix[i] || []).map((c) => String(c || '').trim().toUpperCase());
          if (
            upperCells.includes('AGENT ID') ||
            upperCells.includes('FULL NAME') ||
            (upperCells.includes('DATE') && (upperCells.includes('TOTAL CALLS') || upperCells.includes('LOGGED IN DURATION')))
          ) {
            headerRowIdx = i;
            break;
          }
        }
        const rawData = XLSX.utils.sheet_to_json(ws, { range: headerRowIdx, defval: '' });
        const fmtData = isCsv ? rawData : XLSX.utils.sheet_to_json(ws, { range: headerRowIdx, defval: '', raw: false });

        if (!rawData || rawData.length === 0) {
          setStatusMsg({ type: 'error', text: 'Spreadsheet has no rows.' });
          setIsProcessing(false);
          return;
        }

        const firstRowKeys = Object.keys(rawData[0] || {}).map((k) => k.trim().toUpperCase());
        const hasDateCol = firstRowKeys.includes('DATE');
        setTelHasDateCol(hasDateCol);
        let defaultReportDate = new Date().toISOString().slice(0, 10);
        const fnameMatch = String(uploadedFile?.name || '').match(/^(\d{2})-(\d{2})-(\d{4})/);
        if (fnameMatch) {
          defaultReportDate = `${fnameMatch[3]}-${fnameMatch[2]}-${fnameMatch[1]}`;
        }
        setTelReportDate(defaultReportDate);
        const monthStart = `${defaultReportDate.slice(0, 8)}01`;
        setTelRangeStart(monthStart);
        setTelRangeEnd(defaultReportDate);
        setTelWorkingDays(countWorkingDays(monthStart, defaultReportDate));
        setTelIsCumulative(false);

        const missing = [];
        const initialAssignments = {};
        const parsedRows = [];

        rawData.forEach((row, idx) => {
          const fmtRow = fmtData[idx] || row;
          const durVal = (...keys) => {
            for (const key of keys) {
              if (fmtRow[key] !== undefined && fmtRow[key] !== '') return fmtRow[key];
              if (row[key] !== undefined && row[key] !== '') return row[key];
            }
            return '';
          };
          const agentId = String(row['AGENT ID'] || row['Agent ID'] || '').trim();
          const rawName = String(row['FULL NAME'] || row['Full Name'] || row['RM Name'] || row['Agent Name'] || '').trim();
          const rawProcess = String(row['PROCESS'] || row['Process'] || '').trim();
          const rawCaptain = String(row['RM CAPTAIN'] || row['RM Captain'] || row['Captain'] || '').trim();
          const rawManager = String(row['MANAGER'] || row['MANAGER NAME'] || row['Manager Name'] || row['Manager'] || '').trim();

          // Guard against empty rows, grand totals, and testing rows
          if (!agentId && !rawName) return;
          const isGrandTotal = [rawName, agentId, rawProcess, rawCaptain, rawManager].some((v) =>
            String(v).toUpperCase().includes('GRAND TOTAL')
          );
          if (isGrandTotal) return;

          const rawRm = rawName || agentId;
          const lower = rawRm.toLowerCase();
          if (lower.includes('test') || lower === 'total') return;

          const k1 = normalizeAgentKey(agentId);
          const k2 = normalizeAgentKey(rawName);
          const seed =
            rosterSeed[k1] ||
            rosterSeed[k2] ||
            rosterSeed[agentId.toLowerCase()] ||
            rosterSeed[rawName.toLowerCase()];
          const dirMatch = (rmDirectory || []).find((r) => {
            if (normalizeAgentKey(r.rm_name) === k1 || normalizeAgentKey(r.rm_name) === k2) return true;
            if (r.dialer_id) {
              const ids = String(r.dialer_id).split(/[,;|]+/).map((d) => normalizeAgentKey(d.trim())).filter(Boolean);
              if (ids.includes(k1) || ids.includes(k2)) return true;
            }
            if ((k1 === 'ashwani' || k1 === 'amahato') && normalizeAgentKey(r.rm_name) === 'ashwanikumarmahato') return true;
            return false;
          });

          // Priority 1: Live Cloud rmDirectory, Priority 2: Explicit spreadsheet columns, Priority 3: Static seed
          const hasRowHierarchy =
            rawCaptain &&
            rawCaptain !== 'Unassigned' &&
            rawCaptain !== 'Direct Team' &&
            rawManager &&
            rawManager !== 'Unassigned';

          let captain = dirMatch?.captain_name || (hasRowHierarchy ? rawCaptain : seed?.captain || rawCaptain || 'Direct Team');
          let manager = dirMatch?.manager_name || (hasRowHierarchy ? rawManager : seed?.manager || rawManager || 'Surajit Laha');
          let fullName =
            dirMatch?.rm_name ||
            seed?.fullName ||
            (rawName && !rawName.includes('_') ? rawName : rawRm);
          let process = dirMatch?.team_name || rawProcess || seed?.process || 'Telephony';

          // Flag as unmapped only if not in sheet and not in roster seed / directory
          if (!hasRowHierarchy && !seed && !dirMatch && (!captain || captain === 'Direct Team' || !manager || manager === 'Surajit Laha')) {
            if (!missing.includes(rawRm)) {
              missing.push(rawRm);
              initialAssignments[rawRm] = {
                captain: 'Nasima Banu',
                manager: 'Surajit Laha',
                process: process
              };
            }
          }

          // Numeric Call Metrics (strip commas safely)
          const toNum = (v) => {
            const cleaned = Number(String(v ?? 0).replace(/,/g, '').trim());
            return isNaN(cleaned) ? 0 : cleaned;
          };
          const n = toNum(row['TOTAL CALLS'] || row['Total Calls'] || row['TOTAL OUT CALLS'] || row['Dials'] || 0);
          const k = toNum(row['CONNECTED'] || row['Connected'] || row['Answered'] || row['Total Answered'] || 0);
          const rawNcVal = row['NOT CONNECTED'] ?? row['Not Connected'];
          const nc = (rawNcVal !== undefined && rawNcVal !== '' && (k + toNum(rawNcVal) === n))
            ? toNum(rawNcVal)
            : Math.max(0, n - k);

          // Durations & Productive Time (use formatted HH:MM:SS text when available so >24h Excel cells never truncate)
          const l = parseExcelDuration(durVal('LOGGED IN DURATION', 'Logged In Duration', 'LOGGED IN TIME'));
          const i = parseExcelDuration(durVal('IDLE TIME', 'Idle Time'));
          const b = parseExcelDuration(durVal('BREAK TIME', 'Break Time'));

          const talk = parseExcelDuration(durVal('TALK TIME', 'Talk Time', 'Duration'));
          const hold = parseExcelDuration(durVal('HOLD TIME', 'Hold Time'));
          const wrap = parseExcelDuration(durVal('WRAP UP', 'Wrap Up'));
          const h = talk + hold + wrap;

          const lunch = parseExcelDuration(durVal('LUNCH', 'Lunch'));
          const bio = parseExcelDuration(durVal('BIOBREAK', 'Biobreak'));
          const tea = parseExcelDuration(durVal('TEA_BREAK', 'Tea Break'));
          const bnp = lunch + bio + tea;
          const bp = Math.max(0, b - bnp);
          const tp = h + bp;
          const x = l > 16 * 3600 ? 1 : 0;

          parsedRows.push({
            d: parseExcelDate(row['DATE'] || row['Date']),
            r: fullName,
            c: captain,
            m: manager,
            a: process,
            agentId,
            n,
            k,
            nc,
            l,
            i,
            b,
            bp,
            bnp,
            h,
            talk,
            hold,
            wrap,
            lunch,
            bio,
            tea,
            tp,
            x,
            t: n,
            conn: k,
            dur: h,
            rawRow: { ...row }
          });
        });

        setTelRows(parsedRows);
        setMissingRMs(missing);
        setRmAssignments(initialAssignments);
        setIsProcessing(false);
      } catch (err) {
        console.error('Telephony file error:', err);
        setStatusMsg({ type: 'error', text: `Failed to parse telephony report: ${err.message}` });
        setIsProcessing(false);
      }
    };
    reader.readAsBinaryString(uploadedFile);
  };

  const handleConfirmTelephonyImport = async () => {
    if (isProcessing) return;
    if (!telRows || telRows.length === 0) {
      setStatusMsg({ type: 'error', text: '0 telephony records parsed. Please check the file headers and try again.' });
      return;
    }
    const rmMappings = missingRMs.map((rmName) => {
      const assign = rmAssignments[rmName] || { captain: 'Nasima Banu', manager: 'Surajit Laha', process: 'Telephony' };
      return { rmName, captain: assign.captain, manager: assign.manager, teamName: assign.process };
    });

    const assignByKey = new Map(
      rmMappings.map((m) => [normalizeAgentKey(m.rmName), m])
    );
    const patchedTelRows = telRows.map((row) => {
      const match = assignByKey.get(normalizeAgentKey(row.r));
      let datedRow = row;
      if (!telHasDateCol) {
        if (telIsCumulative) {
          const daysVal = Math.max(1, Number(telWorkingDays) || 1);
          datedRow = {
            ...row,
            d: telRangeEnd || telReportDate,
            x: 0,
            isCumulative: true,
            days: daysVal,
            rangeStart: telRangeStart,
            rangeEnd: telRangeEnd || telReportDate
          };
        } else if (telReportDate) {
          datedRow = { ...row, d: telReportDate };
        }
      }
      return match ? { ...datedRow, c: match.captain, m: match.manager, a: match.teamName } : datedRow;
    });

    // Ingest rows + atomic missing RM mappings + upload ledger in cloud
    try {
      setIsProcessing(true);
      await addTelephonyRows(
        patchedTelRows,
        telMode,
        {
          fileName: file?.name || 'Agent_Performance_Report.xlsx',
          uploaderName: currentUser?.name || 'Authorized Uploader',
          uploaderRole: currentUser?.designation || currentUser?.role || 'Authorized Uploader'
        },
        rmMappings
      );
      if (telRawArchive?.base64Content && archiveAprFile) {
        await archiveAprFile({
          ...telRawArchive,
          rowCount: patchedTelRows.length
        }).catch(() => {});
      }
      setIsProcessing(false);
      setStatusMsg({
        type: 'success',
        text: `Successfully synced ${patchedTelRows.length.toLocaleString()} telephony records to cloud${rmMappings.length > 0 ? ` and registered ${rmMappings.length} new RMs` : ''}.`
      });
      setTimeout(() => {
        onClose();
      }, 1400);
    } catch (err) {
      setIsProcessing(false);
      setStatusMsg({ type: 'error', text: `Failed to sync telephony data: ${err.message}` });
    }
  };

  const processAttendanceFile = async (selectedFile) => {
    setFile(selectedFile);
    setStatusMsg(null);
    setIsProcessing(true);
    try {
      let parsed;
      if (/\.(xlsx|xls)$/i.test(selectedFile.name || '')) {
        const buf = await selectedFile.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
        parsed = parseDailyAttendanceRows(rows, rmDirectory || []);
      } else {
        const text = await selectedFile.text();
        parsed = parseDailyAttendanceCsv(text, rmDirectory || []);
      }
      setAttPreview(parsed);
      setIsProcessing(false);
    } catch (err) {
      setIsProcessing(false);
      setStatusMsg({ type: 'error', text: `Failed to parse attendance file: ${err.message}` });
    }
  };

  const handleConfirmAttendanceImport = async () => {
    if (isProcessing || !attPreview || attPreview.records.length === 0) return;
    try {
      setIsProcessing(true);
      await importDailyAttendance(
        attPreview.records,
        attPreview.backfillEmpIds,
        attMode,
        { fileName: file?.name || 'Dailyattendancereport.csv' }
      );
      setIsProcessing(false);
      setStatusMsg({
        type: 'success',
        text: `Synced ${attPreview.records.length.toLocaleString()} attendance records${attPreview.backfillEmpIds.length ? ` & backfilled ${attPreview.backfillEmpIds.length} Employee IDs` : ''}.`
      });
      setTimeout(() => {
        onClose();
      }, 1400);
    } catch (err) {
      setIsProcessing(false);
      setStatusMsg({ type: 'error', text: `Failed to sync attendance data: ${err.message}` });
    }
  };

  // ==========================================
  // TAB 3: QA HISTORICAL AUDITS PROCESSING
  // ==========================================
  const processQaFile = (uploadedFile) => {
    setStatusMsg({ type: '', text: '' });
    setFile(uploadedFile);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        try {
          setTelRawArchive({
            fileName: uploadedFile?.name || 'Agent_Performance_Report.csv',
            mimeType: uploadedFile?.type || (String(uploadedFile?.name || '').endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv'),
            base64Content: btoa(bstr)
          });
        } catch {
          setTelRawArchive(null);
        }
        const isCsv = String(uploadedFile?.name || '').toLowerCase().endsWith('.csv');
        const wb = XLSX.read(bstr, { type: 'binary', raw: isCsv, cellDates: false });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        let headerRowIdx = 0;
        for (let i = 0; i < Math.min(10, aoa.length); i++) {
          const cells = (aoa[i] || []).map((c) => String(c || '').trim().toLowerCase());
          if (cells.some((c) => c === 'name' || c === 'rm name' || c === 'agent name' || c === 'relationship manager (rm)') &&
              cells.some((c) => c === 'audit date' || c === 'call date' || c === 'mobile number' || c === 'customer mobile no.' || c === 'total score' || c === '%age' || c === 'overall_score' || c === 'qa score %')) {
            headerRowIdx = i;
            break;
          }
        }
        const headers = (aoa[headerRowIdx] || []).map((h) => String(h || '').trim());
        const rawData = aoa.slice(headerRowIdx + 1).map((cells) => {
          const obj = {};
          headers.forEach((h, colIdx) => {
            if (h) obj[h] = cells[colIdx] !== undefined ? cells[colIdx] : '';
          });
          return obj;
        });

        if (!rawData || rawData.length === 0) {
          setStatusMsg({ type: 'error', text: 'QA sheet is empty.' });
          setIsProcessing(false);
          return;
        }

        const safeNum = (v) => {
          if (v === undefined || v === null) return 0;
          const s = String(v).trim();
          if (!s || /^n\/?a$/i.test(s) || s === '-') return 0;
          const n = Number(s.replace('%', ''));
          return isNaN(n) ? 0 : n;
        };

        const firstNonEmpty = (...vals) => {
          for (const v of vals) {
            if (v !== undefined && v !== null && String(v).trim() !== '') return v;
          }
          return undefined;
        };

        const pickCanonicalParam = (val) => {
          if (val === undefined || val === null) return undefined;
          const s = String(val).trim();
          if (!s) return undefined;
          if (/^n\/?a$/i.test(s)) return 'N/A';
          const n = Number(s.replace('%', ''));
          return Number.isFinite(n) ? n : undefined;
        };

        const canonicalFlatKeys = [
          'greeting',
          'project_reg',
          'need_discovery',
          'upsell',
          'marketing_benefit',
          'softskills',
          'objection_handling',
          'call_closure'
        ];

        const parsedAudits = rawData
          .filter((row) => {
            const rmVal = String(firstNonEmpty(
              row['Relationship Manager (RM)'],
              row['RM Name'],
              row['Name'],
              row['Agent Name'],
              row['Agent'],
              row['Executive'],
              row['Tele-caller'],
              row['Caller']
            ) ?? '').trim();
            return Boolean(rmVal) && !/^(grand\s*)?total$/i.test(rmVal);
          })
          .map((row, idx) => {
          const rm = String(firstNonEmpty(
            row['Relationship Manager (RM)'],
            row['RM Name'],
            row['Name'],
            row['Agent Name'],
            row['Agent'],
            row['Executive'],
            row['Tele-caller'],
            row['Caller']
          ) ?? 'Agent').trim();
          const matchedRM = (rmDirectory || []).find((r) => (r.rm_name || '').toLowerCase() === rm.toLowerCase());

          const pctRaw = firstNonEmpty(
            row['overall_score'],
            row['QA Score %'],
            row['%age'],
            row['Percentage'],
            row['% Score'],
            row['Overall Score'],
            row['Quality Score'],
            row['Call Score']
          );
          let parsedScore;
          if (pctRaw !== undefined && pctRaw !== null && String(pctRaw).trim() !== '') {
            const pctStr = String(pctRaw).trim();
            const hasPctSign = pctStr.includes('%');
            let n = parseFloat(pctStr.replace('%', '').trim());
            if (!isNaN(n)) {
              if (!hasPctSign && n > 0 && n <= 1) n = n * 100;
              parsedScore = n;
            }
          }
          if (parsedScore === undefined && row['Total Score'] !== undefined && row['Total'] !== undefined && safeNum(row['Total']) > 0) {
            parsedScore = (safeNum(row['Total Score']) / safeNum(row['Total'])) * 100;
          }
          if (parsedScore === undefined) {
            const fallbackRaw = firstNonEmpty(row['Total Score'], row['Score'], row['Marks']) ?? 80;
            parsedScore = typeof fallbackRaw === 'string' ? parseFloat(fallbackRaw.replace('%', '').trim()) : Number(fallbackRaw);
          }
          if (isNaN(parsedScore)) parsedScore = 80;
          parsedScore = Math.min(100, Math.max(0, parsedScore));

          const rawCallDate = parseExcelDate(firstNonEmpty(row['Call Date'], row['call_date'], row['Date'], row['Evaluation Date']));
          const rawAuditDate = parseExcelDate(firstNonEmpty(row['Audit Date'], row['audit_date'], row['Date'], row['Evaluation Date'], row['Call Date']));
          const rawDuration = formatDurationHMS(firstNonEmpty(row['Call Duration (MM:SS)'], row['Call Duration'], row['Duration'], row['Talk Time'], row['Length']));

          const normalizedRow = {};
          Object.entries(row).forEach(([k, v]) => {
            const nk = String(k || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
            if (nk && (normalizedRow[nk] === undefined || normalizedRow[nk] === '')) {
              normalizedRow[nk] = v;
            }
          });
          const pickCol = (...aliases) => {
            for (const alias of aliases) {
              const nk = alias.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
              const val = normalizedRow[nk];
              if (val !== undefined && val !== null && String(val).trim() !== '') {
                return String(val).trim();
              }
            }
            return '';
          };
          const hasAnyCol = (...aliases) => {
            return aliases.some((alias) => {
              const nk = alias.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
              return normalizedRow[nk] !== undefined;
            });
          };

          const remarksAliases = [
            'Audit Observation',
            'Auditor Remarks',
            'Audit Remarks',
            'Observations',
            'Observation',
            'Remarks',
            'Feedback',
            'QA Feedback',
            'Call Feedback',
            'Comments',
            'Comment',
            'Coaching Notes',
            'Notes',
            'Feedback Remarks',
            'Observation Remarks',
            'Auditor Observation',
            'Auditor Feedback'
          ];
          const pickedRemarks = pickCol(...remarksAliases);
          const remarks = pickedRemarks || (hasAnyCol(...remarksAliases) ? '' : 'Historical call audit evaluation.');
          const missedPointers = pickCol(
            'Missed Checkpoints',
            'Missed Pointers',
            'Pointer Missed',
            'Pointers Missed',
            'Missed Pointer',
            'Improvement Areas',
            'Area of Improvement',
            'Areas of Improvement',
            'Fatal Reason',
            'Gap Areas',
            'Gaps',
            'pointer_missed'
          );

          const fatalField = String(firstNonEmpty(
            row['Compliance Status'],
            row['Fatal'],
            row['Fatal Flaw'],
            row['Fatal Breach'],
            row['fatal_breach'],
            row['Is Fatal'],
            row['Zero Override'],
            row['Status']
          ) ?? '').toLowerCase();
          const isFatal = fatalField.includes('fatal') || fatalField.includes('yes') || fatalField.includes('fail') || parsedScore === 0;
          const finalScore = isFatal ? 0 : Math.round(parsedScore * 10) / 10;

          const hasCanonicalFlatParams = canonicalFlatKeys.some(
            (k) => row[k] !== undefined && String(row[k]).trim() !== ''
          );
          const hasSubSections = Boolean(
            row['Introduction'] !== undefined ||
            row['Project Registration'] !== undefined ||
            row['Softskill'] !== undefined
          );
          const scaleFactor = finalScore / 100;

          const rawTeam = String(matchedRM?.team_name || firstNonEmpty(
            row['Franchise / Team'],
            row['Team'],
            row['Team Name'],
            row['Pod'],
            row['Franchise']
          ) || 'Joy Kolkata').trim();
          const teamName = normalizeTeamName(rawTeam);

          let canonicalParams;
          if (hasCanonicalFlatParams) {
            canonicalParams = {};
            for (const key of canonicalFlatKeys) {
              const parsedVal = pickCanonicalParam(row[key]);
              if (parsedVal !== undefined) {
                canonicalParams[key] = parsedVal;
              }
            }
          } else {
            canonicalParams = {
              introduction: hasSubSections ? safeNum(row['Introduction']) : Math.round(5 * scaleFactor * 10) / 10,
              project_registration: hasSubSections ? safeNum(row['Project Registration']) : Math.round(15 * scaleFactor * 10) / 10,
              pricing_requirement: hasSubSections
                ? (row['Product & Pricing requirement'] !== undefined
                    ? safeNum(row['Product & Pricing requirement'])
                    : safeNum(row['Product Pitching-AID Requirement Understanding']) + safeNum(row['Product Knowledge & Expertise']))
                : Math.round(10 * scaleFactor * 10) / 10,
              product_feedback: hasSubSections
                ? (row['Product FeedBack'] !== undefined
                    ? safeNum(row['Product FeedBack'])
                    : safeNum(row['Product Fitment & Recommendation']))
                : Math.round(3 * scaleFactor * 10) / 10,
              cross_upsell: hasSubSections
                ? (row['Cross & Upsell of product'] !== undefined
                    ? safeNum(row['Cross & Upsell of product'])
                    : safeNum(row['Manufacturing Excellence']) + safeNum(row['Value-Based Selling']))
                : Math.round(20 * scaleFactor * 10) / 10,
              marketing_benefit: hasSubSections ? safeNum(row['Marketing Benefit']) : Math.round(20 * scaleFactor * 10) / 10,
              call_closure: hasSubSections ? safeNum(row['Call Closure']) : Math.round(2 * scaleFactor * 10) / 10,
              softskill: hasSubSections ? safeNum(row['Softskill']) : Math.round(5 * scaleFactor * 10) / 10,
              redemption: hasSubSections ? safeNum(row['Redemption']) : (isFatal ? 0 : 5),
              gtm_adherence: hasSubSections ? safeNum(row['GTM Adherence']) : (isFatal ? 0 : 5),
              crm_update: hasSubSections ? safeNum(row['CRM Update']) : (isFatal ? 0 : 10),
            };
          }

          const explicitAuditor = String(firstNonEmpty(row['Auditor Name'], row['Auditor']) ?? '').trim();

          return {
            id: `audit-up-${Date.now()}-${idx}`,
            audit_id: firstNonEmpty(row['Audit ID'], row['Sl.'], row['Sl No'], row['Call ID']) ?? `AUD-${idx + 100}`,
            rm_name: matchedRM?.rm_name || rm,
            captain_name: matchedRM?.captain_name || String(firstNonEmpty(row['Assigned Team Captain'], row['Captain'], row['Team Leader']) ?? 'Direct Team').trim(),
            manager_name: matchedRM?.manager_name || String(firstNonEmpty(row['Senior Manager'], row['Manager']) ?? 'Unassigned / Other').trim(),
            mobile_number: sanitizeCustomerMobile(firstNonEmpty(row['Customer Mobile No.'], row['Mobile Number'], row['Phone Number'], row['Customer Phone'], row['Mobile']) ?? ''),
            call_duration: rawDuration,
            call_date: rawCallDate,
            audit_date: rawAuditDate,
            team_name: teamName,
            franchise: teamName,
            auditor_name: explicitAuditor,
            has_explicit_auditor: Boolean(explicitAuditor),
            total_score: finalScore,
            percentage: finalScore,
            overall_score: finalScore,
            is_fatal: isFatal,
            fatal_reason: isFatal ? (firstNonEmpty(row['Fatal Reason'], fatalField) || 'Fatal Compliance Breach') : null,
            is_legacy_audit: !hasSubSections && !hasCanonicalFlatParams,
            legacy_note: (!hasSubSections && !hasCanonicalFlatParams) ? 'Flat score sheet (sub-parameters proportionally imputed)' : null,
            observation: remarks,
            observations: remarks,
            feedback: remarks,
            pointer_missed: missedPointers,
            ...canonicalParams,
            parameters: canonicalParams,
          };
        });

        setQaRows(parsedAudits);
        if (parsedAudits.length === 0 && rawData.length > 0) {
          const cols = Object.keys(rawData[0] || {}).map((k) => k.toLowerCase());
          if (cols.some((c) => c.includes('phone') || c.includes('talk sec') || c.includes('call start') || c.includes('dialer'))) {
            setStatusMsg({
              type: 'error',
              text: 'This file looks like a Dialer CDR Report, not a Historical QA Audit sheet. Please switch to the "Dialer Call Recordings Log" tab to upload it.'
            });
          } else {
            setStatusMsg({ type: 'error', text: '0 QA audit records matched. Expected columns like RM Name, Score, Audit Date.' });
          }
        }
        setIsProcessing(false);
      } catch (err) {
        console.error('QA parse error:', err);
        setStatusMsg({ type: 'error', text: `Failed to parse QA file: ${err.message}` });
        setIsProcessing(false);
      }
    };
    reader.readAsBinaryString(uploadedFile);
  };

  const handleConfirmQaImport = async () => {
    if (isProcessing) return;
    if (!qaRows || qaRows.length === 0) {
      setStatusMsg({ type: 'error', text: '0 QA evaluations parsed. Please check the file or switch to the Dialer Call Recordings Log tab.' });
      return;
    }
    if (qaMode === 'replace') {
      const ok = window.confirm('WARNING: "Replace All" will permanently overwrite ALL existing QA audits in the database. Are you sure you want to continue? (Use Append to keep existing audits.)');
      if (!ok) return;
    }
    try {
      setIsProcessing(true);
      const finalQaRows = qaRows.map(({ has_explicit_auditor, ...rest }) => ({
        ...rest,
        auditor_name: has_explicit_auditor ? rest.auditor_name : (qaAuditorName || currentUser?.name || 'QA Team')
      }));
      const res = await addQaAuditsBulk(finalQaRows, qaMode, {
        fileName: file?.name || 'QA_Calibrated_Scorecards.xlsx',
        uploaderName: currentUser?.name || 'Authorized Uploader',
        uploaderRole: currentUser?.designation || currentUser?.role || 'Quality Assurance Auditor'
      });
      setIsProcessing(false);
      const appended = res?.appendedCount ?? qaRows.length;
      const skipped = res?.skippedDuplicatesCount ?? 0;
      setStatusMsg({
        type: 'success',
        text: skipped > 0
          ? `Appended ${appended.toLocaleString()} QA audits (skipped ${skipped.toLocaleString()} same-day mobile duplicates).`
          : `Successfully imported ${appended.toLocaleString()} QA audit evaluations to cloud!`
      });
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      setIsProcessing(false);
      setStatusMsg({ type: 'error', text: `Failed to save QA audits: ${err.message}` });
    }
  };

  // ==========================================
  // TAB 4: DIALER CALLS PROCESSING
  // ==========================================
  const processDialerFile = (uploadedFile) => {
    setStatusMsg({ type: '', text: '' });
    setFile(uploadedFile);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        try {
          setTelRawArchive({
            fileName: uploadedFile?.name || 'Agent_Performance_Report.csv',
            mimeType: uploadedFile?.type || (String(uploadedFile?.name || '').endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv'),
            base64Content: btoa(bstr)
          });
        } catch {
          setTelRawArchive(null);
        }
        const isCsv = String(uploadedFile?.name || '').toLowerCase().endsWith('.csv');
        const wb = XLSX.read(bstr, { type: 'binary', raw: isCsv, cellDates: false });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rawData = XLSX.utils.sheet_to_json(ws, { defval: '' });

        if (!rawData || rawData.length === 0) {
          setStatusMsg({ type: 'error', text: 'Dialer export is empty.' });
          setIsProcessing(false);
          return;
        }

        const seenDialer = new Set();
        const parsedCalls = rawData.map((row, idx) => {
          const phone = String(row['Phone No'] || row['phone_no'] || row['Phone Number'] || row['Customer Phone'] || row['Mobile'] || row['Mobile Number'] || row['Customer Mobile'] || '').trim();
          const ag = String(row['Agent ID'] || row['Agent Id'] || row['agent_id'] || row['Agent'] || row['RM Name'] || row['Agent Name'] || 'agent_01').trim();
          const rawDt = row['Call Date'] || row['call_date'] || row['Call Start Time'] || row['Call Time'] || row['call_time'] || row['Start Time'] || row['Date'] || row['Timestamp'] || '';
          const normDate = parseDate(rawDt);
          let timePart = '00:00:00';
          if (typeof rawDt === 'number' && rawDt > 10000) {
            const frac = rawDt - Math.floor(rawDt);
            const totalSecs = Math.round(frac * 86400) % 86400;
            const hh = String(Math.floor(totalSecs / 3600)).padStart(2, '0');
            const mm = String(Math.floor((totalSecs % 3600) / 60)).padStart(2, '0');
            const ss = String(totalSecs % 60).padStart(2, '0');
            timePart = `${hh}:${mm}:${ss}`;
          } else if (typeof rawDt === 'string' && /\d{2}:\d{2}(:\d{2})?/.test(rawDt)) {
            const m = rawDt.match(/\d{2}:\d{2}(:\d{2})?/)[0];
            timePart = m.length === 5 ? `${m}:00` : m;
          }
          const callDateStr = normDate ? `${normDate} ${timePart}` : new Date().toISOString().replace('T', ' ').slice(0, 19);
          const rawDurCandidate = [
            row['Duration'],
            row['duration'],
            row['Call Duration'],
            row['Talk Time'],
            row['Talk Sec'],
            row['Talk Duration']
          ].find((v) => v !== undefined && v !== null && String(v).trim() !== '');
          const rawDur = rawDurCandidate !== undefined ? rawDurCandidate : '00:00:00';
          const durStr = (rawDur === 0 || String(rawDur).trim() === '0' || String(rawDur).trim() === '00:00:00')
            ? '00:00:00'
            : formatDurationHMS(rawDur);
          const rmMatch = (rmDirectory || []).find((r) =>
            (r.dialer_id && r.dialer_id.toLowerCase() === ag.toLowerCase()) ||
            (r.rm_name && r.rm_name.toLowerCase() === ag.toLowerCase())
          );

          return {
            id: `dialer-up-${Date.now()}-${idx}`,
            phone_no: phone,
            agent_id: ag,
            rm_name: rmMatch?.rm_name || row['RM Name'] || ag,
            duration: durStr,
            status: String(row['Status'] || row['status'] || row['Dialer Status'] || 'Completed'),
            call_date: callDateStr,
            recording_file: normalizeRecordingUrl(row['Recording Path'] || row['recording_path'] || row['Recording File'] || row['recording_file'] || row['Audio URL'] || ''),
            process: String(row['Process'] || row['process'] || row['Process Name'] || rmMatch?.team_name || 'CenturyJoy'),
            discarded: 0
          };
        }).filter((c) => {
          if (!c.phone_no || !c.duration || c.duration === '00:00:00') return false;
          const recKey = c.recording_file ? `${c.phone_no}__url__${c.recording_file.toLowerCase()}` : null;
          const dk = recKey || `${c.phone_no}__${c.call_date.slice(0, 16)}__${c.duration}`;
          if (seenDialer.has(dk)) return false;
          seenDialer.add(dk);
          return true;
        });

        setDialerRows(parsedCalls);
        if (parsedCalls.length === 0) {
          setStatusMsg({ type: 'error', text: '0 valid dialer call records found. Check that Phone Number / Agent Id columns exist.' });
        }
        setIsProcessing(false);
      } catch (err) {
        console.error('Dialer parse error:', err);
        setStatusMsg({ type: 'error', text: `Failed to parse dialer file: ${err.message}` });
        setIsProcessing(false);
      }
    };
    reader.readAsBinaryString(uploadedFile);
  };

  const handleConfirmDialerImport = async () => {
    if (isProcessing) return;
    if (!dialerRows || dialerRows.length === 0) {
      setStatusMsg({ type: 'error', text: '0 dialer call records parsed. Please check the file headers and try again.' });
      return;
    }
    try {
      setIsProcessing(true);
      await addDialerCalls(dialerRows, dialerMode, {
        fileName: file?.name || 'Dialer_CDR_Export.xlsx',
        uploaderName: currentUser?.name || 'Authorized Uploader',
        uploaderRole: currentUser?.designation || currentUser?.role || 'Developer & Super Admin'
      });
      setIsProcessing(false);
      setStatusMsg({ type: 'success', text: `Successfully synced ${dialerRows.length.toLocaleString()} dialer call records to cloud!` });
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      setIsProcessing(false);
      setStatusMsg({ type: 'error', text: `Failed to sync dialer calls: ${err.message}` });
    }
  };

  // Generic File Pick Handler
  const handleGenericFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (activeTab === 'l2') processL2File(selected);
    else if (activeTab === 'telephony') processTelephonyFile(selected);
    else if (activeTab === 'attendance') processAttendanceFile(selected);
    else if (activeTab === 'qa') processQaFile(selected);
    else if (activeTab === 'dialer') processDialerFile(selected);
  };

  const handleGenericDrop = (e) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (!dropped) return;
    if (activeTab === 'l2') processL2File(dropped);
    else if (activeTab === 'telephony') processTelephonyFile(dropped);
    else if (activeTab === 'attendance') processAttendanceFile(dropped);
    else if (activeTab === 'qa') processQaFile(dropped);
    else if (activeTab === 'dialer') processDialerFile(dropped);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#0b1120] border border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-600 text-white flex items-center justify-center border border-brand-500/30 shadow-md">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <span>Universal Data Ingestion Center</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-brand-500/20 text-brand-400 border border-brand-500/30">
                  Enterprise
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Multi-domain pipeline for L2 Approvals, Telephony Dumps, QA Audits & Dialer Call Logs
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation Ribbon */}
        <div className="flex flex-wrap items-center gap-1.5 px-6 pt-3 pb-2 border-b border-slate-800/80 bg-slate-950/40">
          {allowedTabs.includes('l2') && (
            <button
              onClick={() => handleTabSwitch('l2')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'l2'
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>L2 Approvals Financials</span>
            </button>
          )}

          {allowedTabs.includes('telephony') && (
            <button
              onClick={() => handleTabSwitch('telephony')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'telephony'
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <PhoneCall className="w-4 h-4" />
              <span>RM Telephony Performance</span>
            </button>
          )}

          {allowedTabs.includes('attendance') && (
            <button
              onClick={() => handleTabSwitch('attendance')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'attendance'
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Daily Attendance Log</span>
            </button>
          )}

          {allowedTabs.includes('qa') && (
            <button
              onClick={() => handleTabSwitch('qa')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'qa'
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Historical QA Audits</span>
            </button>
          )}

          {allowedTabs.includes('dialer') && (
            <button
              onClick={() => handleTabSwitch('dialer')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'dialer'
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Headphones className="w-4 h-4" />
              <span>Dialer Call Recordings Log</span>
            </button>
          )}

          {canViewLog && (
            <button
              onClick={() => handleTabSwitch('history')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>Upload Records &amp; History Log</span>
            </button>
          )}
        </div>

        {allowedTabs.length === 0 && (!canViewLog || activeTab !== 'history') && (
          <div className="p-8 text-center bg-slate-950/40 border-b border-slate-800 text-slate-400 text-xs">
            <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
            <p className="font-bold text-white text-sm">Upload Ingestion Restricted</p>
            <p className="mt-1 max-w-md mx-auto">Your current user role ({currentUser?.designation || currentUser?.role}) operates in read-only review mode without data upload privileges.</p>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          
          {/* Status Alert */}
          {statusMsg?.text && (
            <div className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 ${
              statusMsg.type === 'error'
                ? 'bg-rose-500/10 border border-rose-500/20 text-rose-300'
                : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300'
            }`}>
              {statusMsg.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 1: L2 FINANCIAL APPROVALS */}
          {/* ==================================================== */}
          {activeTab === 'l2' && (
            <div className="space-y-4">
              {!file ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleGenericDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-brand-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-900/40 hover:bg-slate-850/60 transition-all group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onChange={handleGenericFileChange}
                    className="hidden"
                  />
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-brand-500/10 text-brand-400 flex items-center justify-center border border-brand-500/20 group-hover:scale-110 transition-transform">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-white">
                    Drop your L2 Approved Excel (.xlsx, .xls) or CSV here
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Smart column mapper auto-aligns Ticket No, Final Total Amount, RM Name, Captain, Manager, and Dates.
                  </p>
                  <span className="inline-block mt-4 px-4 py-1.5 rounded-xl text-xs font-bold bg-brand-600 text-white shadow-sm">
                    Browse File
                  </span>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* File Info */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                      <div>
                        <div className="font-bold text-white">{file.name}</div>
                        <div className="text-slate-400 text-[11px]">
                          {l2RawRows.length.toLocaleString()} rows detected • {l2RawHeaders.length} columns found
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setFile(null)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    >
                      Change File
                    </button>
                  </div>

                  {/* Mode Selector */}
                  <div className="flex items-center gap-4 p-3 bg-slate-900/60 rounded-xl border border-slate-800 text-xs">
                    <span className="font-semibold text-slate-300">Ingestion Mode:</span>
                    {(isPrimarySuperAdmin || isAllowAppendModeDisabled) && (
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="l2IngestMode"
                          value="replace"
                          checked={l2IngestMode === 'replace'}
                          onChange={() => setL2IngestMode('replace')}
                          className="accent-brand-500"
                        />
                        <span>Replace Current Dataset</span>
                      </label>
                    )}
                    {!isAllowAppendModeDisabled && (
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="l2IngestMode"
                          value="append"
                          checked={l2IngestMode === 'append' || !isPrimarySuperAdmin}
                          onChange={() => setL2IngestMode('append')}
                          className="accent-brand-500"
                        />
                        <span>Append to Existing</span>
                      </label>
                    )}
                  </div>

                  {/* Column Mapping Table */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                        Column Auto-Detection &amp; Field Verification
                      </h3>
                      <button
                        onClick={() => setL2ShowPreview(!l2ShowPreview)}
                        className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{l2ShowPreview ? 'Hide Preview' : 'Show Sample Preview'}</span>
                      </button>
                    </div>

                    <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
                      <div className="max-h-56 overflow-y-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-900 sticky top-0 border-b border-slate-800 text-slate-400">
                            <tr>
                              <th className="py-2.5 px-3 font-semibold">Standard System Field</th>
                              <th className="py-2.5 px-3 font-semibold">Matched Excel Header</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {CANONICAL_FIELDS.map((field) => {
                              const matchedHeader = l2ColumnMapping[field.key] || '';
                              return (
                                <tr key={field.key} className="hover:bg-slate-850/50">
                                  <td className="py-2 px-3">
                                    <div className="font-semibold text-slate-200">
                                      {field.label}
                                      {field.required && <span className="text-rose-400 ml-1">*</span>}
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-mono">{field.key}</div>
                                  </td>
                                  <td className="py-2 px-3">
                                    <select
                                      value={matchedHeader}
                                      onChange={(e) => handleL2MappingChange(field.key, e.target.value)}
                                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-brand-500"
                                    >
                                      <option value="">-- Ignore Field --</option>
                                      {l2RawHeaders.map((header) => (
                                        <option key={header} value={header}>
                                          {header}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="py-2 px-3 text-right">
                                    {matchedHeader ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                                        <Check className="w-3.5 h-3.5" /> Mapped
                                      </span>
                                    ) : field.required ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] text-rose-400">
                                        <AlertTriangle className="w-3.5 h-3.5" /> Required
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-slate-500">Optional</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      onClick={() => setFile(null)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleConfirmL2Import}
                      disabled={isProcessing}
                      className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-500 shadow-md shadow-brand-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm &amp; Ingest L2 Records</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 2: TELEPHONY PRODUCTIVITY & TEMPLATE */}
          {/* ==================================================== */}
          {activeTab === 'telephony' && (
            <div className="space-y-4">
              {/* Telephony Header & Template Button */}
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    Agent Performance Daily Calling Report
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Upload official dialer agent report. New rows will be appended with automatic RM Captain &amp; Manager mapping.
                  </p>
                </div>
                <button
                  onClick={downloadTelephonyTemplate}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 transition-colors shadow-2xs whitespace-nowrap cursor-pointer shrink-0"
                >
                  <Download className="w-4 h-4 text-indigo-400" />
                  <span>Download Blank Template</span>
                </button>
              </div>

              {!file ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleGenericDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-900/40 hover:bg-slate-850/60 transition-all group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onChange={handleGenericFileChange}
                    className="hidden"
                  />
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20 group-hover:scale-110 transition-transform">
                    <PhoneCall className="w-6 h-6" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-white">
                    Drop your Agent Performance Report (.xlsx, .csv)
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Supports columns: DATE, FULL NAME, TOTAL CALLS, CONNECTED, TALK TIME, IDLE TIME, BREAK COUNT, etc.
                  </p>
                  <span className="inline-block mt-4 px-4 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white shadow-sm">
                    Browse File
                  </span>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* File Info */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <FileSpreadsheet className="w-5 h-5 text-indigo-400" />
                      <div>
                        <div className="font-bold text-white">{file.name}</div>
                        <div className="text-slate-400 text-[11px]">
                          {telRows.length.toLocaleString()} agent records parsed
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setFile(null)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    >
                      Change File
                    </button>
                  </div>

                  {/* Missing RM Mapper Prompt */}
                  {missingRMs.length > 0 && (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-3">
                      <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        <span>{missingRMs.length} Unmapped RMs Detected in Uploaded Sheet</span>
                      </div>
                      <p className="text-xs text-slate-300">
                        Please assign their reporting RM Captain and Senior Manager so their telephony metrics correctly roll up:
                      </p>
                      
                      <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                        {missingRMs.map((rm) => (
                          <div key={rm} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-lg bg-slate-900/80 border border-slate-800 text-xs">
                            <span className="font-bold text-white">{rm}</span>
                            <div className="flex items-center gap-2">
                              <select
                                value={rmAssignments[rm]?.captain || 'Nasima Banu'}
                                onChange={(e) => setRmAssignments(prev => ({
                                  ...prev,
                                  [rm]: { ...prev[rm], captain: e.target.value }
                                }))}
                                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                              >
                                <option value="Pallabi Chura">Capt. Pallabi Chura</option>
                                <option value="Nasima Banu">Capt. Nasima Banu</option>
                                <option value="Shiuli Bhattacharjee">Capt. Shiuli Bhattacharjee</option>
                                <option value="Ranjana Mohajan">Capt. Ranjana Mohajan</option>
                                <option value="Arshi Afreen Jamal">Capt. Arshi Afreen Jamal</option>
                                <option value="Mousumi Chakraborty">Capt. Mousumi Chakraborty</option>
                              </select>

                              <select
                                value={rmAssignments[rm]?.manager || 'Surajit Laha'}
                                onChange={(e) => setRmAssignments(prev => ({
                                  ...prev,
                                  [rm]: { ...prev[rm], manager: e.target.value }
                                }))}
                                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                              >
                                <option value="Surajit Laha">Mgr. Surajit Laha</option>
                                <option value="Niladri Bhadra">Mgr. Niladri Bhadra</option>
                                <option value="Arijit Nath">Mgr. Arijit Nath</option>
                                <option value="Amit Singal">Mgr. Amit Singal</option>
                                {Object.keys(hierarchy?.tree || {})
                                  .filter((m) => !['Surajit Laha', 'Niladri Bhadra', 'Arijit Nath', 'Amit Singal'].includes(m))
                                  .map((m) => <option key={m} value={m}>Mgr. {m}</option>)}
                              </select>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Report Date / Cumulative Range Selector when CSV/XLSX has no DATE column */}
                  {!telHasDateCol && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-amber-300">Report Date Mode (No DATE column in file):</span>
                          <p className="text-[11px] text-slate-300">
                            {telIsCumulative
                              ? 'Multi-day cumulative summary: bypasses the 16h single-day open-session cap and divides averages by working days.'
                              : 'Single-day APR: choose the exact date this report represents.'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setTelIsCumulative(false)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                              !telIsCumulative ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            Single Day
                          </button>
                          <button
                            type="button"
                            onClick={() => setTelIsCumulative(true)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                              telIsCumulative ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            Multi-Day Cumulative
                          </button>
                        </div>
                      </div>
                      {!telIsCumulative ? (
                        <div className="flex items-center justify-end">
                          <input
                            type="date"
                            value={telReportDate}
                            onChange={(e) => setTelReportDate(e.target.value)}
                            className="px-3 py-1.5 rounded-lg bg-slate-950 border border-amber-500/40 text-xs font-mono text-white"
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                          <div>
                            <label className="block text-[10px] font-semibold text-amber-200 mb-1">From Date</label>
                            <input
                              type="date"
                              value={telRangeStart}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTelRangeStart(val);
                                setTelWorkingDays(countWorkingDays(val, telRangeEnd));
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-amber-500/40 text-xs font-mono text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-amber-200 mb-1">To Date</label>
                            <input
                              type="date"
                              value={telRangeEnd}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTelRangeEnd(val);
                                setTelWorkingDays(countWorkingDays(telRangeStart, val));
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-amber-500/40 text-xs font-mono text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-amber-200 mb-1">Working Days (excl. Sun)</label>
                            <input
                              type="number"
                              min={1}
                              max={31}
                              value={telWorkingDays}
                              onChange={(e) => setTelWorkingDays(Math.max(1, Number(e.target.value) || 1))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-amber-500/40 text-xs font-mono text-white"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Telephony Ingestion Mode */}
                  <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-bold text-white">Ingestion Mode:</span>
                      <p className="text-[11px] text-slate-400">
                        {telMode === 'append'
                          ? 'Safely update matching agent-date records and append new daily rows.'
                          : 'Overwrite all existing records for the dates present in the uploaded sheet.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setTelMode('append')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                          telMode === 'append'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Append Mode
                      </button>
                      {isPrimarySuperAdmin && (
                        <button
                          type="button"
                          onClick={() => setTelMode('replace')}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                            telMode === 'replace'
                              ? 'bg-rose-600 text-white shadow-sm'
                              : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Replace Dates (Super Admin)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      onClick={() => setFile(null)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleConfirmTelephonyImport}
                      disabled={isProcessing}
                      className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm &amp; Ingest Telephony Data</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 2B: DAILY BIOMETRIC / HRMS ATTENDANCE LOG */}
          {/* ==================================================== */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              {!file ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleGenericDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-brand-500 bg-slate-900/40 hover:bg-slate-900/80 rounded-2xl p-10 text-center cursor-pointer transition-all group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleGenericFileChange}
                    className="hidden"
                  />
                  <div className="w-14 h-14 bg-slate-800 group-hover:bg-brand-500/20 text-slate-400 group-hover:text-brand-400 rounded-2xl flex items-center justify-center mx-auto mb-3 transition-colors">
                    <UploadCloud className="w-7 h-7" />
                  </div>
                  <h4 className="text-sm font-bold text-white mb-1">Upload Daily Attendance Report (.xlsx / .csv)</h4>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Parses DD-MM-YYYY dates, applies =TRIM(PROPER()) names, uses Employee Code as Emp ID, excludes Soul (Golpark), and includes only Silpa, Chandrima &amp; Debaroti for Vibrant.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                      <div>
                        <p className="text-xs font-bold text-white">{file.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {attPreview ? `${attPreview.records.length.toLocaleString()} matched attendance rows ready` : 'Parsing...'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => { setFile(null); setAttPreview(null); }}
                      className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
                    >
                      Change File
                    </button>
                  </div>

                  {attPreview && (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                          <div className="text-[10px] text-emerald-300 font-semibold">Matched Rows</div>
                          <div className="text-lg font-bold text-white">{attPreview.records.length}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                          <div className="text-[10px] text-indigo-300 font-semibold">Emp IDs Backfilled</div>
                          <div className="text-lg font-bold text-white">{attPreview.backfillEmpIds.length}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700">
                          <div className="text-[10px] text-slate-300 font-semibold">Soul / Vibrant Extra Skipped</div>
                          <div className="text-lg font-bold text-white">{attPreview.skippedSoul + attPreview.skippedVibrantExtra}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                          <div className="text-[10px] text-amber-300 font-semibold">Unmatched Skipped</div>
                          <div className="text-lg font-bold text-white">{attPreview.skippedUnmatched}</div>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between text-xs">
                        <span className="font-bold text-white">Ingestion Mode:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAttMode('append')}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold ${attMode === 'append' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                          >
                            Append / Upsert
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttMode('replace')}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold ${attMode === 'replace' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                          >
                            Replace Dates
                          </button>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          onClick={onClose}
                          className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleConfirmAttendanceImport}
                          disabled={isProcessing || attPreview.records.length === 0}
                          className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Sync Daily Attendance ({attPreview.records.length})</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 3: QA HISTORICAL AUDITS */}
          {/* ==================================================== */}
          {activeTab === 'qa' && (
            <div className="space-y-4">
              {!file ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleGenericDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-amber-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-900/40 hover:bg-slate-850/60 transition-all group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onChange={handleGenericFileChange}
                    className="hidden"
                  />
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20 group-hover:scale-110 transition-transform">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-white">
                    Drop Historical QA Audit Spreadsheet (.xlsx, .csv)
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Loads audits with all 11 evaluation categories (Introduction, Pricing, GTM Adherence, Softskill, Total Score).
                  </p>
                  <span className="inline-block mt-4 px-4 py-1.5 rounded-xl text-xs font-bold bg-amber-600 text-white shadow-sm">
                    Browse File
                  </span>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* File Info */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <FileSpreadsheet className="w-5 h-5 text-amber-400" />
                      <div>
                        <div className="font-bold text-white">{file.name}</div>
                        <div className="text-slate-400 text-[11px]">
                          {qaRows.length.toLocaleString()} historical QA evaluations parsed
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setFile(null)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    >
                      Change File
                    </button>
                  </div>

                  {/* Auditor Selector (Fallback if sheet has no Auditor column) */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-400 font-semibold">Auditor Name (if not in sheet):</span>
                    <select
                      value={qaAuditorName}
                      onChange={(e) => setQaAuditorName(e.target.value)}
                      className="px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white font-semibold text-xs focus:outline-none focus:border-amber-500"
                    >
                      {Array.from(new Set(['Arindam Mitra', 'Arnab Chakladaar', 'Nabonita Roy', 'Sayan Banik', currentUser?.name].filter(Boolean))).map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Mode Toggle */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400 font-semibold">Ingestion Mode:</span>
                    <button type="button" onClick={() => setQaMode('append')} className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${qaMode === 'append' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400'}`}>Append (Safe)</button>
                    {isPrimarySuperAdmin && (
                      <button type="button" onClick={() => setQaMode('replace')} className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${qaMode === 'replace' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'}`}>Replace All (Super Admin)</button>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      onClick={() => setFile(null)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleConfirmQaImport}
                      disabled={isProcessing}
                      className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 shadow-md shadow-amber-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm &amp; Ingest QA Audits</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 4: DIALER CALL RECORDINGS */}
          {/* ==================================================== */}
          {activeTab === 'dialer' && (
            <div className="space-y-4">
              {!file ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleGenericDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-purple-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-900/40 hover:bg-slate-850/60 transition-all group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx, .xls, .csv, .html"
                    onChange={handleGenericFileChange}
                    className="hidden"
                  />
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/20 group-hover:scale-110 transition-transform">
                    <Headphones className="w-6 h-6" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-white">
                    Drop Dialer Export (.xlsx, .csv, .html)
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Loads Phone No, Duration, Agent ID, Call Date, and Audio Recording links for instant 1-click QA auditing.
                  </p>
                  <span className="inline-block mt-4 px-4 py-1.5 rounded-xl text-xs font-bold bg-purple-600 text-white shadow-sm">
                    Browse File
                  </span>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* File Info */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <FileSpreadsheet className="w-5 h-5 text-purple-400" />
                      <div>
                        <div className="font-bold text-white">{file.name}</div>
                        <div className="text-slate-400 text-[11px]">
                          {dialerRows.length.toLocaleString()} dialer call records parsed
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setFile(null)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    >
                      Change File
                    </button>
                  </div>

                  {/* Auditor Selector (Fallback if sheet has no Auditor column) */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-400 font-semibold">Auditor Name (if not in sheet):</span>
                    <select
                      value={qaAuditorName}
                      onChange={(e) => setQaAuditorName(e.target.value)}
                      className="px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white font-semibold text-xs focus:outline-none focus:border-amber-500"
                    >
                      {Array.from(new Set(['Arindam Mitra', 'Arnab Chakladaar', 'Nabonita Roy', 'Sayan Banik', currentUser?.name].filter(Boolean))).map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Mode Toggle */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400 font-semibold">Ingestion Mode:</span>
                    <button type="button" onClick={() => setDialerMode('append')} className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${dialerMode === 'append' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-400'}`}>Append</button>
                    {isPrimarySuperAdmin && (
                      <button type="button" onClick={() => setDialerMode('replace')} className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${dialerMode === 'replace' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'}`}>Replace Queue (Super Admin)</button>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      onClick={() => setFile(null)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleConfirmDialerImport}
                      disabled={isProcessing}
                      className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 shadow-md shadow-purple-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm &amp; Load Dialer Calls</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          {/* TAB 5: UNIVERSAL APP-WIDE UPLOAD RECORDS & AUDIT TRAIL LOG */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              {!canViewLog ? (
                <div className="p-8 text-center bg-slate-900/60 border border-slate-800 rounded-2xl space-y-2">
                  <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-1" />
                  <h4 className="text-base font-bold text-white">Central Ingestion Ledger Restricted</h4>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Access to the Central Upload Log is restricted to backend team, Senior Managers, and Executive Leadership.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Central Ingestion Ledger &amp; Upload History</span>
                        {isDeveloper ? (
                          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-amber-400" />
                            Developer Edit Mode Active
                          </span>
                        ) : (
                          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                            <Eye className="w-3 h-3 text-emerald-400" />
                            Read-Only Audit Trail (View Only)
                          </span>
                        )}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isDeveloper
                          ? 'Immutable audit record of all dataset uploads. Developer privileges active: edit attributes, prune entries, or insert manual logs.'
                          : 'Immutable audit record of all dataset uploads performed in Century Joy across all operational domains. Access granted to Backend Team, Senior Managers & Executive Leadership.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {/* Search Input */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search file, uploader, ID..."
                          value={historySearch}
                          onChange={(e) => setHistorySearch(e.target.value)}
                          className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg pl-8 pr-3 py-1.5 focus:outline-none placeholder-slate-500 w-44 sm:w-56"
                        />
                      </div>

                      {/* Domain Filter Dropdown */}
                      <select
                        value={historyFilter}
                        onChange={(e) => setHistoryFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none"
                      >
                        <option value="all">All Operational Domains</option>
                        <option value="l2">L2 Financial Approvals</option>
                        <option value="telephony">RM Outbound Telephony</option>
                        <option value="qa">QA Evaluations (7 QC Tools)</option>
                        <option value="dialer">Dialer CDR Audio Stream</option>
                        <option value="governance">User Roster Governance</option>
                      </select>

                      {/* Developer Add Button */}
                      {isDeveloper && (
                        <button
                          type="button"
                          onClick={() => setIsAddingManual(true)}
                          className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg flex items-center gap-1.5 shadow-sm cursor-pointer transition-all shrink-0"
                          title="Developer: Insert manual upload log entry"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Log Entry</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Upload Log Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-800 max-h-[460px] overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0 z-10 bg-slate-900 border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">Upload ID</th>
                          <th className="py-2.5 px-3">Domain</th>
                          <th className="py-2.5 px-3">Ingested File</th>
                          <th className="py-2.5 px-3">Uploaded By (Name &amp; Role)</th>
                          <th className="py-2.5 px-3">Timestamp (IST)</th>
                          <th className="py-2.5 px-3 text-right">Records</th>
                          <th className="py-2.5 px-3">Mode</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                          {isDeveloper && <th className="py-2.5 px-3 text-center">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 font-medium text-slate-200">
                        {(uploadHistory || [])
                          .filter((r) => {
                            const matchesDomain = historyFilter === 'all' || r.domain === historyFilter;
                            if (!matchesDomain) return false;
                            if (!historySearch) return true;
                            const q = historySearch.toLowerCase();
                            return (
                              (r.id && r.id.toLowerCase().includes(q)) ||
                              (r.fileName && r.fileName.toLowerCase().includes(q)) ||
                              (r.uploaderName && r.uploaderName.toLowerCase().includes(q)) ||
                              (r.systemName && r.systemName.toLowerCase().includes(q)) ||
                              (r.uploaderRole && r.uploaderRole.toLowerCase().includes(q))
                            );
                          })
                          .map((rec, rIdx) => (
                            <tr key={rec.id || rIdx} className="hover:bg-slate-800/30 transition-colors">
                              <td className="py-2.5 px-3 font-mono text-purple-400 font-bold">{rec.id}</td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-white">{rec.systemName || rec.domain}</div>
                                <div className="text-[10px] text-slate-500 capitalize">{rec.domain} Domain</div>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-300 max-w-[160px] truncate" title={rec.fileName}>
                                {rec.fileName}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-emerald-300">{rec.uploaderName}</div>
                                <div className="text-[10px] text-slate-400 truncate">{rec.uploaderRole}</div>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-300 whitespace-nowrap">{rec.timestamp}</td>
                              <td className="py-2.5 px-3 font-mono text-right font-bold text-white">
                                {Number(rec.recordsCount || 0).toLocaleString()} {rec.recordsUnit || 'recs'}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-bold px-2 py-0.5 rounded capitalize">
                                  {rec.mode}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                  ● {rec.status || 'VERIFIED'}
                                </span>
                              </td>
                              {isDeveloper && (
                                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setEditingRecord({ ...rec })}
                                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-blue-600/30 text-blue-400 hover:text-blue-300 border border-slate-700 hover:border-blue-500/50 transition-colors cursor-pointer"
                                      title="Edit Record Metadata (Developer only)"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (window.confirm(`Delete upload record ${rec.id} (${rec.fileName})? This action cannot be undone.`)) {
                                          try {
                                            await deleteUploadRecord(rec.id);
                                            setStatusMsg({ type: 'success', text: `Deleted upload record ${rec.id}.` });
                                          } catch (err) {
                                            setStatusMsg({ type: 'error', text: `Delete failed: ${err.message}` });
                                          }
                                        }
                                      }}
                                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-600/30 text-red-400 hover:text-red-300 border border-slate-700 hover:border-red-500/50 transition-colors cursor-pointer"
                                      title="Delete Record (Developer only)"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Developer Inline Edit Dialog */}
                  {isDeveloper && editingRecord && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
                      <div className="bg-[#0f172a] border border-slate-700 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                          <h4 className="text-sm font-bold text-white flex items-center gap-2">
                            <Edit2 className="w-4 h-4 text-blue-400" />
                            <span>Edit Upload Record — {editingRecord.id}</span>
                          </h4>
                          <button
                            type="button"
                            onClick={() => setEditingRecord(null)}
                            className="text-slate-400 hover:text-white p-1"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-3 text-xs">
                          <div>
                            <label className="block text-slate-400 mb-1 font-semibold">Uploader Name</label>
                            <input
                              type="text"
                              value={editingRecord.uploaderName || ''}
                              onChange={(e) => setEditingRecord({ ...editingRecord, uploaderName: e.target.value })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-slate-400 mb-1 font-semibold">Uploader Role</label>
                            <input
                              type="text"
                              value={editingRecord.uploaderRole || ''}
                              onChange={(e) => setEditingRecord({ ...editingRecord, uploaderRole: e.target.value })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-slate-400 mb-1 font-semibold">Ingested File Name</label>
                            <input
                              type="text"
                              value={editingRecord.fileName || ''}
                              onChange={(e) => setEditingRecord({ ...editingRecord, fileName: e.target.value })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-slate-400 mb-1 font-semibold">Records Count</label>
                              <input
                                type="number"
                                value={editingRecord.recordsCount || ''}
                                onChange={(e) => setEditingRecord({ ...editingRecord, recordsCount: Number(e.target.value) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 mb-1 font-semibold">Mode</label>
                              <select
                                value={editingRecord.mode || 'replace'}
                                onChange={(e) => setEditingRecord({ ...editingRecord, mode: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                              >
                                <option value="replace">replace</option>
                                <option value="append">append</option>
                                <option value="patch">patch</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-slate-400 mb-1 font-semibold">Status</label>
                              <select
                                value={editingRecord.status || 'VERIFIED'}
                                onChange={(e) => setEditingRecord({ ...editingRecord, status: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                              >
                                <option value="VERIFIED">VERIFIED</option>
                                <option value="FLAGGED">FLAGGED</option>
                                <option value="AUDITED">AUDITED</option>
                                <option value="ARCHIVED">ARCHIVED</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-slate-400 mb-1 font-semibold">Timestamp (IST)</label>
                              <input
                                type="text"
                                value={editingRecord.timestamp || ''}
                                onChange={(e) => setEditingRecord({ ...editingRecord, timestamp: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() => setEditingRecord(null)}
                            className="px-3 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 rounded-lg"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await updateUploadRecord(editingRecord.id, editingRecord);
                                setEditingRecord(null);
                                setStatusMsg({ type: 'success', text: 'Upload record updated in cloud.' });
                              } catch (err) {
                                setStatusMsg({ type: 'error', text: `Update failed: ${err.message}` });
                              }
                            }}
                            className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-sm flex items-center gap-1.5"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save Changes</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Developer Add Manual Record Dialog */}
                  {isDeveloper && isAddingManual && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
                      <div className="bg-[#0f172a] border border-slate-700 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                          <h4 className="text-sm font-bold text-white flex items-center gap-2">
                            <Plus className="w-4 h-4 text-emerald-400" />
                            <span>Add Manual Ingestion Record (Developer Override)</span>
                          </h4>
                          <button
                            type="button"
                            onClick={() => setIsAddingManual(false)}
                            className="text-slate-400 hover:text-white p-1"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-3 text-xs">
                          <div>
                            <label className="block text-slate-400 mb-1 font-semibold">Domain</label>
                            <select
                              value={manualForm.domain}
                              onChange={(e) => {
                                const d = e.target.value;
                                const s = d === 'l2' ? 'L2 Financial Approvals & Payouts' : d === 'telephony' ? 'RM Outbound Telephony Calling' : d === 'qa' ? 'QA Evaluations (7 QC Tools)' : d === 'dialer' ? 'RM Dialer CDR Audio Stream' : 'User Accounts & Scope Governance';
                                setManualForm({ ...manualForm, domain: d, systemName: s });
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                            >
                              <option value="l2">L2 Financial Approvals</option>
                              <option value="telephony">RM Outbound Telephony</option>
                              <option value="qa">QA Evaluations (7 QC Tools)</option>
                              <option value="dialer">Dialer CDR Audio Stream</option>
                              <option value="governance">User Roster Governance</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-slate-400 mb-1 font-semibold">Ingested File Name</label>
                            <input
                              type="text"
                              placeholder="e.g. Nov26_Final_Approvals.xlsx"
                              value={manualForm.fileName}
                              onChange={(e) => setManualForm({ ...manualForm, fileName: e.target.value })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-slate-400 mb-1 font-semibold">Uploader Name</label>
                              <input
                                type="text"
                                value={manualForm.uploaderName}
                                onChange={(e) => setManualForm({ ...manualForm, uploaderName: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 mb-1 font-semibold">Records Count</label>
                              <input
                                type="number"
                                placeholder="e.g. 326"
                                value={manualForm.recordsCount}
                                onChange={(e) => setManualForm({ ...manualForm, recordsCount: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-slate-400 mb-1 font-semibold">Uploader Role</label>
                            <input
                              type="text"
                              value={manualForm.uploaderRole}
                              onChange={(e) => setManualForm({ ...manualForm, uploaderRole: e.target.value })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() => setIsAddingManual(false)}
                            className="px-3 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 rounded-lg"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!manualForm.fileName) {
                                setStatusMsg({ type: 'error', text: 'Please provide a file name.' });
                                return;
                              }
                              try {
                                await addUploadRecord({
                                  ...manualForm,
                                  recordsCount: Number(manualForm.recordsCount || 0)
                                });
                                setIsAddingManual(false);
                                setStatusMsg({ type: 'success', text: 'Upload log record added to cloud.' });
                              } catch (err) {
                                setStatusMsg({ type: 'error', text: `Failed to add record: ${err.message}` });
                              }
                            }}
                            className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-sm flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Insert Record</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}


        </div>

        {/* Modal Footer Info */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>All ingestions undergo live schema validation &amp; anti-tamper integrity checks</span>
          </div>
          <span>Century Joy v5.0</span>
        </div>

      </div>
    </div>
  );
}
