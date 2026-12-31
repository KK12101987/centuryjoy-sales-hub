import React, { useState, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { useData } from '../../context/DataContext';
import { ROLES, isDeveloperUser } from '../../utils/auth';
import {
  KNOWN_TRAINERS,
  isSundayDate,
  getWeekdayLabel,
  normalizeBatch,
  calcRecordAttendance,
  calcBatchAttendanceSummary,
  parseHistoricalAttendanceFile,
  mergeRecordsIntoBatch,
} from '../../utils/trainingHelpers';
import { canonicalNameKey } from '../../utils/attendanceHelpers';
import {
  Search,
  Plus,
  Users,
  Calendar,
  ClipboardList,
  UserPlus,
  Edit3,
  Trash2,
  Upload,
  Download,
  X,
  Save,
  GraduationCap,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  CalendarDays,
  UserCheck,
} from 'lucide-react';

const STATUS_BADGE = {
  scheduled: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
  ongoing: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Ongoing: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
};

const STATUS_ORDER = { ongoing: 0, Ongoing: 0, scheduled: 1, completed: 2, Completed: 2, cancelled: 3 };

const ATT_PILL = {
  P: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  HD: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  A: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
  WO: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40',
  '': 'bg-slate-100 dark:bg-slate-800/70 text-slate-400 border-slate-300 dark:border-slate-700',
};

const NEXT_ATT_CODE = { '': 'P', P: 'HD', HD: 'A', A: 'WO', WO: '' };

function getLifecycleNameKey(name = '') {
  const c = canonicalNameKey(name);
  if (c === 'shreyadiwanji') return 'sreyadiwanji';
  return c || String(name || '').toLowerCase().trim();
}

export default function TrainingDashboard() {
  const {
    currentUser,
    trainingBatches,
    saveTrainingBatch,
    deleteTrainingBatch,
    syncTrainingBatchToLifecycle,
    inductNewRm,
    updateEmployeeLifecycle,
    deduplicateRmDirectory,
    dailyAttendance,
    openUploadModal,
    rmDirectory,
    hierarchy,
  } = useData();

  const [activeTab, setActiveTab] = useState('batches');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [editingBatchId, setEditingBatchId] = useState(null);
  const [registerBatch, setRegisterBatch] = useState(null);
  const [newDayDate, setNewDayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [traineeToAdd, setTraineeToAdd] = useState('');
  const [savingRegister, setSavingRegister] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [empSearch, setEmpSearch] = useState('');
  const [attDateFilter, setAttDateFilter] = useState('');
  const [attSearch, setAttSearch] = useState('');
  const fileInputRef = useRef(null);

  // Historical upload preview state
  const [importPreview, setImportPreview] = useState(null); // { buffer, fileName, groupBy, mode: 'new'|'merge', mergeBatchId, defaultTrainers }
  const [importing, setImporting] = useState(false);

  // Derive live Teams, Captains, Managers from rmDirectory & hierarchy
  const { teamsList, captainsList, managersList, teamMetaMap } = useMemo(() => {
    const teams = new Set();
    const captains = new Set();
    const managers = new Set();
    const meta = new Map();

    (rmDirectory || []).forEach((r) => {
      const t = String(r.team_name || '').trim();
      const c = String(r.captain_name || '').trim();
      const m = String(r.manager_name || '').trim();
      if (t) teams.add(t);
      if (c) captains.add(c);
      if (m) managers.add(m);
      if (t) {
        const existing = meta.get(t) || { captain: '', manager: '' };
        const isActive = r.status !== 'inactive';
        meta.set(t, {
          captain: (isActive && c) ? c : (existing.captain || c),
          manager: (isActive && m) ? m : (existing.manager || m),
        });
      }
    });

    const tree = hierarchy?.tree || {};
    Object.entries(tree).forEach(([mgr, caps]) => {
      if (mgr) managers.add(mgr);
      if (caps && typeof caps === 'object') {
        Object.keys(caps).forEach((cap) => {
          if (cap) captains.add(cap);
        });
      }
    });

    return {
      teamsList: [...teams].sort(),
      captainsList: [...captains].sort(),
      managersList: [...managers].sort(),
      teamMetaMap: meta,
    };
  }, [rmDirectory, hierarchy]);

  const [batchForm, setBatchForm] = useState({
    batchNo: '',
    batchName: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    trainers: [currentUser?.name || 'Pradip Chakraborty'],
    location: 'CenturyPly HQ - Training Hub',
    capacity: 25,
    topics: 'Product Knowledge, Pitching, CRM',
    status: 'ongoing',
  });

  const [inductForm, setInductForm] = useState(() => ({
    pool: 'Digital Joy',
    rmName: '',
    employeeId: '',
    dialerId: '',
    dialerNumber: '',
    wabaStatus: 'Pending',
    email: '',
    mobile: '',
    teamName: '',
    captainName: '',
    managerName: '',
    joiningDate: new Date().toISOString().slice(0, 10),
  }));

  const [lifecycleForm, setLifecycleForm] = useState({
    rmName: '',
    pool: 'Digital Joy',
    teamName: '',
    captainName: '',
    managerName: '',
    employeeId: '',
    dialerId: '',
    dialerNumber: '',
    mobileNumber: '',
    email: '',
    wabaStatus: 'Pending',
    joiningDate: '',
    leavingDate: '',
  });

  const normalizedBatches = useMemo(
    () => (trainingBatches || []).map(normalizeBatch),
    [trainingBatches]
  );

  // Merged, deduplicated employee list combining rmDirectory with any trainees in trainingBatches missing from rmDirectory
  const lifecycleEmployees = useMemo(() => {
    const byKey = new Map();
    const list = [];

    (rmDirectory || []).forEach((r, idx) => {
      const name = String(r?.rm_name || '').trim();
      if (!name) return;
      const key = getLifecycleNameKey(name);
      if (byKey.has(key)) return;
      const item = {
        ...r,
        _needsLifecycleSync: false,
        _key: `dir:${key}:${idx}`,
      };
      byKey.set(key, item);
      list.push(item);
    });

    const sortedBatches = [...normalizedBatches].sort(
      (a, b) => new Date(b.updatedAt || b.createdAt || b.startDate) - new Date(a.updatedAt || a.createdAt || a.startDate)
    );

    sortedBatches.forEach((batch) => {
      (batch.records || []).forEach((rec) => {
        const name = String(rec?.rmName || '').trim();
        if (!name) return;
        const key = getLifecycleNameKey(name);
        if (byKey.has(key)) {
          const existing = byKey.get(key);
          if (existing._needsLifecycleSync) {
            if (!existing.employee_id && rec.employeeId) existing.employee_id = rec.employeeId;
            if (!existing.team_name && rec.team) existing.team_name = rec.team;
            if (!existing.captain_name && rec.captain) existing.captain_name = rec.captain;
            if (!existing.manager_name && rec.manager) existing.manager_name = rec.manager;
            if (!existing.email && rec.email) existing.email = rec.email;
            if (!existing.mobile_number && rec.mobile) existing.mobile_number = rec.mobile;
            if (!existing.joining_date && rec.joiningDate) existing.joining_date = rec.joiningDate;
          }
          return;
        }
        const isPhys = Boolean(rec.isPhysical) || String(rec.pool || '').toLowerCase().includes('physical');
        const item = {
          rm_name: name,
          employee_id: rec.employeeId || '',
          dialer_id: rec.dialerId || '',
          dialer_number: rec.dialerNumber || '',
          mobile_number: rec.mobile || '',
          email: rec.email || '',
          waba_status: rec.wabaStatus || 'Pending',
          team_name: rec.team || '',
          captain_name: isPhys ? '— (Physical)' : (rec.captain || ''),
          manager_name: rec.manager || '',
          pool: rec.pool || (isPhys ? 'Physical Joy' : 'Digital Joy'),
          isPhysical: isPhys,
          joining_date: rec.joiningDate || '',
          leaving_date: '',
          emp_status: 'ACTIVE',
          _needsLifecycleSync: true,
          _sourceBatchNo: batch.batchNo || batch.batchName || '',
          _key: `trg:${key}:${list.length}`,
        };
        byKey.set(key, item);
        list.push(item);
      });
    });

    return list;
  }, [rmDirectory, normalizedBatches]);

  const inductDuplicateMatch = useMemo(() => {
    const nameKey = inductForm.rmName.trim() ? getLifecycleNameKey(inductForm.rmName) : '';
    const empIdKey = inductForm.employeeId.trim().toLowerCase();
    const mobDigits = inductForm.mobile.replace(/\D/g, '');
    const mob10 = mobDigits.length >= 10 ? mobDigits.slice(-10) : '';
    if (!nameKey && !empIdKey && !mob10) return null;

    return lifecycleEmployees.find((emp) => {
      const eNameKey = getLifecycleNameKey(emp.rm_name);
      const eIdKey = String(emp.employee_id || '').trim().toLowerCase();
      const eMobDigits = String(emp.mobile_number || '').replace(/\D/g, '');
      const eMob10 = eMobDigits.length >= 10 ? eMobDigits.slice(-10) : '';
      return (
        (nameKey && eNameKey && eNameKey === nameKey) ||
        (empIdKey && eIdKey && eIdKey === empIdKey) ||
        (mob10 && eMob10 && eMob10 === mob10)
      );
    }) || null;
  }, [inductForm.rmName, inductForm.employeeId, inductForm.mobile, lifecycleEmployees]);

  const previewBatchNo = useMemo(() => {
    const ym = (batchForm.startDate || new Date().toISOString().slice(0, 10)).slice(0, 7).replace('-', '');
    const prefix = `CJ-TRG-${ym}-`;
    const seqs = normalizedBatches
      .map((b) => String(b.batchNo || ''))
      .filter((n) => n.startsWith(prefix))
      .map((n) => parseInt(n.slice(prefix.length), 10))
      .filter((n) => !isNaN(n));
    const next = seqs.length > 0 ? Math.max(...seqs) + 1 : 1;
    return `${prefix}${String(next).padStart(2, '0')}`;
  }, [normalizedBatches, batchForm.startDate]);

  const filteredBatches = useMemo(() => {
    return normalizedBatches
      .filter((b) => {
        if (filterStatus !== 'all' && b.status.toLowerCase() !== filterStatus.toLowerCase()) {
          return false;
        }
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          return (
            b.batchName.toLowerCase().includes(q) ||
            b.batchNo.toLowerCase().includes(q) ||
            b.trainerName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const orderDiff = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
        if (orderDiff !== 0) return orderDiff;
        return new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate);
      });
  }, [normalizedBatches, filterStatus, searchQuery]);

  const duplicateDirCount = useMemo(() => {
    const seenNames = new Set();
    const seenMobs = new Set();
    let dups = 0;
    for (const r of rmDirectory || []) {
      const k = String(r?.rm_name || '').trim().toLowerCase();
      const mDigits = String(r?.mobile_number || '').replace(/\D/g, '');
      const m = mDigits.length >= 10 ? mDigits.slice(-10) : '';
      if (!k && !m) continue;
      if ((k && seenNames.has(k)) || (m && seenMobs.has(m))) {
        dups += 1;
      } else {
        if (k) seenNames.add(k);
        if (m) seenMobs.add(m);
      }
    }
    return dups;
  }, [rmDirectory]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.toLowerCase().trim();
    return lifecycleEmployees.filter((r) => {
      if (!q) return true;
      return (
        String(r.rm_name || '').toLowerCase().includes(q) ||
        String(r.employee_id || '').toLowerCase().includes(q) ||
        String(r.dialer_id || '').toLowerCase().includes(q) ||
        String(r.dialer_number || '').toLowerCase().includes(q) ||
        String(r.mobile_number || '').toLowerCase().includes(q) ||
        String(r.team_name || '').toLowerCase().includes(q) ||
        String(r.captain_name || '').toLowerCase().includes(q) ||
        String(r.manager_name || '').toLowerCase().includes(q) ||
        String(r.email || '').toLowerCase().includes(q)
      );
    });
  }, [lifecycleEmployees, empSearch]);

  const emailLower = (currentUser?.email || '').toLowerCase().trim();
  const isHRTrainer = currentUser?.role === ROLES.HR_TRAINER;
  const isTrainer = currentUser?.role === ROLES.TRAINER || Boolean(currentUser?.canConductTraining) || emailLower === 'arindam.centuryply@gmail.com';
  const isAdmin = currentUser?.role === ROLES.ADMIN || isDeveloperUser(currentUser);
  const canTrain = isHRTrainer || isTrainer || isAdmin;
  const canManageHr = isHRTrainer || isAdmin;
  // Sync to Lifecycle requires HR_TRAINER or ADMIN role (per backend RBAC in mutate.js:training_batch_sync_to_lifecycle)
  const canSyncToLifecycle = isHRTrainer || isAdmin;

  if (!canTrain) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center space-y-4 max-w-md">
          <GraduationCap className="w-16 h-16 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Access Restricted</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            The HR &amp; Training module is only accessible to authorized Trainers, HR / Trainer, and Super Admins.
          </p>
        </div>
      </div>
    );
  }

  const toggleTrainerInForm = (trainer) => {
    setBatchForm((prev) => {
      const exists = prev.trainers.includes(trainer);
      const next = exists ? prev.trainers.filter((t) => t !== trainer) : [...prev.trainers, trainer];
      return { ...prev, trainers: next.length > 0 ? next : [trainer] };
    });
  };

  const openNewBatchModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    setEditingBatchId(null);
    setBatchForm({
      batchNo: '',
      batchName: '',
      startDate: today,
      endDate: today,
      trainers: [currentUser?.name || 'Pradip Chakraborty'],
      location: 'CenturyPly HQ - Training Hub',
      capacity: 25,
      topics: 'Product Knowledge, Pitching, CRM',
      status: 'ongoing',
    });
    setShowBatchModal(true);
  };

  const openEditBatchModal = (batch) => {
    setEditingBatchId(batch.id);
    setBatchForm({
      batchNo: batch.batchNo,
      batchName: batch.batchName,
      startDate: batch.startDate,
      endDate: batch.endDate || batch.startDate,
      trainers: batch.trainers?.length ? batch.trainers : [currentUser?.name || 'Pradip Chakraborty'],
      location: batch.location || '',
      capacity: batch.capacity || 25,
      topics: batch.topics || '',
      status: batch.status || 'ongoing',
    });
    setShowBatchModal(true);
  };

  const handleSaveBatchMeta = async () => {
    if (!batchForm.batchName.trim() || !batchForm.startDate) {
      setFeedback({ type: 'error', text: 'Batch Name and Start Date are required.' });
      return;
    }
    const existing = normalizedBatches.find((b) => b.id === editingBatchId);
    const defaultDayTrainer = batchForm.trainers[0] || currentUser?.name || 'Pradip Chakraborty';
    const dayTrainers = existing?.dayTrainers ? { ...existing.dayTrainers } : { [batchForm.startDate]: defaultDayTrainer };
    const payload = {
      ...(existing || {}),
      id: editingBatchId || undefined,
      batchNo: editingBatchId ? batchForm.batchNo : '',
      batchName: batchForm.batchName.trim(),
      topic: batchForm.batchName.trim(),
      startDate: batchForm.startDate,
      endDate: batchForm.endDate || batchForm.startDate,
      trainers: batchForm.trainers,
      trainerName: batchForm.trainers.join(', '),
      dayTrainers,
      location: batchForm.location,
      capacity: Number(batchForm.capacity) || 0,
      topics: batchForm.topics,
      status: batchForm.status,
      days: existing?.days?.length ? existing.days : [batchForm.startDate],
      records: existing?.records || [],
    };
    try {
      const saved = await saveTrainingBatch(payload);
      setShowBatchModal(false);
      setEditingBatchId(null);
      setFeedback({ type: 'success', text: `Saved batch ${saved?.batchNo || ''} successfully.` });
      if (!existing && saved) {
        setRegisterBatch(normalizeBatch(saved));
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to save training batch.' });
    }
  };

  const handleDeleteBatch = async (batchId) => {
    if (!confirm('Are you sure you want to delete this training batch?')) return;
    try {
      await deleteTrainingBatch(batchId);
      if (registerBatch?.id === batchId) setRegisterBatch(null);
      setFeedback({ type: 'success', text: 'Training batch deleted.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to delete batch.' });
    }
  };

  const [syncingBatchId, setSyncingBatchId] = useState(null);

  const handleSyncTraineesToLifecycle = async (batch) => {
    if (!syncTrainingBatchToLifecycle) return;
    if (!confirm(`Sync all trainees from "${batch.batchNo} - ${batch.batchName}" to Employee Lifecycle?`)) return;
    const records = batch.records || [];
    const traineeCount = (records.filter((r) => r.rmName) || []).length;
    if (!confirm(`This will create user accounts for trainees not yet in the Master Roster.\n${traineeCount} trainee(s) found.\nProceed?`)) return;
    try {
      setSyncingBatchId(batch.id);
      const res = await syncTrainingBatchToLifecycle(batch.id);
      const syncedCount = res.syncedCount || 0;
      const usersCreated = res.userAccountsCreated || 0;
      if (syncedCount > 0) {
        setFeedback({ 
          type: 'success', 
          text: `Synced ${syncedCount} trainee(s) to Employee Lifecycle. Created ${usersCreated} user accounts.`,
          duration: 8000 
        });
      } else {
        setFeedback({ 
          type: 'success', 
          text: 'All trainees already synced to Employee Lifecycle.',
          duration: 6000 
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to sync trainees.' });
    } finally {
      setSyncingBatchId(null);
    }
  };

  const handleAddTrainingDay = () => {
    if (!registerBatch || !newDayDate) return;
    if (registerBatch.days.includes(newDayDate)) return;
    const isSun = isSundayDate(newDayDate);
    const myName = currentUser?.name || registerBatch.trainers?.[0] || 'Pradip Chakraborty';
    setRegisterBatch((prev) => ({
      ...prev,
      days: [...prev.days, newDayDate].sort(),
      trainers: isSun ? prev.trainers : (prev.trainers.includes(myName) ? prev.trainers : [...prev.trainers, myName]),
      dayTrainers: isSun ? prev.dayTrainers : { ...prev.dayTrainers, [newDayDate]: myName },
      records: isSun
        ? prev.records.map((rec) => ({
            ...rec,
            attendanceByDate: { ...rec.attendanceByDate, [newDayDate]: rec.attendanceByDate?.[newDayDate] || 'WO' },
          }))
        : prev.records,
    }));
  };

  const handleRemoveTrainingDay = (dateToRemove) => {
    setRegisterBatch((prev) => {
      if (!prev || prev.days.length <= 1) return prev;
      const nextDayTrainers = { ...prev.dayTrainers };
      delete nextDayTrainers[dateToRemove];
      return {
        ...prev,
        days: prev.days.filter((d) => d !== dateToRemove),
        dayTrainers: nextDayTrainers,
      };
    });
  };

  const handleDayTrainerChange = (date, trainerName) => {
    setRegisterBatch((prev) => {
      if (!prev) return prev;
      const nextTrainers = trainerName && !prev.trainers.includes(trainerName)
        ? [...prev.trainers, trainerName]
        : prev.trainers;
      return {
        ...prev,
        trainers: nextTrainers,
        dayTrainers: { ...prev.dayTrainers, [date]: trainerName },
      };
    });
  };

  const handleAddTraineeToRegister = () => {
    if (!registerBatch || !traineeToAdd) return;
    const rm = (rmDirectory || []).find((r) => r.rm_name === traineeToAdd);
    if (!rm) return;
    if (registerBatch.records.some((r) => getLifecycleNameKey(r.rmName) === getLifecycleNameKey(rm.rm_name))) {
      return;
    }
    const isPhys = Boolean(rm.isPhysical) || String(rm.pool || '').toLowerCase().includes('physical');
    setRegisterBatch((prev) => ({
      ...prev,
      records: [
        ...prev.records,
        {
          rmName: rm.rm_name,
          employeeId: rm.employee_id || '',
          team: rm.team_name || '',
          captain: rm.captain_name || '',
          manager: rm.manager_name || '',
          pool: rm.pool || (isPhys ? 'Physical Joy' : 'Digital Joy'),
          isPhysical: isPhys,
          email: rm.email || '',
          mobile: rm.mobile_number || '',
          joiningDate: rm.joining_date || '',
          attendanceByDate: {},
        },
      ],
    }));
    setTraineeToAdd('');
  };

  const handleToggleCell = (rmName, date) => {
    const myName = currentUser?.name || '';
    setRegisterBatch((prev) => {
      if (!prev) return prev;
      const nextDayTrainers = { ...prev.dayTrainers };
      if (!nextDayTrainers[date] && myName) {
        nextDayTrainers[date] = myName;
      }
      const nextTrainers = myName && !prev.trainers.includes(myName)
        ? [...prev.trainers, myName]
        : prev.trainers;
      return {
        ...prev,
        trainers: nextTrainers,
        dayTrainers: nextDayTrainers,
        records: prev.records.map((rec) => {
          if (rec.rmName !== rmName) return rec;
          const current = rec.attendanceByDate?.[date] || '';
          const next = NEXT_ATT_CODE[current] ?? 'P';
          return {
            ...rec,
            attendanceByDate: { ...rec.attendanceByDate, [date]: next },
          };
        }),
      };
    });
  };

  const handleMarkAllForDay = (date, code) => {
    setRegisterBatch((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        records: prev.records.map((rec) => ({
          ...rec,
          attendanceByDate: { ...rec.attendanceByDate, [date]: code },
        })),
      };
    });
  };

  const handleSaveRegister = async () => {
    if (!registerBatch) return;
    setSavingRegister(true);
    try {
      const saved = await saveTrainingBatch({
        ...registerBatch,
        trainerName: registerBatch.trainers.join(', '),
        endDate: registerBatch.days[registerBatch.days.length - 1] || registerBatch.startDate,
      });
      setRegisterBatch(normalizeBatch(saved));
      setFeedback({ type: 'success', text: `Per-day attendance saved for ${saved.batchNo}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to save attendance.' });
    } finally {
      setSavingRegister(false);
    }
  };

  const handleHistoricalFilePick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const baseTitle = file.name.replace(/\.(xlsx|xls|csv)$/i, '').trim();
      const parsed = parseHistoricalAttendanceFile(buffer, rmDirectory, 'topic', baseTitle);
      setImportPreview({
        buffer,
        fileName: file.name,
        baseTitle,
        groupBy: 'topic',
        mode: 'new',
        mergeBatchId: normalizedBatches[0]?.id || '',
        defaultTrainers: [currentUser?.name || 'Pradip Chakraborty'],
        parsed,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to parse attendance file.' });
    }
  };

  const handlePreviewGroupByChange = (groupBy) => {
    if (!importPreview) return;
    try {
      const parsed = parseHistoricalAttendanceFile(importPreview.buffer, rmDirectory, groupBy, importPreview.baseTitle || '');
      setImportPreview((prev) => ({ ...prev, groupBy, parsed }));
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to regroup file.' });
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview?.parsed) return;
    setImporting(true);
    try {
      const { parsed, mode, mergeBatchId, defaultTrainers } = importPreview;
      if (mode === 'merge' && mergeBatchId) {
        const target = normalizedBatches.find((b) => String(b.id) === String(mergeBatchId));
        if (!target) throw new Error('Selected target batch not found.');
        const combined = parsed.batches.reduce(
          (acc, grp) => mergeRecordsIntoBatch(acc, grp, defaultTrainers[0] || currentUser?.name),
          target
        );
        const saved = await saveTrainingBatch({
          ...combined,
          trainerName: combined.trainers.join(', '),
        });
        setRegisterBatch(normalizeBatch(saved));
        setFeedback({ type: 'success', text: `Merged ${parsed.batches.length} sheet group(s) into ${saved.batchNo}.` });
      } else {
        let lastSaved = null;
        for (const grp of parsed.batches) {
          const trainers = grp.trainers?.length ? grp.trainers : defaultTrainers;
          lastSaved = await saveTrainingBatch({
            batchName: grp.batchName,
            topic: grp.batchName,
            startDate: grp.startDate,
            endDate: grp.endDate,
            trainers,
            trainerName: trainers.join(', '),
            dayTrainers: grp.dayTrainers,
            status: 'completed',
            isHistorical: true,
            days: grp.days,
            records: grp.records,
          });
        }
        if (lastSaved) setRegisterBatch(normalizeBatch(lastSaved));
        setFeedback({
          type: 'success',
          text: `Imported ${parsed.batches.length} historical batch(es) with auto-assigned batch numbers.`,
        });
      }
      setImportPreview(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to import training attendance.' });
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadTemplate = () => {
    const today = new Date().toISOString().slice(0, 10);
    const sample = [
      {
        'Batch Name': 'Dec Induction Batch',
        'Trainer': currentUser?.name || 'Pradip Chakraborty',
        'Employee ID': 'EMP-1001',
        'RM Name': rmDirectory?.[0]?.rm_name || 'Sample RM',
        'Team': rmDirectory?.[0]?.team_name || 'Unity-I',
        [today]: 'P',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TrainingAttendance');
    XLSX.writeFile(wb, 'Training_Attendance_Template.xlsx');
  };

  const handleTeamChangeInInduct = (team) => {
    const meta = teamMetaMap.get(team);
    setInductForm((prev) => ({
      ...prev,
      teamName: team,
      captainName: meta?.captain || '',
      managerName: meta?.manager || '',
    }));
  };

  const handleInductRM = async () => {
    const isPhysical = inductForm.pool === 'Physical Joy';
    if (
      !inductForm.rmName.trim() ||
      !inductForm.employeeId.trim() ||
      !inductForm.joiningDate ||
      (!isPhysical && !inductForm.email.trim()) ||
      !inductForm.mobile.trim() ||
      (!isPhysical && (!inductForm.teamName || !inductForm.captainName)) ||
      !inductForm.managerName
    ) {
      setFeedback({
        type: 'error',
        text: isPhysical
          ? 'RM Name, Employee ID, Joining Date, Mobile, and Senior Manager are mandatory for Physical Joy.'
          : 'RM Name, Employee ID, Joining Date, Official Email, Mobile, Team, Captain, and Senior Manager are mandatory. (Dialer ID, Soft Phone, and WABA are optional)',
      });
      return;
    }
    try {
      const resolvedTeam = isPhysical ? `${inductForm.managerName} - Physical Team` : inductForm.teamName;
      const res = await inductNewRm({
        pool: inductForm.pool,
        isPhysical,
        skipUserAccount: isPhysical,
        rm_name: inductForm.rmName.trim(),
        employee_id: inductForm.employeeId.trim(),
        dialer_id: isPhysical ? '' : inductForm.dialerId.trim(),
        dialer_number: isPhysical ? '' : inductForm.dialerNumber.trim(),
        waba_status: isPhysical ? 'Pending' : (inductForm.wabaStatus || 'Pending'),
        email: inductForm.email.trim(),
        mobile_number: inductForm.mobile.trim(),
        team_name: resolvedTeam,
        captain_name: isPhysical ? '— (Physical)' : inductForm.captainName,
        manager_name: inductForm.managerName,
        joining_date: inductForm.joiningDate,
      });
      setFeedback({
        type: 'success',
        text: isPhysical
          ? `Inducted Physical RM ${inductForm.rmName.trim()} (${resolvedTeam}) without creating a login account.`
          : `Inducted ${inductForm.rmName.trim()} successfully! Temporary login password: ${res?.temporaryPassword || 'generated'}`,
      });
      if (registerBatch && Array.isArray(res?.trainingBatches)) {
        const updated = res.trainingBatches.find(
          (b) => (b.id && b.id === registerBatch.id) || (b.batchNo && b.batchNo === registerBatch.batchNo)
        );
        if (updated) setRegisterBatch(normalizeBatch(updated));
      }
      setInductForm({
        pool: 'Digital Joy',
        rmName: '',
        employeeId: '',
        dialerId: '',
        dialerNumber: '',
        wabaStatus: 'Pending',
        email: '',
        mobile: '',
        teamName: '',
        captainName: '',
        managerName: '',
        joiningDate: new Date().toISOString().slice(0, 10),
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to induct RM.' });
    }
  };

  const selectEmployeeForLifecycle = (rmName) => {
    const emp = lifecycleEmployees.find(
      (r) => r.rm_name === rmName || (rmName && getLifecycleNameKey(r.rm_name) === getLifecycleNameKey(rmName))
    );
    if (!emp) {
      setLifecycleForm({
        rmName: '',
        pool: 'Digital Joy',
        teamName: '',
        captainName: '',
        managerName: '',
        employeeId: '',
        dialerId: '',
        dialerNumber: '',
        mobileNumber: '',
        email: '',
        wabaStatus: 'Pending',
        joiningDate: '',
        leavingDate: '',
      });
      return;
    }
    const isPhys = Boolean(emp.isPhysical) || String(emp.pool || '').toLowerCase().includes('physical');
    setLifecycleForm({
      rmName: emp.rm_name,
      pool: emp.pool || (isPhys ? 'Physical Joy' : 'Digital Joy'),
      teamName: emp.team_name || '',
      captainName: isPhys ? '— (Physical)' : (emp.captain_name || ''),
      managerName: emp.manager_name || '',
      employeeId: emp.employee_id || '',
      dialerId: emp.dialer_id || '',
      dialerNumber: emp.dialer_number || '',
      mobileNumber: emp.mobile_number || '',
      email: emp.email || '',
      wabaStatus: emp.waba_status || 'Pending',
      joiningDate: emp.joining_date || '',
      leavingDate: emp.leaving_date || '',
    });
  };

  const handleTeamChangeInLifecycle = (team) => {
    const meta = teamMetaMap.get(team);
    setLifecycleForm((prev) => ({
      ...prev,
      teamName: team,
      captainName: meta?.captain || prev.captainName || '',
      managerName: meta?.manager || prev.managerName || '',
    }));
  };

  const handleUpdateLifecycle = async () => {
    if (!lifecycleForm.rmName) {
      setFeedback({ type: 'error', text: 'Please select an employee first.' });
      return;
    }
    const isPhysical = lifecycleForm.pool === 'Physical Joy';
    const resolvedTeam = isPhysical
      ? (lifecycleForm.managerName ? `${lifecycleForm.managerName} - Physical Team` : (lifecycleForm.teamName || 'Physical Team'))
      : lifecycleForm.teamName;
    const resolvedCaptain = isPhysical ? '— (Physical)' : lifecycleForm.captainName;
    try {
      const res = await updateEmployeeLifecycle({
        rm_name: lifecycleForm.rmName,
        pool: lifecycleForm.pool || 'Digital Joy',
        isPhysical,
        team_name: resolvedTeam,
        captain_name: resolvedCaptain,
        manager_name: lifecycleForm.managerName,
        employee_id: lifecycleForm.employeeId.trim(),
        dialer_id: isPhysical ? '' : lifecycleForm.dialerId.trim(),
        dialer_number: isPhysical ? '' : lifecycleForm.dialerNumber.trim(),
        mobile_number: lifecycleForm.mobileNumber.trim(),
        email: lifecycleForm.email.trim(),
        waba_status: lifecycleForm.wabaStatus || 'Pending',
        joining_date: lifecycleForm.joiningDate,
        leaving_date: lifecycleForm.leavingDate,
      });
      if (registerBatch && Array.isArray(res?.trainingBatches)) {
        const updated = res.trainingBatches.find(
          (b) => (b.id && b.id === registerBatch.id) || (b.batchNo && b.batchNo === registerBatch.batchNo)
        );
        if (updated) setRegisterBatch(normalizeBatch(updated));
      }
      setFeedback({ type: 'success', text: `Updated lifecycle details for ${lifecycleForm.rmName}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to update employee lifecycle.' });
    }
  };

  const visibleTabs = [
    { key: 'batches', label: 'Training Attendance & Batches', icon: ClipboardList },
    { key: 'floor-attendance', label: 'Daily Floor Attendance', icon: Calendar },
    ...(canManageHr
      ? [
          { key: 'rm-induction', label: 'Induct New RM', icon: UserPlus },
          { key: 'employee-lifecycle', label: 'Employee Lifecycle', icon: Users },
        ]
      : []),
  ];

  const effectiveTab = visibleTabs.some((t) => t.key === activeTab) ? activeTab : 'batches';

  return (
    <div className="flex-1 w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="p-3 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800">
            <GraduationCap className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">HR &amp; Training Hub</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ongoing, scheduled &amp; historical training attendance (multi-trainer){canManageHr ? ', RM induction & lifecycle tracker' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleHistoricalFilePick} className="hidden" />
          <button onClick={handleDownloadTemplate} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-xs flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            <span>Template</span>
          </button>
          <button onClick={() => fileInputRef.current?.click()} className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Attendance (.xlsx/.csv)</span>
          </button>
          <button onClick={openNewBatchModal} className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            <span>New Batch</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
          feedback.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
        }`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/50 rounded-xl p-1 border border-slate-200 dark:border-slate-700 w-fit">
        {visibleTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              effectiveTab === tab.key
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        {/* TAB 1: TRAINING BATCHES & PER-DAY ATTENDANCE */}
        {effectiveTab === 'batches' && (
          <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by batch #, name, or trainer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                <option value="all">All Statuses</option>
                <option value="ongoing">Ongoing (Current)</option>
                <option value="scheduled">Scheduled (Future)</option>
                <option value="completed">Completed / Historical</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
                    <th className="px-2.5 py-2.5">Batch #</th>
                    <th className="px-2.5 py-2.5">Batch Name / Topic</th>
                    <th className="px-2.5 py-2.5">Dates</th>
                    <th className="px-2.5 py-2.5">Co-Trainers</th>
                    <th className="px-2.5 py-2.5">Days / Trainees</th>
                    <th className="px-2.5 py-2.5">Avg Attendance</th>
                    <th className="px-2.5 py-2.5">Status</th>
                    <th className="px-2.5 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredBatches.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                        No training batches yet. Click <strong>New Batch</strong> or <strong>Upload Attendance (.xlsx/.csv)</strong>.
                      </td>
                    </tr>
                  ) : (
                    filteredBatches.map((batch) => {
                      const summary = calcBatchAttendanceSummary(batch);
                      const isSelected = registerBatch?.id === batch.id;
                      return (
                        <tr key={batch.id} className={`transition-colors ${isSelected ? 'bg-orange-50/60 dark:bg-orange-950/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
                          <td className="px-2.5 py-2.5 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                            <div>{batch.batchNo}</div>
                            {batch.isHistorical && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.2 text-[9px] rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-sans">
                                Historical
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 font-semibold text-slate-900 dark:text-white">{batch.batchName}</td>
                          <td className="px-2.5 py-2.5 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {batch.startDate} → {batch.endDate}
                          </td>
                          <td className="px-2.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                            {batch.trainers?.length ? (
                              <div className="flex flex-wrap gap-1">
                                {batch.trainers.map((t) => (
                                  <span key={t} className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-medium">
                                    {t}
                                  </span>
                                ))}
                              </div>
                            ) : '—'}
                          </td>
                          <td className="px-2.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {summary.dayCount} {summary.dayCount === 1 ? 'Day' : 'Days'} · {summary.traineeCount} RMs
                          </td>
                          <td className="px-2.5 py-2.5">
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{summary.avgPct}%</span>
                          </td>
                          <td className="px-2.5 py-2.5">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold capitalize ${STATUS_BADGE[batch.status] || STATUS_BADGE.ongoing}`}>
                              {batch.status}
                            </span>
                          </td>
                          <td className="px-2.5 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setRegisterBatch(normalizeBatch(batch))}
                                className="px-2.5 py-1 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 text-orange-700 dark:text-orange-300 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <CalendarDays className="w-3.5 h-3.5" />
                                <span>Per-Day Register</span>
                              </button>
                              <button
                                onClick={() => handleSyncTraineesToLifecycle(batch)}
                                disabled={!canSyncToLifecycle || syncingBatchId === batch.id}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                                  canSyncToLifecycle
                                    ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed'
                                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                }`}
                                title={canSyncToLifecycle ? 'Sync Trainees to Employee Lifecycle' : 'Only HR / Trainer or Super Admin can sync to Employee Lifecycle'}
                              >
                                <UserCheck className={`w-3.5 h-3.5 ${syncingBatchId === batch.id ? 'animate-spin' : ''}`} />
                                <span>{syncingBatchId === batch.id ? 'Syncing...' : (canSyncToLifecycle ? 'Sync to Lifecycle' : 'Locked')}</span>
                              </button>
                              <button onClick={() => openEditBatchModal(batch)} className="p-1.5 text-slate-500 hover:text-orange-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Edit Batch">
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => handleDeleteBatch(batch.id)} className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Delete Batch">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* PER-DAY ATTENDANCE REGISTER PANEL */}
            {registerBatch && (
              <div className="mt-6 border border-orange-200 dark:border-orange-900/50 rounded-2xl bg-slate-50/70 dark:bg-slate-900/60 p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                        {registerBatch.batchNo}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {registerBatch.batchName} — Per-Day Attendance Register
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Click any cell to cycle <strong>P</strong> → <strong>HD</strong> → <strong>A</strong> → <strong>—</strong>. Use the trainer dropdown under each day to tag who conducted that day&apos;s session.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1">
                      <input type="date" value={newDayDate} onChange={(e) => setNewDayDate(e.target.value)} className="text-xs bg-transparent focus:outline-none" />
                      <button onClick={handleAddTrainingDay} className="px-2 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer">
                        + Add Day
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1">
                      <select value={traineeToAdd} onChange={(e) => setTraineeToAdd(e.target.value)} className="text-xs bg-transparent focus:outline-none max-w-[180px]">
                        <option value="">Select RM to add...</option>
                        {(rmDirectory || [])
                          .filter((r) => !registerBatch.records.some((rec) => getLifecycleNameKey(rec.rmName) === getLifecycleNameKey(r.rm_name)))
                          .map((r) => (
                            <option key={r.rm_name} value={r.rm_name}>
                              {r.rm_name} ({r.team_name})
                            </option>
                          ))}
                      </select>
                      <button onClick={handleAddTraineeToRegister} className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                        + Add RM
                      </button>
                    </div>

                    <button
                      onClick={handleSaveRegister}
                      disabled={savingRegister}
                      className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingRegister ? 'Saving...' : 'Save Attendance'}</span>
                    </button>
                    <button onClick={() => setRegisterBatch(null)} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1320]">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <th className="px-3 py-2.5 text-left font-bold sticky left-0 bg-slate-100 dark:bg-slate-900">RM Name</th>
                        <th className="px-3 py-2.5 text-left font-semibold">Emp ID</th>
                        <th className="px-3 py-2.5 text-left font-semibold">Team</th>
                        {registerBatch.days.map((d, idx) => {
                          const isSun = isSundayDate(d);
                          const wk = getWeekdayLabel(d);
                          return (
                          <th key={d} className={`px-2.5 py-2 text-center font-semibold whitespace-nowrap min-w-[116px] ${isSun ? 'bg-sky-50/80 dark:bg-sky-950/30' : ''}`}>
                            <div className="flex items-center justify-center gap-1">
                              <span>Day {idx + 1}{wk ? ` · ${wk}` : ''}</span>
                              {registerBatch.days.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveTrainingDay(d)}
                                  className="text-slate-400 hover:text-rose-500 text-[10px] leading-none px-1 cursor-pointer"
                                  title={`Remove ${d}`}
                                >
                                  ×
                                </button>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">{d}</div>
                            {isSun ? (
                              <div className="mt-1 inline-block px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                                SUN • Week Off
                              </div>
                            ) : (
                              <div className="mt-1 flex flex-col items-center gap-1">
                                <select
                                  value={registerBatch.dayTrainers?.[d] || ''}
                                  onChange={(e) => handleDayTrainerChange(d, e.target.value)}
                                  className="w-full px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-medium"
                                >
                                  <option value="">Trainer...</option>
                                  {[...new Set([...KNOWN_TRAINERS, ...(registerBatch.trainers || [])])].map((t) => (
                                    <option key={t} value={t}>{t.split(' ')[0]}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleMarkAllForDay(d, 'P')}
                                  className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                                >
                                  All P
                                </button>
                              </div>
                            )}
                          </th>
                          );
                        })}
                        <th className="px-3 py-2.5 text-center font-bold">Days Attended</th>
                        <th className="px-3 py-2.5 text-center font-bold">Attendance %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {registerBatch.records.length === 0 ? (
                        <tr>
                          <td colSpan={5 + registerBatch.days.length} className="px-4 py-8 text-center text-slate-500">
                            No trainees added yet. Use <strong>+ Add RM</strong> above to add trainees to this batch.
                          </td>
                        </tr>
                      ) : (
                        registerBatch.records.map((rec) => {
                          const stats = calcRecordAttendance(rec, registerBatch.days);
                          return (
                            <tr key={rec.rmName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                              <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white sticky left-0 bg-white dark:bg-[#0e1320]">
                                {rec.rmName}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-500">{rec.employeeId || '—'}</td>
                              <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">{rec.team || '—'}</td>
                              {registerBatch.days.map((d) => {
                                const code = rec.attendanceByDate?.[d] || '';
                                return (
                                  <td key={d} className="px-2 py-2 text-center">
                                    <button
                                      onClick={() => handleToggleCell(rec.rmName, d)}
                                      className={`w-9 h-7 rounded-lg border font-bold text-[11px] transition-all cursor-pointer ${ATT_PILL[code] || ATT_PILL['']}`}
                                    >
                                      {code || '—'}
                                    </button>
                                  </td>
                                );
                              })}
                              <td className="px-3 py-2.5 text-center font-bold text-slate-800 dark:text-slate-200">
                                {stats.attendedDays} / {stats.totalDays}
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <span className={`px-2 py-0.5 rounded-full font-bold ${
                                  stats.pct >= 80
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : stats.pct >= 50
                                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                }`}>
                                  {stats.pct}%
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: INDUCT NEW RM (PRADIP & SUPER ADMIN ONLY) */}
        {effectiveTab === 'rm-induction' && canManageHr && (
          <div className="p-6 space-y-6 max-w-2xl mx-auto">
            <div className="text-center">
              <UserPlus className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Induct Newly Joined RM</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Creates RM user account, updates hierarchy &amp; directory. Dialer ID, Soft Phone No., and WABA are optional.
              </p>
            </div>

            {inductDuplicateMatch && (
              <div className="p-3.5 rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      Existing {inductDuplicateMatch._needsLifecycleSync ? 'Training Batch Trainee' : 'Directory Employee'} Detected:{' '}
                      {inductDuplicateMatch.rm_name}
                      {inductDuplicateMatch.employee_id ? ` (${inductDuplicateMatch.employee_id})` : ''}
                    </span>
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-200/90">
                    Team: <strong>{inductDuplicateMatch.team_name || 'Unassigned'}</strong>
                    {inductDuplicateMatch._needsLifecycleSync && inductDuplicateMatch._sourceBatchNo
                      ? ` · Tracked in ${inductDuplicateMatch._sourceBatchNo} (Needs Lifecycle Sync)`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setActiveTab('employee-lifecycle');
                    selectEmployeeForLifecycle(inductDuplicateMatch.rm_name);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs whitespace-nowrap cursor-pointer shadow-sm"
                >
                  Load in Employee Lifecycle to Update / Assign Team
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Pool *</label>
                <div className="flex flex-wrap items-center gap-2">
                  {['Digital Joy', 'Physical Joy'].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setInductForm((prev) => ({
                        ...prev,
                        pool: p,
                        teamName: p === 'Physical Joy' ? (prev.managerName ? `${prev.managerName} - Physical Team` : 'Physical Team') : '',
                        captainName: p === 'Physical Joy' ? '— (Physical)' : '',
                      }))}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        inductForm.pool === p
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  {inductForm.pool === 'Physical Joy' && (
                    <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      Physical Team — No Team Captain or Portal Login Account required (L2 Financial Reconciliation only).
                    </span>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">RM Full Name *</label>
                <input type="text" value={inductForm.rmName} onChange={(e) => setInductForm({ ...inductForm, rmName: e.target.value })} placeholder="e.g., Rahul Sharma" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Employee ID *</label>
                <input type="text" value={inductForm.employeeId} onChange={(e) => setInductForm({ ...inductForm, employeeId: e.target.value })} placeholder="e.g., CENP120" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Joining Date *</label>
                <input type="date" value={inductForm.joiningDate} onChange={(e) => setInductForm({ ...inductForm, joiningDate: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Official Email {inductForm.pool === 'Physical Joy' ? '(Optional)' : '*'}
                </label>
                <input type="email" value={inductForm.email} onChange={(e) => setInductForm({ ...inductForm, email: e.target.value })} placeholder="rahul.sharma@centuryply.com" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Mobile Number *</label>
                <input type="tel" value={inductForm.mobile} onChange={(e) => setInductForm({ ...inductForm, mobile: e.target.value })} placeholder="9876543210" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
              </div>
              {inductForm.pool !== 'Physical Joy' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Team *</label>
                    <select value={inductForm.teamName} onChange={(e) => handleTeamChangeInInduct(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                      <option value="">Select Team</option>
                      {teamsList.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Captain *</label>
                    <select value={inductForm.captainName} onChange={(e) => setInductForm({ ...inductForm, captainName: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                      <option value="">Select Captain</option>
                      {captainsList.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Senior Manager *</label>
                <select value={inductForm.managerName} onChange={(e) => setInductForm((prev) => ({
                  ...prev,
                  managerName: e.target.value,
                  teamName: prev.pool === 'Physical Joy' && e.target.value ? `${e.target.value} - Physical Team` : prev.teamName,
                }))} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                  <option value="">Select Senior Manager</option>
                  {managersList.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              {inductForm.pool !== 'Physical Joy' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dialer Agent ID (Optional)</label>
                    <input type="text" value={inductForm.dialerId} onChange={(e) => setInductForm({ ...inductForm, dialerId: e.target.value })} placeholder="Can be updated later" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Soft Phone No. (Optional)</label>
                    <input type="tel" value={inductForm.dialerNumber} onChange={(e) => setInductForm({ ...inductForm, dialerNumber: e.target.value })} placeholder="e.g., 8069155662" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">WhatsApp (WABA) Connection (Optional)</label>
                    <select value={inductForm.wabaStatus} onChange={(e) => setInductForm({ ...inductForm, wabaStatus: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                      <option value="Pending">Pending</option>
                      <option value="Connected">Connected</option>
                      <option value="Not Connected">Not Connected</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            <button onClick={handleInductRM} className="w-full py-2.5 px-4 rounded-xl font-bold text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer">
              <UserPlus className="w-4 h-4" />
              <span>{inductForm.pool === 'Physical Joy' ? 'Induct Physical RM (No Login Account)' : 'Induct RM & Provision Account'}</span>
            </button>
          </div>
        )}

        {/* TAB 3: EMPLOYEE LIFECYCLE (PRADIP & SUPER ADMIN ONLY) */}
        {effectiveTab === 'employee-lifecycle' && canManageHr && (
          <div className="p-6 space-y-6">
            <div className="max-w-3xl mx-auto space-y-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <div className="flex items-center gap-2">
                <ArrowRight className="w-5 h-5 text-blue-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Update Employee ID, Team, Pool, Dialer ID, Soft Phone, WABA &amp; Dates</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Employee *</label>
                  <select value={lifecycleForm.rmName} onChange={(e) => selectEmployeeForLifecycle(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                    <option value="">Choose Employee...</option>
                    {lifecycleEmployees.map((r) => (
                      <option key={r._key || r.rm_name} value={r.rm_name}>
                        {r.rm_name} ({r.team_name || 'Unassigned'}){r._needsLifecycleSync ? ' — Needs Lifecycle Sync' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Pool</label>
                  <div className="flex items-center gap-2">
                    {['Digital Joy', 'Physical Joy'].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setLifecycleForm((prev) => ({
                          ...prev,
                          pool: p,
                          teamName: p === 'Physical Joy'
                            ? (prev.managerName ? `${prev.managerName} - Physical Team` : 'Physical Team')
                            : (String(prev.teamName || '').includes('Physical Team') ? '' : prev.teamName),
                          captainName: p === 'Physical Joy'
                            ? '— (Physical)'
                            : (prev.captainName === '— (Physical)' ? '' : prev.captainName),
                        }))}
                        className={`flex-1 px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          lifecycleForm.pool === p
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Employee ID</label>
                  <input type="text" value={lifecycleForm.employeeId} onChange={(e) => setLifecycleForm({ ...lifecycleForm, employeeId: e.target.value })} placeholder="EMP-XXXX" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono" />
                </div>
                {lifecycleForm.pool !== 'Physical Joy' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Team</label>
                      <select value={lifecycleForm.teamName} onChange={(e) => handleTeamChangeInLifecycle(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                        <option value="">Select Team</option>
                        {[...new Set([...teamsList, ...(lifecycleForm.teamName ? [lifecycleForm.teamName] : [])])].map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Captain</label>
                      <select value={lifecycleForm.captainName} onChange={(e) => setLifecycleForm({ ...lifecycleForm, captainName: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                        <option value="">Select Captain</option>
                        {[...new Set([...captainsList, ...(lifecycleForm.captainName ? [lifecycleForm.captainName] : [])])].map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Senior Manager</label>
                  <select
                    value={lifecycleForm.managerName}
                    onChange={(e) => setLifecycleForm((prev) => ({
                      ...prev,
                      managerName: e.target.value,
                      teamName: prev.pool === 'Physical Joy' && e.target.value ? `${e.target.value} - Physical Team` : prev.teamName,
                    }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm"
                  >
                    <option value="">Select Senior Manager</option>
                    {[...new Set([...managersList, ...(lifecycleForm.managerName ? [lifecycleForm.managerName] : [])])].map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                {lifecycleForm.pool !== 'Physical Joy' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dialer Agent ID (Optional)</label>
                      <input type="text" value={lifecycleForm.dialerId} onChange={(e) => setLifecycleForm({ ...lifecycleForm, dialerId: e.target.value })} placeholder="Dialer ID" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Soft Phone No. (Optional)</label>
                      <input type="tel" value={lifecycleForm.dialerNumber} onChange={(e) => setLifecycleForm({ ...lifecycleForm, dialerNumber: e.target.value })} placeholder="e.g., 8069155662" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono" />
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Mobile No.</label>
                  <input type="tel" value={lifecycleForm.mobileNumber} onChange={(e) => setLifecycleForm({ ...lifecycleForm, mobileNumber: e.target.value })} placeholder="10-digit mobile" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Official Email</label>
                  <input type="email" value={lifecycleForm.email} onChange={(e) => setLifecycleForm({ ...lifecycleForm, email: e.target.value })} placeholder="employee@centuryply.com" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
                </div>
                {lifecycleForm.pool !== 'Physical Joy' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">WhatsApp (WABA) Connection</label>
                    <select value={lifecycleForm.wabaStatus} onChange={(e) => setLifecycleForm({ ...lifecycleForm, wabaStatus: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                      <option value="Pending">Pending</option>
                      <option value="Connected">Connected</option>
                      <option value="Not Connected">Not Connected</option>
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Joining Date</label>
                  <input type="date" value={lifecycleForm.joiningDate} onChange={(e) => setLifecycleForm({ ...lifecycleForm, joiningDate: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Leaving Date (Optional)</label>
                  <input type="date" value={lifecycleForm.leavingDate} onChange={(e) => setLifecycleForm({ ...lifecycleForm, leavingDate: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
                </div>
                <div className="flex items-end sm:col-span-2 lg:col-span-3">
                  <button onClick={handleUpdateLifecycle} className="w-full sm:w-auto px-6 py-2 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-2 cursor-pointer">
                    <Save className="w-4 h-4" />
                    <span>Save Lifecycle</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative max-w-sm flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input type="text" value={empSearch} onChange={(e) => setEmpSearch(e.target.value)} placeholder="Search employee directory..." className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs" />
                </div>
                {canManageHr && duplicateDirCount > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!deduplicateRmDirectory) return;
                      try {
                        const removed = await deduplicateRmDirectory();
                        setFeedback({ type: 'success', text: `Cleaned ${removed} duplicate employee row(s) from the directory.` });
                      } catch (err) {
                        setFeedback({ type: 'error', text: err?.message || 'Failed to clean duplicate rows.' });
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    Clean Duplicate Rows ({duplicateDirCount})
                  </button>
                )}
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 text-left text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                      <th className="px-2 py-2">RM Name</th>
                      <th className="px-2 py-2">Emp ID</th>
                      <th className="px-2 py-2">Dialer ID</th>
                      <th className="px-2 py-2">Soft Phone</th>
                      <th className="px-2 py-2">Mobile</th>
                      <th className="px-2 py-2">WABA</th>
                      <th className="px-2 py-2">Team</th>
                      <th className="px-2 py-2">Captain</th>
                      <th className="px-2 py-2">Manager</th>
                      <th className="px-2 py-2">Joining</th>
                      <th className="px-2 py-2">Leaving</th>
                      <th className="px-2 py-2">Status</th>
                      <th className="px-2 py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredEmployees.map((emp) => {
                      const waba = emp.waba_status || 'Pending';
                      return (
                      <tr key={emp._key || emp.rm_name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-2 py-2 font-semibold text-slate-900 dark:text-white">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{emp.rm_name}</span>
                            {emp._needsLifecycleSync && (
                              <span
                                title={emp._sourceBatchNo ? `From training batch ${emp._sourceBatchNo}` : 'From training batch'}
                                className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60 whitespace-nowrap"
                              >
                                Needs Lifecycle Sync
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-2 font-mono text-slate-600 dark:text-slate-300">{emp.employee_id || '—'}</td>
                        <td className="px-2 py-2 font-mono text-slate-600 dark:text-slate-300">{emp.dialer_id || 'Pending'}</td>
                        <td className="px-2 py-2 font-mono text-slate-600 dark:text-slate-300">{emp.dialer_number || '—'}</td>
                        <td className="px-2 py-2 font-mono text-slate-600 dark:text-slate-300">{emp.mobile_number || '—'}</td>
                        <td className="px-2 py-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            waba === 'Connected'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : waba === 'Not Connected'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}>
                            {waba}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-slate-600 dark:text-slate-400">{emp.team_name || '—'}</td>
                        <td className="px-2 py-2 text-slate-600 dark:text-slate-400">{emp.captain_name || '—'}</td>
                        <td className="px-2 py-2 text-slate-600 dark:text-slate-400">{emp.manager_name || '—'}</td>
                        <td className="px-2 py-2 font-mono">{emp.joining_date || '—'}</td>
                        <td className="px-2 py-2 font-mono">{emp.leaving_date || '—'}</td>
                        <td className="px-2 py-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            emp.leaving_date || emp.emp_status === 'RESIGNED'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          }`}>
                            {emp.leaving_date ? 'RESIGNED' : (emp.emp_status || 'ACTIVE')}
                          </span>
                        </td>
                        <td className="px-2 py-2">
                          <button onClick={() => selectEmployeeForLifecycle(emp.rm_name)} className="text-blue-600 hover:underline font-semibold cursor-pointer">
                            Edit
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: DAILY FLOOR BIOMETRIC ATTENDANCE */}
        {effectiveTab === 'floor-attendance' && (() => {
          const allAtt = Array.isArray(dailyAttendance) ? dailyAttendance : [];
          const q = attSearch.trim().toLowerCase();
          const filtered = allAtt
            .filter((r) => (!attDateFilter || r.date === attDateFilter))
            .filter((r) => !q || `${r.rmName} ${r.empCode} ${r.teamName} ${r.rawStatus}`.toLowerCase().includes(q))
            .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (a.rmName || '').localeCompare(b.rmName || ''));
          const pCount = filtered.filter((r) => r.code === 'P').length;
          const oooCount = filtered.filter((r) => r.code === 'OOO').length;
          const aCount = filtered.filter((r) => r.code === 'A' || r.code === 'L').length;
          const regCount = filtered.filter((r) => r.isRegularized || r.regPending).length;

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Search RM, Emp ID, team, status..."
                    value={attSearch}
                    onChange={(e) => setAttSearch(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0b101b] text-xs w-64"
                  />
                  <input
                    type="date"
                    value={attDateFilter}
                    onChange={(e) => setAttDateFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0b101b] text-xs"
                  />
                  {attDateFilter && (
                    <button
                      type="button"
                      onClick={() => setAttDateFilter('')}
                      className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
                    >
                      All Dates
                    </button>
                  )}
                </div>
                {openUploadModal && (
                  <button
                    type="button"
                    onClick={() => openUploadModal('attendance')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Daily Attendance CSV</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">Present (Calling)</div>
                  <div className="text-xl font-bold text-emerald-800 dark:text-emerald-200">{pCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/40">
                  <div className="text-[11px] text-sky-700 dark:text-sky-300 font-semibold">Out Of Office (Present)</div>
                  <div className="text-xl font-bold text-sky-800 dark:text-sky-200">{oooCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40">
                  <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">Regularized / Applied</div>
                  <div className="text-xl font-bold text-amber-800 dark:text-amber-200">{regCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40">
                  <div className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">Absent / Leave</div>
                  <div className="text-xl font-bold text-rose-800 dark:text-rose-200">{aCount}</div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-900/70 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">RM Name</th>
                      <th className="px-3 py-2.5">Emp ID</th>
                      <th className="px-3 py-2.5">Team</th>
                      <th className="px-3 py-2.5">Intime</th>
                      <th className="px-3 py-2.5">Outtime</th>
                      <th className="px-3 py-2.5">Duration</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filtered.slice(0, 200).map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="px-3 py-2 font-mono">{r.date}</td>
                        <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">{r.rmName}</td>
                        <td className="px-3 py-2 font-mono text-slate-500">{r.empCode || '—'}</td>
                        <td className="px-3 py-2">{r.teamName}</td>
                        <td className="px-3 py-2 font-mono">{r.actualIntime || r.intime || '00:00'}</td>
                        <td className="px-3 py-2 font-mono">{r.actualOuttime || r.outtime || '00:00'}</td>
                        <td className="px-3 py-2 font-mono">
                          {r.durationMins > 0 ? `${Math.floor(r.durationMins / 60)}h ${String(r.durationMins % 60).padStart(2, '0')}m` : '00:00'}
                        </td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.code === 'P' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' :
                            r.code === 'OOO' ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' :
                            r.code === 'WO' ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' :
                            'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}>
                            {r.label}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                          No daily floor attendance logs uploaded yet. Click &ldquo;Upload Daily Attendance CSV&rdquo; to import.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Create / Edit Batch Modal (with Co-Trainers) */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingBatchId ? 'Edit Training Batch' : 'Create Training Batch'}
              </h3>
              <button onClick={() => setShowBatchModal(false)} className="p-1.5 text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Batch Number (Auto)</label>
                <input type="text" value={editingBatchId ? batchForm.batchNo : previewBatchNo} readOnly className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select value={batchForm.status} onChange={(e) => setBatchForm({ ...batchForm, status: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm">
                  <option value="ongoing">Ongoing (Current)</option>
                  <option value="scheduled">Scheduled (Future)</option>
                  <option value="completed">Completed / Historical</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Batch Name / Topic *</label>
                <input type="text" value={batchForm.batchName} onChange={(e) => setBatchForm({ ...batchForm, batchName: e.target.value })} placeholder="e.g., Dec 2026 Induction Batch" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Start Date *</label>
                <input type="date" value={batchForm.startDate} onChange={(e) => setBatchForm({ ...batchForm, startDate: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">End Date</label>
                <input type="date" value={batchForm.endDate} onChange={(e) => setBatchForm({ ...batchForm, endDate: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1.5">Co-Trainers in This Batch</label>
                <div className="flex flex-wrap gap-2">
                  {KNOWN_TRAINERS.map((t) => {
                    const active = batchForm.trainers.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleTrainerInForm(t)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setShowBatchModal(false)} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Cancel</button>
              <button onClick={handleSaveBatchMeta} className="px-4 py-2 rounded-xl text-sm font-bold bg-orange-600 hover:bg-orange-700 text-white cursor-pointer">
                {editingBatchId ? 'Update Batch' : 'Create & Open Register'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical Attendance Import Preview Modal */}
      {importPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Historical Attendance Import Preview</h3>
                <p className="text-xs text-slate-500">{importPreview.fileName} — auto-assigns batch numbers when none exist</p>
              </div>
              <button onClick={() => setImportPreview(null)} className="p-1.5 text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Grouping (for sheets without Batch #)</label>
                <select value={importPreview.groupBy} onChange={(e) => handlePreviewGroupByChange(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs">
                  <option value="topic">Group by Batch Name / Topic</option>
                  <option value="month">Auto-Split by Month (YYYY-MM)</option>
                  <option value="single">Combine into One Historical Batch</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Import Destination</label>
                <select value={importPreview.mode} onChange={(e) => setImportPreview({ ...importPreview, mode: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs">
                  <option value="new">Create New Historical Batch(es) (Auto Batch #)</option>
                  {normalizedBatches.length > 0 && <option value="merge">Merge Days into Existing Batch</option>}
                </select>
              </div>
              {importPreview.mode === 'merge' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Target Existing Batch</label>
                  <select value={importPreview.mergeBatchId} onChange={(e) => setImportPreview({ ...importPreview, mergeBatchId: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs">
                    {normalizedBatches.map((b) => (
                      <option key={b.id} value={b.id}>{b.batchNo} — {b.batchName} ({b.status})</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Detected {importPreview.parsed.batches.length} Batch Group(s):
              </div>
              {importPreview.parsed.batches.map((g, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{g.batchName}</div>
                    <div className="text-slate-500">{g.startDate} → {g.endDate} · {g.days.length} day(s) · {g.records.length} trainee(s)</div>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                    Auto CJ-TRG-{g.startDate.slice(0, 7).replace('-', '')}-XX
                  </span>
                </div>
              ))}
              {importPreview.parsed.unmatchedNames?.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                  Note: {importPreview.parsed.unmatchedNames.length} name(s) did not match active `rmDirectory` entries ({importPreview.parsed.unmatchedNames.slice(0, 5).join(', ')}). They will still be imported as historical records.
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setImportPreview(null)} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Cancel</button>
              <button onClick={handleConfirmImport} disabled={importing} className="px-4 py-2 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer disabled:opacity-60">
                {importing ? 'Importing...' : 'Confirm & Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
