import React, { useState, useMemo, useEffect } from 'react';
import { useData } from '../../context/DataContext';
import { ROLES, isDeveloperUser, getAllowedUploadTabs, generateTemporaryPassword } from '../../utils/auth';
import {
  Search,
  Plus,
  Calendar,
  Users,
  ClipboardList,
  UserPlus,
  Eye,
  Edit3,
  Trash2,
  Download,
  Filter,
  X,
  ChevronDown,
  ChevronRight,
  Save,
  RotateCcw,
  AlertTriangle,
  GraduationCap,
  Building2,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  LayoutDashboard
} from 'lucide-react';

const nf = new Intl.NumberFormat('en-IN');

export default function TrainingDashboard() {
  const {
    currentUser,
    trainingBatches,
    saveTrainingBatch,
    deleteTrainingBatch,
    rmDirectory,
    hierarchy,
    users,
    createUser,
    updateUser,
    updateHierarchy,
    openUploadModal,
    publicModulesConfig
  } = useData();

  const [activeTab, setActiveTab] = useState('batches'); // 'batches' | 'rm-induction' | 'employee-lifecycle'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterMonth, setFilterMonth] = useState('');
  const [showCreateBatch, setShowCreateBatch] = useState(false);
  const [showInductRM, setShowInductRM] = useState(false);
  const [showUpdateEmployee, setShowUpdateEmployee] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);

  // Batch form state
  const [batchForm, setBatchForm] = useState({
    batchName: '',
    startDate: '',
    endDate: '',
    trainerName: '',
    location: '',
    capacity: '',
    topics: '',
    status: 'scheduled',
    attendees: []
  });

  // RM Induction form state
  const [inductForm, setInductForm] = useState(() => ({
    rmName: '',
    dialerId: '',
    email: '',
    mobile: '',
    teamName: 'Unity-II',
    captainName: '',
    managerName: 'Arijit Nath',
    designation: 'Relationship Manager',
    joiningDate: new Date().toISOString().split('T')[0],
    initialPassword: generateTemporaryPassword()
  }));

  // Employee Update form state
  const [updateForm, setUpdateForm] = useState({
    targetEmail: '',
    action: 'update_dates', // 'update_dates' | 'status_change' | 'transfer'
    joiningDate: '',
    leavingDate: '',
    newStatus: 'active',
    newTeam: '',
    newCaptain: '',
    newManager: ''
  });

  const months = [
    { value: '', label: 'All Months' },
    { value: '2026-01', label: 'January 2026' },
    { value: '2026-02', label: 'February 2026' },
    { value: '2026-03', label: 'March 2026' },
    { value: '2026-04', label: 'April 2026' },
    { value: '2026-05', label: 'May 2026' },
    { value: '2026-06', label: 'June 2026' },
    { value: '2026-07', label: 'July 2026' },
    { value: '2026-08', label: 'August 2026' },
    { value: '2026-09', label: 'September 2026' },
    { value: '2026-10', label: 'October 2026' },
    { value: '2026-11', label: 'November 2026' },
    { value: '2026-12', label: 'December 2026' }
  ];

  const teamsList = ['Unity-II', 'Unity-I', 'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota'];
  const captainsList = ['Arindam Das', 'Sayan Ghosh', 'Arnab Roy', 'Tanmoy Sen', 'Kushal Das', 'Niladri Manna', 'Surajit Dey', 'Arijit Nath', 'Amit Singal', 'Arshi Sharma', 'Nasima Begum', 'Pallabi Das', 'Ranjana Ghosh', 'Shiuli Mondal', 'Silpa Das', 'Mousumi Das'];
  const managersList = ['Niladri Manna', 'Surajit Dey', 'Arijit Nath', 'Amit Singal'];

  // Generate next batch number
  const nextBatchNumber = useMemo(() => {
    if (!trainingBatches || trainingBatches.length === 0) return 'TRN-001';
    const nums = trainingBatches.map(b => {
      const match = b.batchNumber?.match(/TRN-(\d+)/);
      return match ? parseInt(match[1], 10) : 0;
    });
    return `TRN-${String(Math.max(...nums) + 1).padStart(3, '0')}`;
  }, [trainingBatches]);

  // Filtered batches
  const filteredBatches = useMemo(() => {
    let result = trainingBatches || [];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(b =>
        b.batchName?.toLowerCase().includes(q) ||
        b.batchNumber?.toLowerCase().includes(q) ||
        b.trainerName?.toLowerCase().includes(q) ||
        b.location?.toLowerCase().includes(q)
      );
    }

    if (filterStatus !== 'all') {
      result = result.filter(b => b.status === filterStatus);
    }

    if (filterMonth) {
      result = result.filter(b => b.startDate?.startsWith(filterMonth));
    }

    return result.sort((a, b) => new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate));
  }, [trainingBatches, searchQuery, filterStatus, filterMonth]);

  const statusStyles = {
    scheduled: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
    ongoing: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
  };

  const statusLabels = {
    scheduled: 'Scheduled',
    ongoing: 'In Progress',
    completed: 'Completed',
    cancelled: 'Cancelled'
  };

  const handleSaveBatch = async () => {
    if (!batchForm.batchName || !batchForm.startDate || !batchForm.endDate) {
      alert('Please fill in all required fields: Batch Name, Start Date, End Date');
      return;
    }

    const batchData = {
      batchNumber: batchForm.batchNumber || nextBatchNumber,
      batchName: batchForm.batchName,
      startDate: batchForm.startDate,
      endDate: batchForm.endDate,
      trainerName: batchForm.trainerName || currentUser?.name,
      location: batchForm.location,
      capacity: parseInt(batchForm.capacity) || 0,
      topics: batchForm.topics,
      status: batchForm.status,
      attendees: batchForm.attendees,
      createdAt: new Date().toISOString(),
      createdBy: currentUser?.email
    };

    try {
      await saveTrainingBatch(batchData);
      setShowCreateBatch(false);
      setEditingBatch(null);
      resetBatchForm();
    } catch (err) {
      alert(err?.message || 'Failed to save training batch');
    }
  };

  const handleDeleteBatch = async (batchId) => {
    if (!confirm('Are you sure you want to delete this training batch?')) return;
    try {
      await deleteTrainingBatch(batchId);
    } catch (err) {
      alert(err?.message || 'Failed to delete training batch');
    }
  };

  const handleInductRM = async () => {
    const required = ['rmName', 'dialerId', 'email', 'mobile', 'teamName', 'captainName', 'managerName'];
    const missing = required.filter(f => !inductForm[f]);
    if (missing.length > 0) {
      alert(`Please fill in all required fields: ${missing.join(', ')}`);
      return;
    }

    const payload = {
      rmName: inductForm.rmName,
      dialerId: inductForm.dialerId,
      email: inductForm.email,
      mobile: inductForm.mobile,
      teamName: inductForm.teamName,
      captainName: inductForm.captainName,
      managerName: inductForm.managerName,
      designation: inductForm.designation,
      joiningDate: inductForm.joiningDate,
      initialPassword: inductForm.initialPassword
    };

    try {
      await fetch('/api/mutate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Request-Source': 'webapp' },
        body: JSON.stringify({ action: 'hr_induct_rm', payload })
      });
      setShowInductRM(false);
      resetInductForm();
      alert('RM onboarded successfully!');
    } catch (err) {
      alert(err?.message || 'Failed to onboard RM');
    }
  };

  const handleUpdateEmployee = async () => {
    if (!updateForm.targetEmail) {
      alert('Please enter the employee email');
      return;
    }

    try {
      await fetch('/api/mutate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Request-Source': 'webapp' },
        body: JSON.stringify({ action: 'hr_update_employee', payload: updateForm })
      });
      setShowUpdateEmployee(false);
      resetUpdateForm();
      alert('Employee updated successfully!');
    } catch (err) {
      alert(err?.message || 'Failed to update employee');
    }
  };

  const resetBatchForm = () => {
    setBatchForm({
      batchNumber: nextBatchNumber,
      batchName: '',
      startDate: '',
      endDate: '',
      trainerName: currentUser?.name || '',
      location: '',
      capacity: '',
      topics: '',
      status: 'scheduled',
      attendees: []
    });
  };

  const resetInductForm = () => {
    setInductForm({
      rmName: '',
      dialerId: '',
      email: '',
      mobile: '',
      teamName: 'Unity-II',
      captainName: '',
      managerName: 'Arijit Nath',
      designation: 'Relationship Manager',
      joiningDate: new Date().toISOString().split('T')[0],
      initialPassword: generateTemporaryPassword()
    });
  };

  const resetUpdateForm = () => {
    setUpdateForm({
      targetEmail: '',
      action: 'update_dates',
      joiningDate: '',
      leavingDate: '',
      newStatus: 'active',
      newTeam: '',
      newCaptain: '',
      newManager: ''
    });
  };

  const startEditBatch = (batch) => {
    setBatchForm({
      batchNumber: batch.batchNumber,
      batchName: batch.batchName,
      startDate: batch.startDate,
      endDate: batch.endDate,
      trainerName: batch.trainerName,
      location: batch.location || '',
      capacity: batch.capacity || '',
      topics: batch.topics || '',
      status: batch.status,
      attendees: batch.attendees || []
    });
    setEditingBatch(batch.id);
    setShowCreateBatch(true);
  };

  useEffect(() => {
    resetBatchForm();
  }, [nextBatchNumber]);

  const isHRTrainer = currentUser?.role === ROLES.HR_TRAINER;
  const isAdmin = currentUser?.role === ROLES.ADMIN;
  const canManage = isHRTrainer || isAdmin || isDeveloperUser(currentUser);

  if (!canManage) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center space-y-4 max-w-md">
          <GraduationCap className="w-16 h-16 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Access Restricted</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            The Training Management module is only accessible to HR / Trainer roles and Super Admins.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-3 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800">
              <GraduationCap className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Training Management</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Batch scheduling, RM onboarding automation, and employee lifecycle tracking
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => { setActiveTab('batches'); setShowCreateBatch(true); }} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>New Batch</span>
          </button>
          <button onClick={() => { setActiveTab('rm-induction'); setShowInductRM(true); }} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer">
            <UserPlus className="w-4 h-4" />
            <span>Induct RM</span>
          </button>
          <button onClick={() => { setActiveTab('employee-lifecycle'); setShowUpdateEmployee(true); }} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer">
            <ArrowRight className="w-4 h-4" />
            <span>Update Employee</span>
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/50 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
        {[
          { key: 'batches', label: 'Training Batches', icon: ClipboardList },
          { key: 'rm-induction', label: 'RM Induction', icon: UserPlus },
          { key: 'employee-lifecycle', label: 'Employee Lifecycle', icon: Users }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => { setActiveTab(tab.key); setShowCreateBatch(false); setShowInductRM(false); setShowUpdateEmployee(false); }}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === tab.key
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        {/* Training Batches Tab */}
        {activeTab === 'batches' && (
          <div className="p-6 space-y-6">
            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search batches..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 min-w-[150px]">
                <option value="all">All Statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="ongoing">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 min-w-[150px]">
                {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>

            {/* Batches Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
                    <th className="px-4 py-3">Batch #</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Trainer</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Capacity</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredBatches.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-slate-500 dark:text-slate-400">
                        {trainingBatches && trainingBatches.length > 0 ? 'No batches match your filters.' : 'No training batches created yet. Click "New Batch" to get started.'}
                      </td>
                    </tr>
                  ) : (
                    filteredBatches.map(batch => (
                      <tr key={batch.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">{batch.batchNumber}</td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{batch.batchName}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>{new Date(batch.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} - {new Date(batch.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{batch.trainerName}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{batch.location || '—'}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{batch.capacity || '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusStyles[batch.status] || statusStyles.scheduled}`}>
                            {statusLabels[batch.status] || batch.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <button onClick={() => startEditBatch(batch)} className="p-1.5 text-slate-500 hover:text-orange-600 dark:hover:text-orange-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" title="Edit">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleDeleteBatch(batch.id)} className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" title="Delete">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              {[
                { label: 'Total Batches', value: trainingBatches?.length || 0, color: 'indigo' },
                { label: 'Scheduled', value: trainingBatches?.filter(b => b.status === 'scheduled').length || 0, color: 'blue' },
                { label: 'In Progress', value: trainingBatches?.filter(b => b.status === 'ongoing').length || 0, color: 'amber' },
                { label: 'Completed', value: trainingBatches?.filter(b => b.status === 'completed').length || 0, color: 'emerald' }
              ].map((stat, i) => (
                <div key={i} className={`p-4 rounded-2xl bg-${stat.color}-50 dark:bg-${stat.color}-950/40 border border-${stat.color}-200 dark:border-${stat.color}-800`}>
                  <div className={`text-2xl font-bold text-${stat.color}-700 dark:text-${stat.color}-300`}>{stat.value}</div>
                  <div className={`text-xs text-${stat.color}-600 dark:text-${stat.color}-400`}>{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* RM Induction Tab */}
        {activeTab === 'rm-induction' && (
          <div className="p-6 space-y-6 max-w-2xl mx-auto">
            <div className="text-center mb-4">
              <GraduationCap className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">RM Onboarding Wizard</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Create new RM user account, assign hierarchy, and set default credentials in one step</p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">RM Full Name *</label>
                  <input type="text" value={inductForm.rmName} onChange={(e) => setInductForm({...inductForm, rmName: e.target.value})} placeholder="e.g., Rahul Sharma" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dialer ID *</label>
                  <input type="text" value={inductForm.dialerId} onChange={(e) => setInductForm({...inductForm, dialerId: e.target.value})} placeholder="e.g., RM001" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Official Email *</label>
                  <input type="email" value={inductForm.email} onChange={(e) => setInductForm({...inductForm, email: e.target.value})} placeholder="rahul.sharma@centuryply.com" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Mobile Number *</label>
                  <input type="tel" value={inductForm.mobile} onChange={(e) => setInductForm({...inductForm, mobile: e.target.value})} placeholder="+91 98765 43210" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Team *</label>
                  <select value={inductForm.teamName} onChange={(e) => setInductForm({...inductForm, teamName: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
                    {teamsList.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Captain *</label>
                  <select value={inductForm.captainName} onChange={(e) => setInductForm({...inductForm, captainName: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="">Select Captain</option>
                    {captainsList.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Senior Manager *</label>
                  <select value={inductForm.managerName} onChange={(e) => setInductForm({...inductForm, managerName: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
                    {managersList.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Designation</label>
                  <input type="text" value={inductForm.designation} onChange={(e) => setInductForm({...inductForm, designation: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Joining Date *</label>
                  <input type="date" value={inductForm.joiningDate} onChange={(e) => setInductForm({...inductForm, joiningDate: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Initial Password</label>
                  <input type="text" value={inductForm.initialPassword} onChange={(e) => setInductForm({...inductForm, initialPassword: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono" />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleInductRM} className="flex-1 py-2.5 px-4 rounded-xl font-bold text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer">
                  <UserPlus className="w-4 h-4" />
                  <span>Create RM Account & Assign Hierarchy</span>
                </button>
                <button onClick={() => { setShowInductRM(false); setActiveTab('batches'); }} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer">Cancel</button>
              </div>
            </div>
          </div>
        )}

        {/* Employee Lifecycle Tab */}
        {activeTab === 'employee-lifecycle' && (
          <div className="p-6 space-y-6 max-w-2xl mx-auto">
            <div className="text-center mb-4">
              <ArrowRight className="w-12 h-12 text-blue-500 mx-auto mb-2" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Employee Lifecycle Updates</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Update joining/leaving dates, status transitions, and team transfers for existing employees</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Employee Email *</label>
                <input type="email" value={updateForm.targetEmail} onChange={(e) => setUpdateForm({...updateForm, targetEmail: e.target.value})} placeholder="employee@centuryply.com" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Action *</label>
                <select value={updateForm.action} onChange={(e) => setUpdateForm({...updateForm, action: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="update_dates">Update Joining/Leaving Dates</option>
                  <option value="status_change">Change Status (Active/Inactive/Suspended)</option>
                  <option value="transfer">Transfer Team/Captain/Manager</option>
                </select>
              </div>

              {updateForm.action === 'update_dates' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Joining Date</label>
                    <input type="date" value={updateForm.joiningDate} onChange={(e) => setUpdateForm({...updateForm, joiningDate: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Leaving Date (Optional)</label>
                    <input type="date" value={updateForm.leavingDate} onChange={(e) => setUpdateForm({...updateForm, leavingDate: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>
              )}

              {updateForm.action === 'status_change' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Status *</label>
                  <select value={updateForm.newStatus} onChange={(e) => setUpdateForm({...updateForm, newStatus: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              )}

              {updateForm.action === 'transfer' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Team</label>
                    <select value={updateForm.newTeam} onChange={(e) => setUpdateForm({...updateForm, newTeam: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="">Select Team</option>
                      {teamsList.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Captain</label>
                    <select value={updateForm.newCaptain} onChange={(e) => setUpdateForm({...updateForm, newCaptain: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="">Select Captain</option>
                      {captainsList.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Senior Manager</label>
                    <select value={updateForm.newManager} onChange={(e) => setUpdateForm({...updateForm, newManager: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="">Select Manager</option>
                      {managersList.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button onClick={handleUpdateEmployee} className="flex-1 py-2.5 px-4 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer">
                  <Save className="w-4 h-4" />
                  <span>Update Employee Record</span>
                </button>
                <button onClick={() => { setShowUpdateEmployee(false); setActiveTab('batches'); }} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer">Cancel</button>
              </div>
            </div>
          </div>
        )}

        {/* Create/Edit Batch Modal */}
        {(showCreateBatch || editingBatch) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="p-2.5 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800">
                    <ClipboardList className="w-5 h-5" />
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{editingBatch ? 'Edit Training Batch' : 'Create New Training Batch'}</h3>
                </div>
                <button onClick={() => { setShowCreateBatch(false); setEditingBatch(null); resetBatchForm(); }} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-4 flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Batch Number</label>
                    <input type="text" value={batchForm.batchNumber} onChange={(e) => setBatchForm({...batchForm, batchNumber: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono" readOnly />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                    <select value={batchForm.status} onChange={(e) => setBatchForm({...batchForm, status: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500">
                      <option value="scheduled">Scheduled</option>
                      <option value="ongoing">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Batch Name *</label>
                  <input type="text" value={batchForm.batchName} onChange={(e) => setBatchForm({...batchForm, batchName: e.target.value})} placeholder="e.g., Q1 2026 New Hire Orientation" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Start Date *</label>
                    <input type="date" value={batchForm.startDate} onChange={(e) => setBatchForm({...batchForm, startDate: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date *</label>
                    <input type="date" value={batchForm.endDate} onChange={(e) => setBatchForm({...batchForm, endDate: e.target.value})} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Trainer Name</label>
                    <input type="text" value={batchForm.trainerName} onChange={(e) => setBatchForm({...batchForm, trainerName: e.target.value})} placeholder="e.g., Pradip Chakraborty" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Location</label>
                    <input type="text" value={batchForm.location} onChange={(e) => setBatchForm({...batchForm, location: e.target.value})} placeholder="e.g., CenturyPly HQ - Training Room A" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Capacity</label>
                    <input type="number" value={batchForm.capacity} onChange={(e) => setBatchForm({...batchForm, capacity: e.target.value})} placeholder="e.g., 30" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Topics (comma separated)</label>
                    <input type="text" value={batchForm.topics} onChange={(e) => setBatchForm({...batchForm, topics: e.target.value})} placeholder="e.g., Product Knowledge, Sales Process, CRM Training" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex gap-3 justify-end">
                    <button onClick={() => { setShowCreateBatch(false); setEditingBatch(null); resetBatchForm(); }} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer">Cancel</button>
                    <button onClick={handleSaveBatch} className="px-4 py-2.5 rounded-xl font-bold text-sm bg-orange-600 hover:bg-orange-700 text-white shadow-lg shadow-orange-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer">
                      <Save className="w-4 h-4" />
                      <span>{editingBatch ? 'Update Batch' : 'Save Batch'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}