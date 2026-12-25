import React, { useState, useMemo, useEffect } from 'react';
import { useData } from '../../context/DataContext';
import {
  ROLE_DEFINITIONS,
  ROLES,
  getAllowedUploadTabs,
  getRoleStandardModules,
  generateTemporaryPassword
} from '../../utils/auth';
import { exportToCsv } from '../../utils/exportCsv';
import {
  Users,
  UploadCloud,
  UserPlus,
  ShieldCheck,
  Search,
  Edit3,
  Trash2,
  User,
  ToggleLeft,
  ToggleRight,
  CheckCircle2,
  AlertCircle,
  Building2,
  ShieldAlert,
  Sparkles,
  GitBranch,
  Save,
  Layers,
  ArrowRight,
  UserMinus,
  RotateCcw,
  Archive,
  UserCheck,
  History,
  Database,
  AlertTriangle,
  Plus,
  Sliders,
  LayoutDashboard,
  CreditCard,
  PhoneCall,
  Laptop,
  Lock,
  Unlock,
  Copy,
  Check,
  Eye,
  EyeOff,
  Download,
  Clock,
  X,
  GraduationCap
} from 'lucide-react';

const OPERATIONAL_MODULES = [
  {
    key: 'consolidated',
    name: 'Consolidated Command Center',
    shortName: 'Consolidated',
    icon: LayoutDashboard,
    iconColor: 'text-indigo-500',
    bgLight: 'bg-indigo-50 dark:bg-indigo-950/40',
    borderLight: 'border-indigo-200 dark:border-indigo-800',
    badge: 'Executive Synthesis',
    description: 'Cross-functional synthesis reconciling disbursements, dials, and QA compliance.'
  },
  {
    key: 'divisions',
    name: 'Divisions & Teams Operations Hub',
    shortName: 'Divisions & Teams',
    icon: Layers,
    iconColor: 'text-blue-500',
    bgLight: 'bg-blue-50 dark:bg-blue-950/40',
    borderLight: 'border-blue-200 dark:border-blue-800',
    badge: '4 Managers • 11 Teams',
    description: 'Divisional governance hierarchies for Senior Managers and Team Captains.'
  },
  {
    key: 'l2',
    name: 'L2 Financial Reconciliation & Velocity',
    shortName: 'L2 Approvals',
    icon: CreditCard,
    iconColor: 'text-emerald-500',
    bgLight: 'bg-emerald-50 dark:bg-emerald-950/40',
    borderLight: 'border-emerald-200 dark:border-emerald-800',
    badge: 'Financial Velocity',
    description: 'Disbursement velocity timeline, monetary bifurcation, and RM disbursements.'
  },
  {
    key: 'productivity',
    name: 'RM Calling Productivity & Telephony',
    shortName: 'RM Telephony',
    icon: PhoneCall,
    iconColor: 'text-purple-500',
    bgLight: 'bg-purple-50 dark:bg-purple-950/40',
    borderLight: 'border-purple-200 dark:border-purple-800',
    badge: '80K+ Dials',
    description: 'Dialer logs, connection %, talk time, agent rankings, and coaching tags.'
  },
  {
    key: 'qa',
    name: 'Quality Assurance & 7 QC Analytics Suite',
    shortName: 'QA & QC Tools',
    icon: CheckCircle2,
    iconColor: 'text-amber-500',
    bgLight: 'bg-amber-50 dark:bg-amber-950/40',
    borderLight: 'border-amber-200 dark:border-amber-800',
    badge: '41 Parameters • 7 QC',
    description: '41-parameter evaluation scorecard and 7 QC statistical process control tools.'
  },
  {
    key: 'training',
    name: 'Training Management & RM Onboarding',
    shortName: 'Training',
    icon: GraduationCap,
    iconColor: 'text-orange-500',
    bgLight: 'bg-orange-50 dark:bg-orange-950/40',
    borderLight: 'border-orange-200 dark:border-orange-800',
    badge: 'Batch Management • RM Induction',
    description: 'Training batch scheduling, RM onboarding automation, and employee lifecycle tracking.'
  }
];

export default function UserManagement() {
  const { 
    currentUser, 
    users, 
    createUser,
    syncMissingLogins,
    updateUser,
    deleteUser,
    toggleUserStatus,
    refreshUsers, 
    hierarchy, 
    updateHierarchy, 
    rmDirectory, 
    updateRmMapping,
    deactivateRm,
    reactivateRm,
    revertOffboard,
    promoteEmployee,
    lastOffboardAction,
    loginLogs,
    customTeams,
    removedTeams,
    addNewTeam,
    addNewMemberToTeam,
    removeTeam,
    qaAudits,
    tickets,
    telephony,
    publicModulesConfig,
    updatePublicModuleToggle,
    setAllPublicModules,
    previewPublicMode,
    togglePreviewPublicMode,
    backups,
    listCloudBackups,
    createCloudBackup,
    exportBrowserCacheSnapshot,
    restoreBrowserCacheToCloud,
    downloadCloudBackup,
    restoreCloudBackup
  } = useData();

  const [copiedLink, setCopiedLink] = useState(false);

  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'roles' | 'scope' | 'offboard' | 'login-logs'
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loginLogSearch, setLoginLogSearch] = useState('');
  const [loginLogRole, setLoginLogRole] = useState('all');
  const [loginLogDate, setLoginLogDate] = useState('');
  const [loginLogView, setLoginLogView] = useState('sessions'); // 'sessions' | 'summary'
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    if (activeTab === 'backups' && currentUser?.role === ROLES.ADMIN && listCloudBackups) {
      listCloudBackups().catch(() => {});
    }
  }, [activeTab]);

  // Offboarding state
  const [offboardSubTab, setOffboardSubTab] = useState('active'); // 'active' | 'archived'
  const [offboardSearch, setOffboardSearch] = useState('');
  const [deactivatingRm, setDeactivatingRm] = useState(null);
  const [deactivateReason, setDeactivateReason] = useState('Resignation / Separation');
  const [customDeactivateNote, setCustomDeactivateNote] = useState('');

  // Promotion / Succession modal state
  const [promotionModalOpen, setPromotionModalOpen] = useState(false);
  const [promotionData, setPromotionData] = useState({
    candidateName: '',
    targetRole: 'captain', // 'captain' | 'manager'
    targetTeam: 'Unity-II',
    officialEmail: '',
    assignedAgents: [],
  });

  // Dynamic Team & Member Creation States
  const [createTeamModalOpen, setCreateTeamModalOpen] = useState(false);
  const [createTeamData, setCreateTeamData] = useState({
    teamName: '',
    seniorManager: 'Arijit Nath',
    captainMode: 'existing', // 'existing' | 'new'
    existingCaptainName: '',
    newCaptainName: '',
    newCaptainDialerId: '',
    newCaptainMobile: '',
    selectedMembers: [],
    extraNewMembers: '',
  });

  const [addMemberModalOpen, setAddMemberModalOpen] = useState(false);
  const [addMemberData, setAddMemberData] = useState({
    rmName: '',
    teamName: 'Unity-II',
    captainName: '',
    managerName: 'Arijit Nath',
    dialerId: '',
    mobileNumber: '',
    designation: 'Relationship Manager',
  });

  // Remove / Dissolve Team State
  const [removeTeamModalOpen, setRemoveTeamModalOpen] = useState(false);
  const [removingPod, setRemovingPod] = useState(null);
  const [removeTeamData, setRemoveTeamData] = useState({
    action: 'reassign', // 'reassign' | 'deactivate'
    targetTeam: 'Unity-II',
    targetCaptain: '',
    targetManager: 'Arijit Nath',
  });

  // Dedicated Captain Resignation tab state
  const [resigningCaptainName, setResigningCaptainName] = useState('Arshi Afreen Jamal');
  const [captainSeparationReason, setCaptainSeparationReason] = useState('Resignation / Separation');
  const [captainSeparationNotes, setCaptainSeparationNotes] = useState('');

  // Drawer / Modal states
  const [modalMode, setModalMode] = useState('none'); // 'create' | 'edit' | 'reset-password'
  const [selectedUser, setSelectedUser] = useState(null);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '', canRevert: false, revertTarget: '' });

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: ROLES.VIEWER,
    managerKey: 'all',
    captainKey: '',
    teamName: '',
    qaScope: 'self',
    canUploadQA: false,
    canUploadTelephony: false,
    canUploadL2: false,
    permittedModules: ['consolidated'],
    designation: '',
    initialPassword: '',
    isPhysicalOnly: false,
  });

  // Scope assignment state
  const [scopeTransfer, setScopeTransfer] = useState({
    agentName: '',
    targetTeam: 'Unity-II',
    targetManager: 'Arijit Nath',
    targetCaptain: 'Arshi Afreen Jamal',
    effectiveDate: new Date().toISOString().split('T')[0],
  });

  const managersList = useMemo(() => {
    const defaults = ['Surajit Laha', 'Niladri Bhadra', 'Arijit Nath', 'Amit Singal'];
    const fromTree = Object.keys(hierarchy?.tree || {});
    const fromRms = (rmDirectory || []).map((r) => (r.manager_name || '').trim()).filter(Boolean);
    const fromUsers = (users || [])
      .filter((u) => u.role === ROLES.MANAGER && u.status !== 'inactive')
      .map((u) => ((u.managerKey && u.managerKey !== 'all') ? u.managerKey : u.name || '').trim())
      .filter(Boolean);
    return [...new Set([...defaults, ...fromTree, ...fromRms, ...fromUsers])];
  }, [hierarchy, rmDirectory, users]);

  const captainsList = useMemo(() => {
    const defaults = [
      'Arshi Afreen Jamal',
      'Mousumi Chakraborty',
      'Nasima Banu',
      'Pallabi Chura',
      'Ranjana Mohajan',
      'Shiuli Bhattacharjee',
      'Silpa Palchina',
      'Direct Supervision (Physical)'
    ];
    const fromRms = (rmDirectory || [])
      .filter((r) => r.status !== 'inactive' && (r.designation || '').toLowerCase().includes('captain'))
      .map((r) => (r.rm_name || '').trim())
      .filter(Boolean);
    const fromUsers = (users || [])
      .filter((u) => u.role === ROLES.CAPTAIN && u.status !== 'inactive')
      .map((u) => ((u.captainKey && u.captainKey !== 'all') ? u.captainKey : u.name || '').trim())
      .filter(Boolean);
    return [...new Set([...defaults, ...fromRms, ...fromUsers])];
  }, [rmDirectory, users]);

  // Distinct Teams List (All Canonical Digital Teams + Custom Pods, excluding dissolved teams)
  const teamsList = useMemo(() => {
    const canonical = [
      'Unity-I',
      'Unity-II',
      'Catlyst-I',
      'Catlyst-II',
      'SoarZone-I',
      'SoarZone-II',
      'Zenith Pod'
    ];
    const removedList = Array.isArray(removedTeams) ? removedTeams : [];

    const fromRms = (rmDirectory || [])
      .map((r) => (r.team_name || '').trim())
      .filter((t) => t && !t.toLowerCase().includes('physical'));
    const fromCustom = customTeams || [];
    const combined = [...new Set([...canonical, ...fromCustom, ...fromRms])];
    return combined
      .filter((t) => !removedList.some((rt) => rt.toLowerCase() === t.toLowerCase()))
      .sort();
  }, [rmDirectory, customTeams, removedTeams]);

  // Active `rmDirectory` members without a matching login account in `users`
  const missingLoginRms = useMemo(() => {
    const userEmails = new Set((users || []).map((u) => String(u.email || '').trim().toLowerCase()).filter(Boolean));
    const userNames = new Set((users || []).flatMap((u) => [u.rmName, u.name]).map((v) => String(v || '').trim().toLowerCase()).filter(Boolean));
    const userDialers = new Set((users || []).map((u) => String(u.dialerId || '').trim().toLowerCase()).filter(Boolean));
    return (rmDirectory || []).filter((r) => {
      if (!r || r.status === 'inactive') return false;
      const rn = String(r.rm_name || '').trim().toLowerCase();
      const re = String(r.email || '').trim().toLowerCase();
      const rd = String(r.dialer_id || '').trim().toLowerCase();
      if (!rn) return false;
      if ((re && userEmails.has(re)) || userNames.has(rn) || (rd && userDialers.has(rd))) return false;
      return true;
    });
  }, [rmDirectory, users]);

  const handleSyncMissingLogins = async (teamName = '') => {
    if (!syncMissingLogins) return;
    try {
      const created = await syncMissingLogins(teamName);
      if (created.length === 0) {
        setAlertMsg({ type: 'success', text: 'All active directory members already have login accounts.' });
      } else {
        const preview = created.map((c) => `${c.name} (${c.email} / Temp Pass: ${c.temporaryPassword})`).join(', ');
        setAlertMsg({
          type: 'success',
          text: `Provisioned ${created.length} missing login account(s): ${preview}`,
        });
      }
    } catch (err) {
      setAlertMsg({ type: 'error', text: err?.message || 'Failed to sync missing logins.' });
    }
  };

  // Filtered users for Tab 1 User Accounts
  const filteredUsers = useMemo(() => {
    return (users || []).filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const mName = (u.name || '').toLowerCase();
        const mEmail = (u.email || '').toLowerCase();
        const mDesig = (u.designation || '').toLowerCase();
        return mName.includes(q) || mEmail.includes(q) || mDesig.includes(q);
      }
      return true;
    });
  }, [users, roleFilter, searchQuery]);

  // Active & Inactive RMs
  const activeRms = useMemo(() => {
    const rawActive = (rmDirectory || []).filter((r) => r.status !== 'inactive');
    const dirActive = [];
    const seenNames = new Set();
    for (const r of rawActive) {
      const nm = (r.rm_name || '').toLowerCase().trim();
      if (!nm || seenNames.has(nm)) continue;
      seenNames.add(nm);
      dirActive.push(r);
    }
    const seenDialers = new Set(dirActive.map((r) => (r.dialer_id || '').toLowerCase().trim()).filter(Boolean));
    const fromUsers = (users || [])
      .filter((u) => u.role === ROLES.RM && u.status !== 'suspended')
      .filter((u) => {
        const nm = (u.rmName || u.name || '').toLowerCase().trim();
        const dl = (u.dialerId || '').toLowerCase().trim();
        return nm && !seenNames.has(nm) && (!dl || !seenDialers.has(dl));
      })
      .map((u) => ({
        rm_name: u.rmName || u.name,
        dialer_id: u.dialerId || '',
        team_name: u.teamName || 'Digital Joy',
        captain_name: u.captainKey || '—',
        manager_name: u.managerKey && u.managerKey !== 'all' ? u.managerKey : '—',
        email: u.email,
        status: 'active',
      }));
    return [...dirActive, ...fromUsers];
  }, [rmDirectory, users]);

  const inactiveRms = useMemo(() => {
    return (rmDirectory || []).filter((r) => r.status === 'inactive');
  }, [rmDirectory]);

  const filteredActiveRms = useMemo(() => {
    if (!offboardSearch) return activeRms;
    const q = offboardSearch.toLowerCase();
    return activeRms.filter(
      (r) =>
        (r.rm_name || '').toLowerCase().includes(q) ||
        (r.team_name || '').toLowerCase().includes(q) ||
        (r.captain_name || '').toLowerCase().includes(q) ||
        (r.manager_name || '').toLowerCase().includes(q)
    );
  }, [activeRms, offboardSearch]);

  const filteredInactiveRms = useMemo(() => {
    if (!offboardSearch) return inactiveRms;
    const q = offboardSearch.toLowerCase();
    return inactiveRms.filter(
      (r) =>
        (r.rm_name || '').toLowerCase().includes(q) ||
        (r.team_name || '').toLowerCase().includes(q) ||
        (r.captain_name || '').toLowerCase().includes(q) ||
        (r.manager_name || '').toLowerCase().includes(q) ||
        (r.deactivationReason || '').toLowerCase().includes(q)
    );
  }, [inactiveRms, offboardSearch]);

  // Subordinates helper
  const getSubordinatesOfCaptain = (captainName) => {
    if (!captainName) return [];
    return (activeRms || []).filter(
      (r) =>
        (r.captain_name || '').toLowerCase() === captainName.toLowerCase() &&
        r.rm_name.toLowerCase() !== captainName.toLowerCase()
    );
  };

  const handleConfirmDeactivate = () => {
    if (!deactivatingRm) return;
    try {
      const subRms = getSubordinatesOfCaptain(deactivatingRm.rm_name);
      const isCapt = subRms.length > 0;
      const fullReason = customDeactivateNote
        ? `${deactivateReason} - ${customDeactivateNote}`
        : deactivateReason;

      deactivateRm(deactivatingRm.rm_name, fullReason);

      const successText = isCapt
        ? `Soft-offboarded Captain "${deactivatingRm.rm_name}". Team of ${subRms.length} RMs temporarily reports directly to Senior Manager "${deactivatingRm.manager_name || 'Arijit Nath'}". Historical records 100% preserved!`
        : `Soft-offboarded "${deactivatingRm.rm_name}". Removed from active operations with zero database impact!`;

      setAlertMsg({
        type: 'success',
        text: successText,
        canRevert: true,
        revertTarget: deactivatingRm.rm_name,
      });
      setDeactivatingRm(null);
      setCustomDeactivateNote('');
      setTimeout(() => setAlertMsg({ type: '', text: '', canRevert: false, revertTarget: '' }), 10000);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message, canRevert: false, revertTarget: '' });
    }
  };

  const handleRevertOffboard = (rmName) => {
    try {
      revertOffboard(rmName);
      setAlertMsg({
        type: 'success',
        text: `Successfully reverted offboarding! Restored "${rmName}" and reinstated all pod hierarchy.`,
        canRevert: false,
        revertTarget: '',
      });
      setTimeout(() => setAlertMsg({ type: '', text: '', canRevert: false, revertTarget: '' }), 5000);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message, canRevert: false, revertTarget: '' });
    }
  };

  const handleCreateTeamSubmit = async (e) => {
    e.preventDefault();
    const team = (createTeamData.teamName || '').trim();
    if (!team) {
      alert('Please enter a team name.');
      return;
    }

    try {
      let capName = '';
      let isNew = false;
      let capDetails = {};

      if (createTeamData.captainMode === 'existing') {
        capName = createTeamData.existingCaptainName;
      } else {
        capName = (createTeamData.newCaptainName || '').trim();
        isNew = true;
        capDetails = {
          dialerId: createTeamData.newCaptainDialerId,
          mobileNumber: createTeamData.newCaptainMobile,
        };
      }

      // Collect initial members
      let members = [...createTeamData.selectedMembers];
      if (createTeamData.extraNewMembers) {
        const extraNames = createTeamData.extraNewMembers
          .split(',')
          .map((n) => n.trim())
          .filter(Boolean);
        extraNames.forEach((name) => {
          if (!members.includes(name)) {
            members.push(name);
          }
        });
      }

      await addNewTeam({
        teamName: team,
        seniorManager: createTeamData.seniorManager,
        captainName: capName,
        initialMembers: members,
        isNewCaptain: isNew,
        captainDetails: capDetails,
      });

      // If there were extra brand new members, register each one in the RM directory
      if (createTeamData.extraNewMembers) {
        const extraNames = createTeamData.extraNewMembers
          .split(',')
          .map((n) => n.trim())
          .filter(Boolean);
        extraNames.forEach((name) => {
          addNewMemberToTeam({
            rmName: name,
            teamName: team,
            captainName: capName,
            managerName: createTeamData.seniorManager,
          });
        });
      }

      setAlertMsg({
        type: 'success',
        text: `Successfully created team "${team}" under Senior Manager "${createTeamData.seniorManager}" with Team Captain "${capName || 'Interim'}" and ${members.length} members!`,
        canRevert: false,
        revertTarget: '',
      });

      setCreateTeamModalOpen(false);
      setCreateTeamData({
        teamName: '',
        seniorManager: 'Arijit Nath',
        captainMode: 'existing',
        existingCaptainName: '',
        newCaptainName: '',
        newCaptainDialerId: '',
        newCaptainMobile: '',
        selectedMembers: [],
        extraNewMembers: '',
      });
      setTimeout(() => setAlertMsg({ type: '', text: '', canRevert: false, revertTarget: '' }), 5000);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message, canRevert: false, revertTarget: '' });
    }
  };

  const handleAddMemberSubmit = (e) => {
    e.preventDefault();
    const name = (addMemberData.rmName || '').trim();
    const team = (addMemberData.teamName || '').trim();
    if (!name || !team) {
      alert('Please fill in Member Name and Team.');
      return;
    }

    try {
      addNewMemberToTeam({
        rmName: name,
        teamName: team,
        captainName: addMemberData.captainName,
        managerName: addMemberData.managerName,
        dialerId: addMemberData.dialerId,
        mobileNumber: addMemberData.mobileNumber,
        designation: addMemberData.designation,
      });

      setAlertMsg({
        type: 'success',
        text: `Successfully added "${name}" to Team "${team}" under Captain "${addMemberData.captainName || 'Direct'}"!`,
        canRevert: false,
        revertTarget: '',
      });

      setAddMemberModalOpen(false);
      setAddMemberData({
        rmName: '',
        teamName: 'Unity-II',
        captainName: '',
        managerName: 'Arijit Nath',
        dialerId: '',
        mobileNumber: '',
        designation: 'Relationship Manager',
      });
      setTimeout(() => setAlertMsg({ type: '', text: '', canRevert: false, revertTarget: '' }), 5000);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message, canRevert: false, revertTarget: '' });
    }
  };

  const handleRemoveTeamSubmit = (e) => {
    e.preventDefault();
    if (!removingPod) return;
    try {
      const res = removeTeam({
        teamName: removingPod.teamName,
        action: removeTeamData.action,
        reassignToTeam: removeTeamData.targetTeam,
      });

      const actionMsg =
        removeTeamData.action === 'reassign'
          ? `Reassigned ${res.memberCount} members to "${removeTeamData.targetTeam}".`
          : `Soft-deactivated ${res.memberCount} members with zero historical data loss.`;

      setAlertMsg({
        type: 'success',
        text: `Successfully dissolved and removed team "${removingPod.teamName}". ${actionMsg}`,
        canRevert: false,
        revertTarget: '',
      });

      setRemoveTeamModalOpen(false);
      setRemovingPod(null);
      setTimeout(() => setAlertMsg({ type: '', text: '', canRevert: false, revertTarget: '' }), 5000);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message, canRevert: false, revertTarget: '' });
    }
  };

  const handleConfirmPromotion = async (e) => {
    e.preventDefault();
    if (!promotionData.candidateName) {
      alert('Please select an employee to promote.');
      return;
    }
    const cleanEmail = String(promotionData.officialEmail || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@centuryply\.com$/i.test(cleanEmail)) {
      alert('Please enter a valid official @centuryply.com email ID for the newly promoted Captain/Manager.');
      return;
    }
    try {
      await promoteEmployee(
        promotionData.candidateName,
        promotionData.targetRole,
        promotionData.assignedAgents,
        promotionData.targetTeam,
        cleanEmail
      );
      setAlertMsg({
        type: 'success',
        text: `Successfully promoted "${promotionData.candidateName}" to ${promotionData.targetRole === 'manager' ? 'Senior Manager' : 'Team Captain'} (${cleanEmail})! Full team scope & Fatal Alert mail chain updated.`,
        canRevert: false,
        revertTarget: '',
      });
      setPromotionModalOpen(false);
      setPromotionData({
        candidateName: '',
        targetRole: 'captain',
        targetTeam: 'Unity-II',
        officialEmail: '',
        assignedAgents: [],
      });
      setTimeout(() => setAlertMsg({ type: '', text: '', canRevert: false, revertTarget: '' }), 5000);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message, canRevert: false, revertTarget: '' });
    }
  };

  // Active Captains List (RMs who supervise other agents or have Captain designation)
  const activeCaptainsList = useMemo(() => {
    const captainNames = new Set(
      activeRms
        .filter((r) => r.captain_name && r.captain_name.toLowerCase() !== r.rm_name.toLowerCase())
        .map((r) => r.captain_name.toLowerCase())
    );
    // Include all canonical digital pod captains
    const canonical = [
      'arshi afreen jamal',
      'mousumi chakraborty',
      'nasima banu',
      'pallabi chura',
      'ranjana mohajan',
      'shiuli bhattacharjee',
      'silpa palchina'
    ];
    canonical.forEach((c) => captainNames.add(c));

    return activeRms.filter(
      (r) =>
        captainNames.has(r.rm_name.toLowerCase()) ||
        (r.designation || '').toLowerCase().includes('captain')
    );
  }, [activeRms]);

  // Keep resigningCaptainName pointing to an active captain
  useEffect(() => {
    if (activeCaptainsList.length > 0 && !activeCaptainsList.some((c) => c.rm_name === resigningCaptainName)) {
      setResigningCaptainName(activeCaptainsList[0].rm_name);
    }
  }, [activeCaptainsList, resigningCaptainName]);

  // Inactive / separated captains
  const inactiveCaptainsList = useMemo(() => {
    return (inactiveRms || []).filter(
      (r) =>
        r.wasCaptain ||
        (r.designation || '').toLowerCase().includes('captain') ||
        (activeRms || []).some(
          (sub) => (sub.previousCaptain || '').toLowerCase() === r.rm_name.toLowerCase()
        )
    );
  }, [inactiveRms, activeRms]);

  // Subordinates currently in temporary Senior Manager supervision
  const failoverAgents = useMemo(() => {
    return (activeRms || []).filter((r) => r.tempSupervisedByManager || r.previousCaptain);
  }, [activeRms]);

  // Pods health overview (Guarantees that team name & members remain strictly intact even if captain resigns)
  const podsOverview = useMemo(() => {
    return teamsList.map((teamName) => {
      // Find all active RMs belonging to this team (MEMBERS REMAIN INTACT!)
      const teamRms = activeRms.filter(
        (r) => (r.team_name || '').toLowerCase() === teamName.toLowerCase()
      );

      // Find active captain for this pod
      const activeCaptain =
        teamRms.find((r) =>
          activeCaptainsList.some((c) => c.rm_name.toLowerCase() === r.rm_name.toLowerCase())
        ) ||
        activeCaptainsList.find(
          (c) => (c.team_name || '').toLowerCase() === teamName.toLowerCase()
        );

      // Detect if captain resigned
      const failovers = teamRms.filter((r) => r.tempSupervisedByManager);
      const resignedCaptain =
        failovers[0]?.previousCaptain ||
        (inactiveRms || []).find(
          (r) => r.wasCaptain && (r.team_name || '').toLowerCase() === teamName.toLowerCase()
        )?.rm_name;

      // Executive Senior Manager
      const seniorManager =
        teamRms[0]?.manager_name ||
        (teamName.startsWith('Unity') || teamName.includes('Zenith')
          ? 'Arijit Nath'
          : teamName.startsWith('Catlyst')
          ? 'Surajit Laha'
          : 'Niladri Bhadra');

      const isFailover = !activeCaptain || failovers.length > 0;

      return {
        teamName, // TEAM NAME REMAINS INTACT
        captainName: activeCaptain ? activeCaptain.rm_name : null,
        resignedCaptainName: resignedCaptain || null,
        seniorManager,
        totalRms: teamRms.length, // MEMBERS REMAIN INTACT
        teamMembers: teamRms.map((r) => r.rm_name),
        failoverCount: failovers.length,
        isFailover,
      };
    });
  }, [teamsList, activeRms, activeCaptainsList, inactiveRms]);

  const handleExecuteCaptainResignation = (captainNameToResign) => {
    const targetName = captainNameToResign || resigningCaptainName;
    if (!targetName) {
      alert('Please select a Team Captain to process resignation.');
      return;
    }
    const captainObj = activeRms.find((r) => r.rm_name.toLowerCase() === targetName.toLowerCase());
    if (!captainObj) return;

    const subRms = getSubordinatesOfCaptain(targetName);
    const mgr = captainObj.manager_name || 'Arijit Nath';
    const fullReason = captainSeparationNotes
      ? `${captainSeparationReason} - ${captainSeparationNotes}`
      : captainSeparationReason;

    try {
      deactivateRm(targetName, fullReason);
      setAlertMsg({
        type: 'success',
        text: `Successfully processed resignation for Team Captain "${targetName}". All ${subRms.length} subordinates now report temporarily to Senior Manager "${mgr}". Zero data loss!`,
        canRevert: true,
        revertTarget: targetName,
      });
      setCaptainSeparationNotes('');
      setTimeout(() => setAlertMsg({ type: '', text: '', canRevert: false, revertTarget: '' }), 10000);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message, canRevert: false, revertTarget: '' });
    }
  };

  const handleOpenCreateForPod = ({ teamName = '', captainName = '', managerName = 'Arijit Nath' } = {}) => {
    const cleanTeam = teamName || teamsList[0] || 'Unity-II';
    const defaultModules = getRoleStandardModules({ role: ROLES.RM });
    setFormData({
      name: '',
      email: '',
      role: ROLES.RM,
      rmName: '',
      dialerId: '',
      mobile: '',
      managerKey: managerName || 'Arijit Nath',
      captainKey: captainName || '',
      teamName: cleanTeam,
      qaScope: 'self',
      canUploadQA: false,
      canUploadTelephony: false,
      canUploadL2: false,
      permittedModules: defaultModules,
      designation: `Relationship Manager (${cleanTeam})`,
      isPhysicalOnly: false,
      initialPassword: '',
      status: 'active',
    });
    setSelectedUser(null);
    setModalMode('create');
    setAlertMsg({ type: '', text: '' });
  };

  const handleOpenCreate = () => {
    const defaultModules = getRoleStandardModules({ role: ROLES.VIEWER });
    setFormData({
      name: '',
      email: '',
      role: ROLES.VIEWER,
      rmName: '',
      dialerId: '',
      mobile: '',
      managerKey: 'all',
      captainKey: '',
      teamName: '',
      qaScope: 'self',
      canUploadQA: false,
      canUploadTelephony: false,
      canUploadL2: false,
      permittedModules: defaultModules,
      designation: '',
      initialPassword: '',
      isPhysicalOnly: false,
    });
    setAlertMsg({ type: '', text: '' });
    setModalMode('create');
  };

  const handleOpenEdit = (user) => {
    setSelectedUser(user);
    const uEmail = (user.email || '').toLowerCase();
    const isDesignatedQa = uEmail === 'arindam.centuryply@gmail.com' || uEmail === 'nabonita.roy@centuryply.com' || Boolean(user.canUploadQA);
    const isDesignatedL2 = uEmail.includes('tanmoy') || Boolean(user.canUploadL2);
    const isDesignatedTelephony = uEmail === 'arindam.centuryply@gmail.com' || Boolean(user.canUploadTelephony);
    const activePermitted = Array.isArray(user.permittedModules) && user.permittedModules.length > 0
      ? user.permittedModules
      : getRoleStandardModules(user);

    setFormData({
      name: user.name || '',
      email: user.email || '',
      role: user.role || ROLES.VIEWER,
      rmName: user.rmName || (user.role === ROLES.RM ? user.name || '' : ''),
      dialerId: user.dialerId || '',
      mobile: user.mobile || '',
      managerKey: user.managerKey || 'all',
      captainKey: user.captainKey || '',
      teamName: user.teamName || '',
      qaScope: user.qaScope || (user.role === ROLES.AUDITOR ? 'self' : 'all'),
      canUploadQA: isDesignatedQa,
      canUploadTelephony: isDesignatedTelephony,
      canUploadL2: isDesignatedL2,
      permittedModules: activePermitted,
      designation: user.designation || '',
      initialPassword: '',
      isPhysicalOnly: Boolean(user.isPhysicalOnly),
    });
    setAlertMsg({ type: '', text: '' });
    setModalMode('edit');
  };

  const togglePermittedModule = (moduleKey) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.permittedModules) ? prev.permittedModules : [];
      const updated = current.includes(moduleKey)
        ? current.filter((k) => k !== moduleKey)
        : [...current, moduleKey];
      return { ...prev, permittedModules: updated };
    });
  };

  const handleApplyRoleDefaultModules = () => {
    const standardMods = getRoleStandardModules({ role: formData.role, email: formData.email });
    setFormData((prev) => ({ ...prev, permittedModules: standardMods }));
  };

  const handleApplyAllModules = () => {
    const allMods = ['consolidated', 'divisions', 'l2', 'productivity', 'qa'];
    if (formData.role === ROLES.ADMIN) allMods.push('users');
    setFormData((prev) => ({ 
      ...prev, 
      permittedModules: allMods
    }));
  };

  const handleClearAllModules = () => {
    setFormData((prev) => ({ ...prev, permittedModules: [] }));
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      if (modalMode === 'create') {
        await createUser(formData);
        setAlertMsg({ type: 'success', text: `User ${formData.name} successfully created in cloud.` });
      } else if (modalMode === 'edit') {
        const updated = await updateUser(selectedUser.email, formData);
        if (updated) setSelectedUser(updated);
        setAlertMsg({ type: 'success', text: `User ${formData.name} updated in cloud.` });
      }
      setTimeout(() => setModalMode('none'), 1200);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Are you sure you want to permanently delete user "${user.name}"?`)) return;
    try {
      await deleteUser(user.email);
      setAlertMsg({ type: 'success', text: `User ${user.name} removed from cloud.` });
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message });
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      await toggleUserStatus(user.email);
    } catch (err) {
      alert(err.message);
    }
  };

  // Scope transfer execute
  const handleExecuteScopeTransfer = (e) => {
    e.preventDefault();
    if (!scopeTransfer.agentName) {
      alert('Please select an agent to reassign.');
      return;
    }
    try {
      updateRmMapping(
        scopeTransfer.agentName,
        scopeTransfer.targetCaptain,
        scopeTransfer.targetManager,
        scopeTransfer.targetTeam || 'Unity-II'
      );
      setAlertMsg({
        type: 'success',
        text: `Successfully reassigned ${scopeTransfer.agentName} to Franchise / Team "${scopeTransfer.targetTeam || 'Unity-II'}", Captain "${scopeTransfer.targetCaptain}" under Manager "${scopeTransfer.targetManager}". Changes synced across all dashboards!`,
      });
      setTimeout(() => setAlertMsg({ type: '', text: '' }), 4000);
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header & Tabs */}
      <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              <span>User & Supervisory Scope Governance Console</span>
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Enterprise administration: Role-Based Access Control, Account Lifecycles, and Supervisory Tree Scopes.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'users' ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            User Accounts ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('scope')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'scope' ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Supervisory Scope
          </button>
          <button
            onClick={() => setActiveTab('captain-resignation')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${
              activeTab === 'captain-resignation'
                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20'
                : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/40 border border-amber-300/80 dark:border-amber-800/80'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
            <span>Captain Resignation & Succession</span>
            {failoverAgents.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" title={`${failoverAgents.length} agents in failover mode`} />
            )}
          </button>
          <button
            onClick={() => setActiveTab('offboard')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1.5 ${
              activeTab === 'offboard' ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserMinus className="w-3.5 h-3.5" />
            <span>Remove / Offboard Employee {inactiveRms.length > 0 ? `(${inactiveRms.length})` : ''}</span>
          </button>
          <button
            onClick={() => setActiveTab('roles')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'roles' ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Role Matrix
          </button>
          <button
            onClick={() => setActiveTab('public-modules')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1.5 cursor-pointer ${
              activeTab === 'public-modules' ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-indigo-500" />
            <span>Public Module Gates</span>
          </button>
          <button
            onClick={() => setActiveTab('login-logs')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1.5 cursor-pointer ${
              activeTab === 'login-logs' ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-cyan-500" />
            <span>Login Logs ({(loginLogs || []).length})</span>
          </button>
          {currentUser?.role === ROLES.ADMIN && (
            <button
              onClick={() => setActiveTab('backups')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1.5 cursor-pointer ${
                activeTab === 'backups' ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Database className="w-3.5 h-3.5 text-emerald-500" />
              <span>Daily Backups ({(backups || []).length})</span>
            </button>
          )}
        </div>
      </div>

      {alertMsg.text && (
        <div className={`p-4 rounded-xl text-xs font-medium border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm ${
          alertMsg.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200' 
            : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
        }`}>
          <div className="flex items-center space-x-2">
            {alertMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            <span className="font-semibold">{alertMsg.text}</span>
          </div>
          {alertMsg.canRevert && alertMsg.revertTarget && (
            <button
              onClick={() => handleRevertOffboard(alertMsg.revertTarget)}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 shrink-0 self-end sm:self-auto shadow-md shadow-emerald-700/20"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Revert Offboarding Mistake</span>
            </button>
          )}
        </div>
      )}

      {/* TAB 1: USER ACCOUNTS CRUD */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          
          {/* Controls Bar */}
          <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search user, email, role..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-900 dark:text-white"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
              >
                <option value="all">All Roles</option>
                <option value={ROLES.ADMIN}>Super Admin</option>
                <option value={ROLES.MANAGER}>Senior Manager</option>
                <option value={ROLES.CAPTAIN}>Team Captain</option>
                <option value={ROLES.RM}>Relationship Manager (RM)</option>
                <option value={ROLES.AUDITOR}>QA Auditor</option>
                <option value={ROLES.HR_TRAINER}>HR / Trainer</option>
                <option value={ROLES.TRAINER}>Trainer</option>
                <option value={ROLES.VIEWER}>Executive Viewer</option>
              </select>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {missingLoginRms.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleSyncMissingLogins('')}
                  className="flex items-center space-x-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
                  title="Create User Accounts for active RM Directory / Team members missing a login"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Sync Missing Logins ({missingLoginRms.length})</span>
                </button>
              )}
              <button
                onClick={handleOpenCreate}
                className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 transition-all cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create New User</span>
              </button>
            </div>
          </div>

          {/* Users Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role &amp; Designation</th>
                  <th className="py-3 px-4">Supervisory Scope</th>
                  <th className="py-3 px-4">Upload &amp; Ingestion Rights</th>
                  <th className="py-3 px-4">Credentials &amp; PIN</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((user) => {
                  const roleDef = ROLE_DEFINITIONS[user.role] || ROLE_DEFINITIONS[ROLES.VIEWER];
                  const userUploadTabs = getAllowedUploadTabs(user);
                  const isDevUser = user.email === 'kushal.centuryply@gmail.com' || (user.role === ROLES.ADMIN && !user.email?.includes('tanmoy'));

                  return (
                    <tr key={user.email} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                          <span>{user.name}</span>
                          {user.isProtected && <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">{user.email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded-md font-semibold text-[10px] border ${roleDef.badgeColor}`}>
                          {roleDef.label}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-0.5">{user.designation}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-medium">
                        {user.role === ROLES.ADMIN ? (
                          <span className="font-semibold text-purple-600 dark:text-purple-400">All Enterprise Divisions</span>
                        ) : user.role === ROLES.MANAGER ? (
                          <div>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50">
                              Division: {user.managerKey}
                            </span>
                          </div>
                        ) : user.role === ROLES.CAPTAIN ? (
                          <div>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                              Team: {user.teamName || user.captainKey} {user.dialerId ? `• ${user.dialerId}` : ''}
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">Mgr: {user.managerKey}</div>
                          </div>
                        ) : user.role === ROLES.RM ? (
                          <div>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/50">
                              RM: {user.teamName || 'Digital Joy'} {user.dialerId ? `• ${user.dialerId}` : ''}
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Cap: {user.captainKey || '—'} • Mgr: {user.managerKey || '—'}
                            </div>
                          </div>
                        ) : user.role === ROLES.AUDITOR ? (
                          <div>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                              QA Scope: {user.qaScope === 'all' ? 'Lead / Global' : 'Self-Scoped'}
                            </span>
                          </div>
                        ) : (
                          <span>{user.managerKey === 'all' ? 'Enterprise' : user.managerKey}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {isDevUser ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 inline-flex items-center gap-1">
                            <span>✓ Full Ingestion (4 Sources)</span>
                          </span>
                        ) : userUploadTabs.includes('dialer') || userUploadTabs.includes('telephony') || userUploadTabs.includes('qa') ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 inline-flex items-center gap-1">
                            <span>✓ {[userUploadTabs.includes('dialer') && 'Dialer', userUploadTabs.includes('telephony') && 'Telephony', userUploadTabs.includes('qa') && 'QA'].filter(Boolean).join(' & ')}</span>
                          </span>
                        ) : userUploadTabs.includes('l2') ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 inline-flex items-center gap-1">
                            <span>✓ L2 Financials Only</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                            View-Only (No Uploads)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                        <div>
                          {user.mustChangePassword && !user.passwordChanged
                            ? <span className="text-amber-600 dark:text-amber-400 font-semibold">Default (Reset Pending)</span>
                            : <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Secured (Hashed)</span>}
                        </div>
                        <div className="text-slate-400 text-[10px]">Auth: Server Scrypt</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleToggleStatus(user)}
                          disabled={user.isProtected}
                          className={`flex items-center space-x-1 font-semibold text-[11px] ${
                            user.status === 'active' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {user.status === 'active' ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                          <span className="capitalize">{user.status}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        <button
                          onClick={() => handleOpenEdit(user)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Edit User"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {!user.isProtected && (
                          <button
                            onClick={() => handleDelete(user)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                            title="Delete User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SUPERVISORY & CAPTAIN SCOPE ASSIGNMENT */}
      {activeTab === 'scope' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left: Reassignment Action Card */}
          <div className="lg:col-span-1 bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <GitBranch className="w-4 h-4 text-purple-600" />
                <span>Supervisory Scope Assignment</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Reassign an active Relationship Manager / Agent to a new Team Captain or Senior Manager.
              </p>
            </div>

            <form onSubmit={handleExecuteScopeTransfer} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Relationship Manager (Agent)
                </label>
                <select
                  value={scopeTransfer.agentName}
                  onChange={(e) => {
                    const agent = e.target.value;
                    const matched = rmDirectory.find((r) => r.rm_name === agent);
                    setScopeTransfer((prev) => ({
                      ...prev,
                      agentName: agent,
                      targetTeam: matched?.team_name || prev.targetTeam || 'Unity-II',
                      targetCaptain: matched?.captain_name || prev.targetCaptain || 'Arshi Afreen Jamal',
                      targetManager: matched?.manager_name || prev.targetManager || 'Arijit Nath',
                    }));
                  }}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white font-medium"
                  required
                >
                  <option value="">-- Choose Agent from {activeRms.length} Active RMs --</option>
                  {activeRms.map((rm) => (
                    <option key={rm.id || rm.rm_name} value={rm.rm_name}>
                      {rm.rm_name} ({rm.team_name || 'Unity-II'} • {rm.captain_name || 'Direct'} • {rm.manager_name || 'General'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Franchise / Team
                </label>
                <select
                  value={scopeTransfer.targetTeam}
                  onChange={(e) => setScopeTransfer((prev) => ({ ...prev, targetTeam: e.target.value }))}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white font-semibold"
                >
                  {teamsList.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Senior Manager
                </label>
                <select
                  value={scopeTransfer.targetManager}
                  onChange={(e) => setScopeTransfer((prev) => ({ ...prev, targetManager: e.target.value }))}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white"
                >
                  {managersList.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Team Captain
                </label>
                <select
                  value={scopeTransfer.targetCaptain}
                  onChange={(e) => setScopeTransfer((prev) => ({ ...prev, targetCaptain: e.target.value }))}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white"
                >
                  {captainsList.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Effective Transfer Date
                </label>
                <input
                  type="date"
                  value={scopeTransfer.effectiveDate}
                  onChange={(e) => setScopeTransfer((prev) => ({ ...prev, effectiveDate: e.target.value }))}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 transition-all flex items-center justify-center space-x-2"
              >
                <Save className="w-4 h-4" />
                <span>Confirm Scope Transfer</span>
              </button>
            </form>
          </div>

          {/* Right: Live Organizational Tree View */}
          <div className="lg:col-span-2 bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-purple-600" />
                  <span>Live Supervisory Hierarchy Tree</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Senior Managers › Team Captains › Assigned Relationship Managers
                </p>
              </div>
              <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 font-mono">
                {activeRms.length} Active Agents{inactiveRms.length > 0 ? ` • ${inactiveRms.length} Offboarded` : ''}
              </span>
            </div>

            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
              {managersList.map((mgr) => {
                const caps = hierarchy.tree?.[mgr] || {};
                return (
                  <div key={mgr} className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-900/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <span className="font-bold text-slate-900 dark:text-white text-sm">{mgr}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-semibold">
                          Senior Manager
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {Object.keys(caps).length} Teams / Pods
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-4 border-l-2 border-blue-200 dark:border-blue-900/60">
                      {Object.entries(caps).map(([captain, agents]) => (
                        <div key={captain} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3 space-y-1.5 shadow-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-slate-900 dark:text-white flex items-center space-x-1">
                              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                              <span>{captain}</span>
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {(agents || []).length} RMs
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1 pt-1">
                            {(agents || []).slice(0, 6).map((ag) => (
                              <span key={ag} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {ag}
                              </span>
                            ))}
                            {(agents || []).length > 6 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                                +{(agents || []).length - 6} more
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

      {/* TAB: CAPTAIN RESIGNATION & SUCCESSION PROTOCOL */}
      {activeTab === 'captain-resignation' && (
        <div className="space-y-6">
          
          {/* Hero Banner */}
          <div className="bg-gradient-to-r from-amber-900/10 via-slate-900/5 to-amber-900/10 dark:from-amber-950/40 dark:via-slate-900/60 dark:to-slate-900/30 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center space-x-2">
                <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                  <ShieldAlert className="w-5 h-5" />
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Team Captain Resignation & Succession Protocol
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 flex items-center space-x-1">
                  <Sparkles className="w-3 h-3" />
                  <span>Auto-Failover to Senior Manager</span>
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                When a Team Captain resigns, their subordinate agents <strong>automatically and temporarily report directly to their immediate Senior Manager</strong> so operations, call queues, and L2 audits continue without interruption. Once leadership selects a successor, promote that employee to Captain to re-establish the pod.
              </p>
            </div>

            {/* Quick Summary Pill */}
            <div className="flex items-center space-x-2 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs shadow-sm self-stretch md:self-auto justify-around">
              <div className="text-center px-3 border-r border-slate-100 dark:border-slate-800">
                <div className="text-[10px] text-slate-400 font-semibold uppercase">Active Captains</div>
                <div className="text-lg font-black text-amber-600 dark:text-amber-400">{activeCaptainsList.length}</div>
              </div>
              <div className="text-center px-3 border-r border-slate-100 dark:border-slate-800">
                <div className="text-[10px] text-slate-400 font-semibold uppercase">In Failover</div>
                <div className="text-lg font-black text-rose-600 dark:text-rose-400">{failoverAgents.length}</div>
              </div>
              <div className="text-center px-3">
                <div className="text-[10px] text-slate-400 font-semibold uppercase">Active Teams</div>
                <div className="text-lg font-black text-purple-600 dark:text-purple-400">{podsOverview.length}</div>
              </div>
            </div>
          </div>

          {/* Pod Status Overview Grid */}
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center space-x-1.5">
                  <Building2 className="w-4 h-4 text-amber-500" />
                  <span>Live Pod Leadership Status & Failover Health</span>
                </h3>
                <span className="text-[11px] text-slate-400">{podsOverview.length} Operational Digital Teams</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCreateTeamModalOpen(true)}
                  className="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-600/20 transition-all flex items-center space-x-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Create New Team</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenCreateForPod({ teamName: teamsList[0] || 'Unity-II', captainName: '', managerName: 'Arijit Nath' })}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-semibold transition-all flex items-center space-x-1.5 border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>+ Add Team Member (RM)</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {podsOverview.map((pod) => (
                <div
                  key={pod.teamName}
                  className={`p-3.5 rounded-xl border text-xs transition-all flex flex-col justify-between ${
                    pod.isFailover
                      ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/60'
                      : 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center space-x-1.5">
                        <span className="font-bold text-slate-900 dark:text-white text-sm">{pod.teamName}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-mono">
                          Digital Team
                        </span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRemovingPod(pod);
                            const otherTeams = teamsList.filter((t) => t !== pod.teamName);
                            setRemoveTeamData({
                              action: 'reassign',
                              targetTeam: otherTeams[0] || 'Unity-II',
                              targetCaptain: '',
                              targetManager: 'Arijit Nath',
                            });
                            setRemoveTeamModalOpen(true);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title={`Remove / Dissolve pod "${pod.teamName}"`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            pod.isFailover ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                          }`}
                          title={pod.isFailover ? 'Captain resigned - Under Senior Manager failover' : 'Active Team'}
                        />
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Senior Manager: <strong className="text-slate-700 dark:text-slate-300">{pod.seniorManager}</strong>
                    </div>
                    <div className="text-[11px] mt-1.5">
                      {pod.captainName ? (
                        <div>
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold block">
                            Captain: {pod.captainName}
                          </span>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {pod.totalRms} Active RMs in team
                          </div>
                        </div>
                      ) : (
                        <div className="p-2 rounded-lg bg-amber-100/70 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800">
                          <span className="text-amber-800 dark:text-amber-300 font-bold block text-[11px]">
                            ⚠️ Captain Resigned{pod.resignedCaptainName ? ` (${pod.resignedCaptainName})` : ''}
                          </span>
                          <span className="text-[10px] text-amber-700 dark:text-amber-400 block mt-0.5">
                            Team "{pod.teamName}" & {pod.totalRms} members intact under Senior Manager {pod.seniorManager}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between gap-1.5">
                    {pod.captainName ? (
                      <button
                        onClick={() => {
                          setResigningCaptainName(pod.captainName);
                        }}
                        className="text-[10px] font-bold text-amber-600 hover:text-amber-700 dark:text-amber-400 flex items-center space-x-1"
                      >
                        <span>Select to Resign →</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setPromotionData((prev) => ({
                            ...prev,
                            targetTeam: pod.teamName,
                            assignedAgents: activeRms
                              .filter((r) => (r.team_name || '').toLowerCase() === pod.teamName.toLowerCase())
                              .map((r) => r.rm_name),
                          }));
                          setPromotionModalOpen(true);
                        }}
                        className="text-[10px] font-bold text-purple-600 hover:text-purple-700 dark:text-purple-400 flex items-center space-x-1"
                      >
                        <span>Promote Successor →</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenCreateForPod({
                        teamName: pod.teamName,
                        captainName: pod.captainName || '',
                        managerName: pod.seniorManager || 'Arijit Nath',
                      })}
                      className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center space-x-1 shrink-0 cursor-pointer"
                      title={`Add or assign RM to ${pod.teamName}`}
                    >
                      <Plus className="w-3 h-3 text-purple-500" />
                      <span>Member</span>
                    </button>
                  </div>
                </div>
              ))}

              {/* + Create New Digital Team Dashed Card */}
              <button
                type="button"
                onClick={() => setCreateTeamModalOpen(true)}
                className="p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-800 hover:border-purple-500 dark:hover:border-purple-500 bg-slate-50/40 dark:bg-slate-900/20 hover:bg-purple-50/40 dark:hover:bg-purple-950/20 transition-all flex flex-col items-center justify-center space-y-2 text-center group cursor-pointer min-h-[140px]"
              >
                <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-xs text-slate-800 dark:text-slate-200 block">
                    + Create New Digital Team
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Designate Captain & Add Members
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Dual Action Consoles */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Console 1: Execute Captain Resignation */}
            <div className="bg-white dark:bg-[#0e1320] border border-amber-200/80 dark:border-amber-900/40 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center space-x-2">
                <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                  <UserMinus className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Step 1: Process Captain Resignation
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Safely separate a Team Captain and auto-route their team to the Senior Manager.
                  </p>
                </div>
              </div>

              {/* Form */}
              <div className="space-y-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Select Team Captain
                  </label>
                  <select
                    value={resigningCaptainName}
                    onChange={(e) => setResigningCaptainName(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {activeCaptainsList.map((capt) => {
                      const count = getSubordinatesOfCaptain(capt.rm_name).length;
                      return (
                        <option key={capt.rm_name} value={capt.rm_name}>
                          {capt.rm_name} ({capt.team_name} • {count} Supervised RMs • Mgr: {capt.manager_name})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Subordinates & Failover Preview */}
                {(() => {
                  const targetCapt = activeRms.find(
                    (r) => r.rm_name.toLowerCase() === (resigningCaptainName || '').toLowerCase()
                  );
                  const subRms = getSubordinatesOfCaptain(resigningCaptainName);
                  const mgrName = targetCapt?.manager_name || 'Arijit Nath';
                  return (
                    <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-900 dark:text-amber-200">
                          Supervised Pod Members ({subRms.length} RMs):
                        </span>
                        <span className="text-[10px] text-amber-700 dark:text-amber-400 font-mono">
                          Team: {targetCapt?.team_name || 'Unity-II'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                        {subRms.map((rm) => (
                          <span
                            key={rm.rm_name}
                            className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/80 text-[11px] text-slate-800 dark:text-slate-200"
                          >
                            {rm.rm_name}
                          </span>
                        ))}
                      </div>
                      <div className="pt-2 border-t border-amber-200/70 dark:border-amber-800/60 text-amber-900 dark:text-amber-300 font-medium text-[11px] space-y-1.5">
                        <div className="flex items-start space-x-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>Team Name & Members Intact:</strong> The team name <strong>"{targetCapt?.team_name || 'Unity-II'}"</strong> and all <strong>{subRms.length} members</strong> remain 100% intact as a cohesive unit.
                          </span>
                        </div>
                        <div className="flex items-start space-x-1.5">
                          <ArrowRight className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>Failover Destination:</strong> Team temporarily reports directly to Senior Manager <strong>{mgrName}</strong> until a replacement captain is selected. Zero tickets or calls orphaned.
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Separation Reason
                  </label>
                  <select
                    value={captainSeparationReason}
                    onChange={(e) => setCaptainSeparationReason(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Resignation / Separation">Official Resignation / Separation</option>
                    <option value="Career Advancement / Better Offer">Career Advancement / External Offer</option>
                    <option value="Personal Reasons / Relocation">Personal Reasons / Relocation</option>
                    <option value="Internal Department Transfer">Internal Department Transfer</option>
                    <option value="Health / Medical Leave">Health / Extended Medical Leave</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Handover Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={captainSeparationNotes}
                    onChange={(e) => setCaptainSeparationNotes(e.target.value)}
                    placeholder="e.g. Completed handover meeting with Senior Manager"
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleExecuteCaptainResignation(resigningCaptainName)}
                  disabled={!resigningCaptainName}
                  className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-600/20 transition-all flex items-center justify-center space-x-2"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>Execute Captain Resignation & Failover to Manager</span>
                </button>
              </div>
            </div>

            {/* Console 2: Succession & Leadership Promotion */}
            <div className="bg-white dark:bg-[#0e1320] border border-purple-200/80 dark:border-purple-900/40 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center space-x-2">
                <span className="p-2 rounded-xl bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Step 2: Leadership Succession & Role Promotion
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Once a replacement is selected, promote that employee to Captain or Senior Manager.
                  </p>
                </div>
              </div>

              {/* Promotion Form */}
              <form onSubmit={handleConfirmPromotion} className="space-y-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Select Employee to Promote
                  </label>
                  <select
                    value={promotionData.candidateName}
                    onChange={(e) => {
                      const candidate = e.target.value;
                      const matched = activeRms.find((r) => r.rm_name === candidate);
                      const currentTeam = matched?.team_name || 'Unity-II';
                      // Auto-select subordinate agents from that team
                      const teamAgents = activeRms
                        .filter(
                          (r) =>
                            (r.team_name || '').toLowerCase() === currentTeam.toLowerCase() &&
                            r.rm_name.toLowerCase() !== candidate.toLowerCase()
                        )
                        .map((r) => r.rm_name);
                      setPromotionData((prev) => ({
                        ...prev,
                        candidateName: candidate,
                        targetTeam: currentTeam,
                        assignedAgents: teamAgents,
                      }));
                    }}
                    required
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">-- Choose Candidate from {activeRms.length} Active RMs --</option>
                    {activeRms.map((rm) => (
                      <option key={rm.rm_name} value={rm.rm_name}>
                        {rm.rm_name} ({rm.team_name} • Current Supervisor: {rm.captain_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Promote To Role
                    </label>
                    <select
                      value={promotionData.targetRole}
                      onChange={(e) =>
                        setPromotionData((prev) => ({ ...prev, targetRole: e.target.value }))
                      }
                      className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white font-medium"
                    >
                      <option value="captain">Team Captain (Leads a Pod)</option>
                      <option value="manager">Senior Manager (Executive)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Target Franchise / Team
                    </label>
                    <select
                      value={promotionData.targetTeam}
                      onChange={(e) => {
                        const newTeam = e.target.value;
                        const teamAgents = activeRms
                          .filter(
                            (r) =>
                              (r.team_name || '').toLowerCase() === newTeam.toLowerCase() &&
                              r.rm_name.toLowerCase() !== (promotionData.candidateName || '').toLowerCase()
                          )
                          .map((r) => r.rm_name);
                        setPromotionData((prev) => ({
                          ...prev,
                          targetTeam: newTeam,
                          assignedAgents: teamAgents,
                        }));
                      }}
                      className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white font-medium"
                    >
                      {teamsList.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Subordinate Agent Selection Checkboxes */}
                {promotionData.targetRole === 'captain' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Assign Team Members to New Captain ({promotionData.assignedAgents.length} selected):
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const allTeam = activeRms
                            .filter(
                              (r) =>
                                (r.team_name || '').toLowerCase() ===
                                  (promotionData.targetTeam || 'Unity-II').toLowerCase() &&
                                r.rm_name.toLowerCase() !==
                                  (promotionData.candidateName || '').toLowerCase()
                            )
                            .map((r) => r.rm_name);
                          setPromotionData((prev) => ({ ...prev, assignedAgents: allTeam }));
                        }}
                        className="text-[10px] text-purple-600 hover:text-purple-700 font-bold"
                      >
                        Select All Team
                      </button>
                    </div>
                    <div className="max-h-36 overflow-y-auto p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1 text-xs">
                      {activeRms
                        .filter(
                          (r) =>
                            r.rm_name.toLowerCase() !== (promotionData.candidateName || '').toLowerCase()
                        )
                        .map((rm) => {
                          const isChecked = promotionData.assignedAgents.includes(rm.rm_name);
                          return (
                            <label
                              key={rm.rm_name}
                              className="flex items-center space-x-2 p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-800 dark:text-slate-200"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setPromotionData((prev) => ({
                                    ...prev,
                                    assignedAgents: checked
                                      ? [...prev.assignedAgents, rm.rm_name]
                                      : prev.assignedAgents.filter((a) => a !== rm.rm_name),
                                  }));
                                }}
                                className="rounded text-purple-600 focus:ring-purple-500"
                              />
                              <span className="font-medium">{rm.rm_name}</span>
                              <span className="text-[10px] text-slate-400">
                                ({rm.team_name} • Current: {rm.captain_name})
                              </span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!promotionData.candidateName}
                  className="w-full py-2.5 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 transition-all flex items-center justify-center space-x-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Confirm Promotion & Reassign Pod</span>
                </button>
              </form>
            </div>
          </div>

          {/* Accidental Resignation & Offboarding Revert Center */}
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                  <RotateCcw className="w-4 h-4 text-emerald-600" />
                  <span>Accidental Resignation & Offboarding Revert Center</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Revert any accidental separation or resignation with 1 click. Restores the employee to active operations and reinstates all original pod hierarchy.
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                {inactiveRms.length} Offboarded Records
              </span>
            </div>

            {inactiveRms.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4">Employee</th>
                      <th className="py-2.5 px-4">Role / Pod</th>
                      <th className="py-2.5 px-4">Separation Date & Reason</th>
                      <th className="py-2.5 px-4 text-right">Revert Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {inactiveRms.map((rm) => (
                      <tr key={rm.rm_name} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{rm.rm_name}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{rm.dialer_id || rm.rm_name}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rm.wasCaptain ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}>
                            {rm.wasCaptain ? 'Team Captain' : rm.designation || 'Relationship Manager'}
                          </span>
                          <div className="text-[11px] text-slate-500 mt-0.5">{rm.team_name} • Sup: {rm.captain_name || 'Direct'}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                          <div className="font-medium">{rm.deactivatedAt || rm.deactivationDate || 'Recent'}</div>
                          <div className="text-[11px] text-slate-400 italic">{rm.deactivationReason || 'Resignation'}</div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleRevertOffboard(rm.rm_name)}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm ml-auto"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Revert Resignation</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center bg-slate-50/50 dark:bg-slate-900/20 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  All Staff & Team Captains are Active
                </div>
                <div className="text-[11px] text-slate-400 mt-1 max-w-md mx-auto">
                  There are no separated or offboarded employees requiring restoration. If an employee is offboarded by mistake in the future, their restoration card will appear here for 1-click reinstatement.
                </div>
              </div>
            )}
          </div>

        </div>
      )}

      {/* TAB: EMPLOYEE SOFT OFFBOARDING / DEACTIVATION (Zero Database Impact) */}
      {activeTab === 'offboard' && (
        <div className="space-y-6">
          
          {/* Quick Nav Banner to Captain Resignation */}
          <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-2 text-amber-900 dark:text-amber-200 font-medium">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Looking to process a Team Captain's resignation with auto-failover to Senior Manager?</span>
            </div>
            <button
              onClick={() => setActiveTab('captain-resignation')}
              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm shrink-0 self-end sm:self-auto"
            >
              Go to Captain Resignation Tab →
            </button>
          </div>
          
          {/* Hero Explanatory Banner */}
          <div className="bg-gradient-to-r from-purple-900/10 via-slate-900/5 to-slate-900/10 dark:from-purple-950/40 dark:via-slate-900/60 dark:to-slate-900/30 border border-purple-200 dark:border-purple-900/50 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center space-x-2">
                <span className="p-2 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                  <Database className="w-5 h-5" />
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Employee Separation & Soft Offboarding Console
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center space-x-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Zero Database Impact Guarantee</span>
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Safely offboard departing or reassigned staff from active operational lists (new QA scorecards, live dialer queues, and supervisory reassignments). 
                <strong> 100% of historical data is preserved:</strong> past sales tickets, call records, and completed audits remain permanently retained and verifiable in the database.
              </p>
            </div>

            {/* Quick Summary Pill */}
            <div className="flex items-center space-x-2 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs shadow-sm self-stretch md:self-auto justify-around">
              <div className="text-center px-3 border-r border-slate-100 dark:border-slate-800">
                <div className="text-[10px] text-slate-400 font-semibold uppercase">Active RMs</div>
                <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">{activeRms.length}</div>
              </div>
              <div className="text-center px-3 border-r border-slate-100 dark:border-slate-800">
                <div className="text-[10px] text-slate-400 font-semibold uppercase">Offboarded</div>
                <div className="text-lg font-black text-amber-600 dark:text-amber-400">{inactiveRms.length}</div>
              </div>
              <div className="text-center px-3">
                <div className="text-[10px] text-slate-400 font-semibold uppercase">Audits Preserved</div>
                <div className="text-lg font-black text-purple-600 dark:text-purple-400">{(qaAudits || []).length}</div>
              </div>
            </div>
          </div>

          {/* Accidental Offboarding Protection Banner */}
          {lastOffboardAction && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center space-x-2.5">
                <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                    <span>Accidental Offboarding Protection</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-200/70 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-mono">
                      1-Click Revert Ready
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Recently offboarded <strong>{lastOffboardAction.rmName}</strong>
                    {lastOffboardAction.wasCaptain
                      ? ` (Team Captain — ${lastOffboardAction.affectedSubordinateNames?.length || 0} agents temporarily reporting to Senior Manager ${lastOffboardAction.immediateManager})`
                      : ''}. Offboarded by mistake?
                  </div>
                </div>
              </div>
              <button
                onClick={() => handleRevertOffboard(lastOffboardAction.rmName)}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 self-end sm:self-auto shadow-md shadow-amber-600/20 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Revert Offboarding Mistake</span>
              </button>
            </div>
          )}

          {/* Controls Bar & Subtabs */}
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Sub-tab Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800">
                <button
                  onClick={() => setOffboardSubTab('active')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${
                    offboardSubTab === 'active'
                      ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Active Operations Roster ({activeRms.length})</span>
                </button>
                <button
                  onClick={() => setOffboardSubTab('archived')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${
                    offboardSubTab === 'archived'
                      ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5 text-amber-500" />
                  <span>Offboarded / Inactive Archive ({inactiveRms.length})</span>
                </button>
              </div>

              <button
                onClick={() => {
                  setPromotionData({
                    candidateName: activeRms[0]?.rm_name || '',
                    targetRole: 'captain',
                    targetTeam: 'Unity-II',
                    assignedAgents: [],
                  });
                  setPromotionModalOpen(true);
                }}
                className="px-3.5 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 transition-all flex items-center space-x-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Promote to Captain / Manager</span>
              </button>
            </div>

            {/* Search Box */}
            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={offboardSearch}
                onChange={(e) => setOffboardSearch(e.target.value)}
                placeholder="Search RM, franchise, captain..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Sub-tab 1: Active Roster */}
          {offboardSubTab === 'active' && (
            <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                    <UserCheck className="w-4 h-4 text-emerald-500" />
                    <span>Active Relationship Managers in Live System</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click "Deactivate Employee" to soft-remove any agent who has left or separated. Past tickets and audits remain 100% intact.
                  </p>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  Showing {filteredActiveRms.length} of {activeRms.length} Active
                </span>
              </div>

              <div className="overflow-x-auto max-h-[550px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase tracking-wider z-10">
                    <tr>
                      <th className="py-3 px-4">Employee / RM Name</th>
                      <th className="py-3 px-4">Franchise / Team</th>
                      <th className="py-3 px-4">Team Captain & Senior Manager</th>
                      <th className="py-3 px-4">Historical Data Protection</th>
                      <th className="py-3 px-4 text-right">Operational Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredActiveRms.map((rm) => {
                      const rmAuditsCount = (qaAudits || []).filter(
                        (a) => (a.rm_name || '').toLowerCase() === rm.rm_name.toLowerCase()
                      ).length;
                      return (
                        <tr key={rm.id || rm.rm_name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                              <span>{rm.rm_name}</span>
                              <span className="w-2 h-2 rounded-full bg-emerald-500" title="Active"></span>
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              Dialer ID: {rm.dialer_id || 'N/A'} • ID: #{rm.id}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-md font-semibold text-[11px] bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                              {rm.team_name || 'Unity-II'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                            <div className="font-medium text-xs">{rm.captain_name || 'Direct Supervision'}</div>
                            <div className="text-[11px] text-slate-500">Mgr: {rm.manager_name || 'General Management'}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center space-x-1 text-slate-600 dark:text-slate-400 text-[11px]">
                              <Database className="w-3.5 h-3.5 text-blue-500" />
                              <span>{rmAuditsCount} QA Audits Logged</span>
                            </div>
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                              ✓ Historical records locked & preserved
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                setDeactivatingRm(rm);
                                setDeactivateReason('Resignation / Separation');
                                setCustomDeactivateNote('');
                              }}
                              className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-bold text-xs transition-all flex items-center space-x-1.5 ml-auto"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              <span>Deactivate Employee</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-tab 2: Offboarded / Inactive Archive */}
          {offboardSubTab === 'archived' && (
            <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                    <Archive className="w-4 h-4 text-amber-500" />
                    <span>Offboarded / Inactive Employees Archive</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    These employees are hidden from active scorecard dropdowns. All historical audits, tickets, and logs remain 100% preserved.
                  </p>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  {inactiveRms.length} Offboarded
                </span>
              </div>

              {inactiveRms.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                    No Employees Currently Offboarded
                  </h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    All {rmDirectory.length} Relationship Managers are active in operational lists. When an employee is soft-deactivated, they will appear here with full restore options.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[550px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase tracking-wider z-10">
                      <tr>
                        <th className="py-3 px-4">Employee / RM Name</th>
                        <th className="py-3 px-4">Last Franchise / Team</th>
                        <th className="py-3 px-4">Last Captain & Manager</th>
                        <th className="py-3 px-4">Separation Reason & Date</th>
                        <th className="py-3 px-4">Database History</th>
                        <th className="py-3 px-4 text-right">Restore Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredInactiveRms.map((rm) => {
                        const rmAuditsCount = (qaAudits || []).filter(
                          (a) => (a.rm_name || '').toLowerCase() === rm.rm_name.toLowerCase()
                        ).length;
                        return (
                          <tr key={rm.id || rm.rm_name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors bg-amber-50/20 dark:bg-amber-950/10">
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                                <span>{rm.rm_name}</span>
                                <span className="px-1.5 py-0.5 rounded text-[9px] bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase">
                                  Offboarded
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                Dialer ID: {rm.dialer_id || 'N/A'} • ID: #{rm.id}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded-md font-semibold text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {rm.team_name || 'Unity-II'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                              <div className="font-medium text-xs">{rm.captain_name || 'Direct'}</div>
                              <div className="text-[11px] text-slate-500">Mgr: {rm.manager_name || 'General'}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900 dark:text-slate-200">
                                {rm.deactivationReason || 'Separated / Soft Offboarded'}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                Date: {rm.deactivatedAt ? rm.deactivatedAt.slice(0, 10) : 'Recent'}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
                                <Database className="w-3.5 h-3.5" />
                                <span>{rmAuditsCount} Past Audits Preserved</span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                100% database integrity maintained
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => handleRevertOffboard(rm.rm_name)}
                                className="px-3.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-bold text-xs transition-all flex items-center space-x-1.5 ml-auto shadow-sm"
                                title="Revert offboarding and reinstate employee"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Revert Offboarding</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* TAB: USER LOGIN & LOGOUT AUDIT LOGS */}
      {activeTab === 'login-logs' && (() => {
        const allLogs = Array.isArray(loginLogs) ? loginLogs : [];
        const fmtDt = (iso) => {
          if (!iso) return '—';
          try {
            return new Date(iso).toLocaleString('en-IN', {
              year: 'numeric',
              month: 'short',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true,
              timeZone: 'Asia/Kolkata',
            });
          } catch {
            return iso;
          }
        };
        const fmtDur = (inIso, outIso) => {
          if (!inIso || !outIso) return '—';
          const diffSec = Math.max(0, Math.floor((new Date(outIso) - new Date(inIso)) / 1000));
          const h = Math.floor(diffSec / 3600);
          const m = Math.floor((diffSec % 3600) / 60);
          const s = diffSec % 60;
          return `${h > 0 ? `${h}h ` : ''}${m}m ${s}s`;
        };
        const q = loginLogSearch.trim().toLowerCase();
        const filteredLogs = allLogs.filter((l) => {
          if (loginLogRole !== 'all' && l.role !== loginLogRole) return false;
          if (loginLogDate && !(l.loginAt || '').startsWith(loginLogDate)) return false;
          if (q) {
            const match =
              (l.userName || '').toLowerCase().includes(q) ||
              (l.email || '').toLowerCase().includes(q) ||
              (l.teamName || '').toLowerCase().includes(q);
            if (!match) return false;
          }
          return true;
        });

        const summaryMap = new Map();
        for (const l of filteredLogs) {
          const key = (l.email || l.userName || 'unknown').toLowerCase();
          if (!summaryMap.has(key)) {
            summaryMap.set(key, {
              userName: l.userName || 'Unknown',
              email: l.email || '',
              role: l.role || '',
              teamName: l.teamName || '',
              totalLogins: 0,
              lastLoginAt: l.loginAt || null,
              lastLogoutAt: l.logoutAt || null,
              activeSessions: 0,
            });
          }
          const rec = summaryMap.get(key);
          rec.totalLogins += 1;
          if (!rec.lastLoginAt || (l.loginAt && l.loginAt > rec.lastLoginAt)) {
            rec.lastLoginAt = l.loginAt;
          }
          if (l.logoutAt && (!rec.lastLogoutAt || l.logoutAt > rec.lastLogoutAt)) {
            rec.lastLogoutAt = l.logoutAt;
          }
          if (!l.logoutAt) rec.activeSessions += 1;
        }
        const summaryRows = Array.from(summaryMap.values()).sort((a, b) => b.totalLogins - a.totalLogins);
        const activeCount = filteredLogs.filter((l) => !l.logoutAt).length;

        const handleExportSessionsCsv = () => {
          const rows = filteredLogs.map((l) => ({
            'User Name': l.userName || '',
            'Email': l.email || '',
            'Role': ROLE_DEFINITIONS[l.role]?.label || l.role || '',
            'Team': l.teamName || '',
            'Login Date & Time (IST)': fmtDt(l.loginAt),
            'Logout Date & Time (IST)': l.logoutAt ? fmtDt(l.logoutAt) : 'Active / Not Logged Out',
            'Session Duration': fmtDur(l.loginAt, l.logoutAt),
            'Status': l.logoutAt ? 'Logged Out' : 'Active Session',
          }));
          exportToCsv(`login_session_logs_${new Date().toISOString().slice(0, 10)}.csv`, rows);
        };

        const handleExportSummaryCsv = () => {
          const rows = summaryRows.map((s) => ({
            'User Name': s.userName,
            'Email': s.email,
            'Role': ROLE_DEFINITIONS[s.role]?.label || s.role,
            'Team': s.teamName,
            'Total Logins': s.totalLogins,
            'Last Login (IST)': fmtDt(s.lastLoginAt),
            'Last Logout (IST)': fmtDt(s.lastLogoutAt),
            'Open Sessions': s.activeSessions,
          }));
          exportToCsv(`user_login_counts_${new Date().toISOString().slice(0, 10)}.csv`, rows);
        };

        return (
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-500" />
                  <span>User Login &amp; Logout Activity Logs</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tracks every user sign-in count, login date &amp; time, and explicit logout timestamp across the platform.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportSummaryCsv}
                  disabled={summaryRows.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export User Counts CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportSessionsCsv}
                  disabled={filteredLogs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Session Logs CSV</span>
                </button>
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Login Events</div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{filteredLogs.length}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Unique Users Logged In</div>
                <div className="text-xl font-extrabold text-cyan-600 dark:text-cyan-400 mt-0.5">{summaryRows.length}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Active / Open Sessions</div>
                <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">{activeCount}</div>
              </div>
            </div>

            {/* Filters & View Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={loginLogSearch}
                    onChange={(e) => setLoginLogSearch(e.target.value)}
                    placeholder="Search name, email, team..."
                    className="pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <select
                  value={loginLogRole}
                  onChange={(e) => setLoginLogRole(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                >
                  <option value="all">All Roles</option>
                  <option value={ROLES.ADMIN}>Super Admin</option>
                  <option value={ROLES.MANAGER}>Senior Manager</option>
                  <option value={ROLES.CAPTAIN}>Team Captain</option>
                  <option value={ROLES.RM}>Relationship Manager (RM)</option>
                  <option value={ROLES.AUDITOR}>QA Auditor</option>
                  <option value={ROLES.HR_TRAINER}>HR / Trainer</option>
                  <option value={ROLES.TRAINER}>Trainer</option>
                  <option value={ROLES.VIEWER}>Executive Viewer</option>
                </select>
                <input
                  type="date"
                  value={loginLogDate}
                  onChange={(e) => setLoginLogDate(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                />
                {loginLogDate && (
                  <button
                    type="button"
                    onClick={() => setLoginLogDate('')}
                    className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white underline cursor-pointer"
                  >
                    Clear Date
                  </button>
                )}
              </div>

              <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setLoginLogView('sessions')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    loginLogView === 'sessions' ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Session Logs ({filteredLogs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLoginLogView('summary')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    loginLogView === 'summary' ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  User Login Counts ({summaryRows.length})
                </button>
              </div>
            </div>

            {loginLogView === 'sessions' ? (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 px-3">User</th>
                      <th className="py-2.5 px-3">Role &amp; Team</th>
                      <th className="py-2.5 px-3">Login Date &amp; Time</th>
                      <th className="py-2.5 px-3">Logout Date &amp; Time</th>
                      <th className="py-2.5 px-3">Duration</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {filteredLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          No login events recorded yet matching these filters. New logins and logouts will appear here automatically.
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.map((l, idx) => (
                        <tr key={l.id || idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">{l.userName}</div>
                            <div className="text-[11px] text-slate-500">{l.email}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{ROLE_DEFINITIONS[l.role]?.label || l.role}</span>
                            {l.teamName && <div className="text-[11px] text-slate-400">{l.teamName}</div>}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">{fmtDt(l.loginAt)}</td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                            {l.logoutAt ? fmtDt(l.logoutAt) : <span className="text-slate-400 italic">Active / Not Logged Out</span>}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{fmtDur(l.loginAt, l.logoutAt)}</td>
                          <td className="py-2.5 px-3">
                            {l.logoutAt ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                Logged Out
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                Active
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 px-3">User</th>
                      <th className="py-2.5 px-3">Role &amp; Team</th>
                      <th className="py-2.5 px-3 text-center">Total Logins</th>
                      <th className="py-2.5 px-3">Last Login</th>
                      <th className="py-2.5 px-3">Last Logout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {summaryRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          No user login summary data matching these filters.
                        </td>
                      </tr>
                    ) : (
                      summaryRows.map((s) => (
                        <tr key={s.email || s.userName} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">{s.userName}</div>
                            <div className="text-[11px] text-slate-500">{s.email}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{ROLE_DEFINITIONS[s.role]?.label || s.role}</span>
                            {s.teamName && <div className="text-[11px] text-slate-400">{s.teamName}</div>}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300">
                              {s.totalLogins}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">{fmtDt(s.lastLoginAt)}</td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">{fmtDt(s.lastLogoutAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB: DAILY FULL-DATA BACKUPS (SUPER ADMIN ONLY) */}
      {activeTab === 'backups' && currentUser?.role === ROLES.ADMIN && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-500" />
                <span>Automated Daily Full-Data Backup Vault</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automatically captures a complete daily snapshot (L2 Approvals, Telephony, QA Audits, Dialer Calls, Coaching, Training, Users, RM Directory &amp; Login Logs). Retains up to 30 snapshots.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {exportBrowserCacheSnapshot && (
                <button
                  type="button"
                  onClick={() => {
                    exportBrowserCacheSnapshot();
                    setAlertMsg({ type: 'success', text: 'Downloaded local browser cache snapshot (.json).' });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Local Cache (.json)</span>
                </button>
              )}
              {restoreBrowserCacheToCloud && (
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={async () => {
                    setBackupBusy(true);
                    try {
                      const stats = await restoreBrowserCacheToCloud();
                      setAlertMsg({
                        type: 'success',
                        text: `Migrated browser cache to cloud: ${stats.tickets} tickets, ${stats.telephony} telephony rows, ${stats.qaAudits} QA audits, ${stats.dailyAttendance} attendance logs.`
                      });
                    } catch (err) {
                      setAlertMsg({ type: 'error', text: err?.message || 'Cache migration failed.' });
                    } finally {
                      setBackupBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>{backupBusy ? 'Syncing...' : 'Push Local Cache → Cloud'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={backupBusy}
                onClick={async () => {
                  setBackupBusy(true);
                  try {
                    const res = await createCloudBackup();
                    setAlertMsg({ type: 'success', text: `Full backup snapshot ${res?.backup?.id || ''} created successfully.` });
                  } catch (err) {
                    setAlertMsg({ type: 'error', text: err?.message || 'Backup failed.' });
                  } finally {
                    setBackupBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{backupBusy ? 'Backing up...' : 'Back Up Now'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 px-3">Backup ID &amp; Date (IST)</th>
                  <th className="py-2.5 px-3">Trigger</th>
                  <th className="py-2.5 px-3">Created By</th>
                  <th className="py-2.5 px-3">Snapshot Counts</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(!backups || backups.length === 0) ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No backups recorded yet. Click <strong>Back Up Now</strong> to create your first snapshot.
                    </td>
                  </tr>
                ) : (
                  backups.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{b.id}</div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(b.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })} IST
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          b.trigger === 'manual'
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : b.trigger === 'pre_restore'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}>
                          {b.trigger === 'auto' || b.trigger === 'cron' ? 'Auto Daily' : b.trigger === 'pre_restore' ? 'Pre-Restore' : 'Manual'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{b.createdBy || 'system'}</td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                        L2: {b.counts?.tickets ?? 0} · Tel: {b.counts?.telephony ?? 0} · QA: {b.counts?.qaAudits ?? 0} · Users: {b.counts?.users ?? 0} · Trg: {b.counts?.trainingBatches ?? 0}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={backupBusy}
                            onClick={async () => {
                              setBackupBusy(true);
                              try {
                                await downloadCloudBackup(b.id);
                              } catch (err) {
                                setAlertMsg({ type: 'error', text: err?.message || 'Download failed.' });
                              } finally {
                                setBackupBusy(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download</span>
                          </button>
                          <button
                            type="button"
                            disabled={backupBusy}
                            onClick={async () => {
                              if (!window.confirm(`Restore all dashboard data from backup ${b.id}? A safety pre-restore snapshot will be saved automatically.`)) return;
                              setBackupBusy(true);
                              try {
                                await restoreCloudBackup(b.id);
                                setAlertMsg({ type: 'success', text: `Successfully restored dashboard data from ${b.id}.` });
                              } catch (err) {
                                setAlertMsg({ type: 'error', text: err?.message || 'Restore failed.' });
                              } finally {
                                setBackupBusy(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-semibold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ROLE PERMISSION MATRIX */}
      {activeTab === 'roles' && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Enterprise Role Permission Matrix (RBAC)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clear functional breakdown of authority across modules, upload portals, and executive oversight.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(ROLE_DEFINITIONS).map(([roleKey, def]) => (
              <div key={roleKey} className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-slate-50/50 dark:bg-slate-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-1 rounded-md text-xs font-bold border ${def.badgeColor}`}>
                    {def.label}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {def.description}
                </p>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Manage Users & Scope:</span>
                    <span className={def.canManageUsers ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                      {def.canManageUsers ? '✓ Allowed' : '— Denied'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Excel / Dialer Data Upload:</span>
                    <span className={def.canUploadData ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                      {def.canUploadData ? '✓ Allowed' : '— Denied'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">All Financial Portals:</span>
                    <span className={def.canViewAllFinancials ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                      {def.canViewAllFinancials ? '✓ Unrestricted' : 'Scoped'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Conduct QA Audits:</span>
                    <span className={def.canConductAudits ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                      {def.canConductAudits ? '✓ Authorized' : '— Denied'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: PUBLIC MODULE GATES & RELEASE CONTROLLER */}
      {activeTab === 'public-modules' && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800/80">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                  <Sliders className="w-4 h-4" />
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Developer Mode · Public Module Release Gates
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Control the public visibility of each operational module. Outside devices and unauthorized computers strictly see ONLY the modules switched ON below.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={async () => {
                  try { await setAllPublicModules({ consolidated: false, divisions: false, l2: true, productivity: false, qa: false }); } catch (err) { alert(err?.message || 'Failed to update gates'); }
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
                <span>L2 Only (Staging)</span>
              </button>
              <button
                onClick={async () => {
                  try { await setAllPublicModules({ consolidated: true, divisions: true, l2: true, productivity: true, qa: true }); } catch (err) { alert(err?.message || 'Failed to update gates'); }
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Turn All ON</span>
              </button>
              <button
                onClick={async () => {
                  try { await setAllPublicModules({ consolidated: false, divisions: false, l2: false, productivity: false, qa: false }); } catch (err) { alert(err?.message || 'Failed to update gates'); }
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Turn All OFF</span>
              </button>
            </div>
          </div>

          {/* Module Control Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                key: 'consolidated',
                name: 'Consolidated Command Center',
                icon: LayoutDashboard,
                iconColor: 'text-indigo-500',
                badge: 'Executive Synthesis',
                desc: 'Reconciles financial disbursements, agent dials, and call quality compliance into executive metrics.'
              },
              {
                key: 'divisions',
                name: 'Divisions & Teams Operations',
                icon: Layers,
                iconColor: 'text-blue-500',
                badge: 'Division & Pod Hubs',
                desc: 'Detailed supervisory views for Senior Managers (Niladri, Surajit, Arijit, Amit Singal) and Pods.'
              },
              {
                key: 'l2',
                name: 'L2 Financial Reconciliation',
                icon: CreditCard,
                iconColor: 'text-emerald-500',
                badge: `${(tickets || []).length.toLocaleString()} Tickets`,
                desc: 'Reconciliation velocity timeline, monetary bifurcation matrix, and RM disbursement roster.'
              },
              {
                key: 'productivity',
                name: 'RM Telephony & Productivity',
                icon: PhoneCall,
                iconColor: 'text-purple-500',
                badge: `${(telephony || []).length.toLocaleString()} Calls`,
                desc: 'Relationship Manager dialer logs, connectivity rate, total talk time, and agent performance tiers.'
              },
              {
                key: 'qa',
                name: 'QA Auditing & 7 QC Analytics',
                icon: CheckCircle2,
                iconColor: 'text-amber-500',
                badge: `${(qaAudits || []).length.toLocaleString()} Audits`,
                desc: '7 QC Statistical Quality Dashboard (Scatter, Pareto, Fishbone, Histogram, SPC) & 41-parameter evaluator.'
              }
            ].map((m) => {
              const isPublic = !!(publicModulesConfig && publicModulesConfig[m.key]);
              const Icon = m.icon;

              return (
                <div 
                  key={m.key}
                  className="border border-slate-200 dark:border-slate-800 rounded-2xl p-5 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
                        <Icon className={`w-4 h-4 ${m.iconColor}`} />
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                        {m.badge}
                      </span>
                    </div>

                    <div>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                        {m.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {m.desc}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                    <span 
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1.5 ${
                        isPublic 
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' 
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isPublic ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                      <span>{isPublic ? 'Publicly Visible' : 'Dev Locked'}</span>
                    </span>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isPublic}
                      onClick={async () => {
                        try { await updatePublicModuleToggle(m.key, !isPublic); } catch (err) { alert(err?.message || 'Failed to toggle module'); }
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                        isPublic ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                      title={`Turn ${m.name} ${isPublic ? 'OFF' : 'ON'} for outside users`}
                    >
                      <span 
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          isPublic ? 'translate-x-5' : 'translate-x-0'
                        }`} 
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Test & Share Actions */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={togglePreviewPublicMode}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold transition-all border cursor-pointer ${
                  previewPublicMode
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {previewPublicMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-amber-500" />}
                <span>{previewPublicMode ? 'Exit Public Preview Mode' : 'Preview as Outside User'}</span>
              </button>

              <button
                onClick={() => {
                  const activeKeys = Object.keys(publicModulesConfig || {}).filter(k => publicModulesConfig[k]);
                  const baseUrl = window.location.origin + window.location.pathname;
                  const shareUrl = `${baseUrl}?public=${activeKeys.join(',')}`;
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(shareUrl).then(() => {
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2500);
                    });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-indigo-500" />}
                <span>{copiedLink ? 'Link Copied to Clipboard!' : 'Copy Shareable Public Link'}</span>
              </button>
            </div>

            <div className="text-slate-500 dark:text-slate-400 text-[11px]">
              Active Configuration: <strong className="text-slate-700 dark:text-slate-300">{Object.values(publicModulesConfig || {}).filter(Boolean).length} modules</strong> live publicly
            </div>
          </div>
        </div>
      )}
      {modalMode !== 'none' && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800/80">
                  {modalMode === 'create' ? <UserPlus className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                </span>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white leading-tight">
                    {modalMode === 'create' ? 'Create New User Account' : `Edit Account: ${formData.name}`}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {modalMode === 'create' 
                      ? 'Define identity, supervisory scope, and operational module permissions' 
                      : `${formData.email} • ${formData.designation || 'Staff Member'}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalMode('none')}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                title="Cancel and close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4 overflow-y-auto pr-1 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    required
                    placeholder="e.g. Arindam Mitra"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Official Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                    required
                    disabled={modalMode === 'edit'}
                    placeholder="name.centuryply@gmail.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Base Role Assignment</label>
                <select
                  value={formData.role}
                  onChange={(e) => {
                    const newRole = e.target.value;
                    const standardMods = getRoleStandardModules({ role: newRole, email: formData.email });
                    setFormData((prev) => ({
                      ...prev,
                      role: newRole,
                      permittedModules: standardMods,
                      managerKey: newRole === ROLES.MANAGER ? (prev.name || managersList[0]) : prev.managerKey,
                      captainKey: newRole === ROLES.CAPTAIN ? (prev.name || '') : prev.captainKey,
                      teamName: newRole === ROLES.CAPTAIN ? (prev.teamName || teamsList[0] || 'Unity-II') : prev.teamName,
                      rmName: newRole === ROLES.RM ? (prev.rmName || prev.name || '') : prev.rmName,
                      designation: newRole === ROLES.RM && !prev.designation ? 'Relationship Manager' : prev.designation,
                      initialPassword: (newRole === ROLES.MANAGER || newRole === ROLES.CAPTAIN || newRole === ROLES.RM || newRole === ROLES.HR_TRAINER)
                        ? generateTemporaryPassword()
                        : prev.initialPassword,
                    }));
                  }}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value={ROLES.VIEWER}>Executive Viewer</option>
                  <option value={ROLES.RM}>Relationship Manager (RM)</option>
                  <option value={ROLES.AUDITOR}>Quality Auditor</option>
                  <option value={ROLES.CAPTAIN}>Team Captain</option>
                  <option value={ROLES.MANAGER}>Senior Manager</option>
                  <option value={ROLES.HR_TRAINER}>HR / Trainer</option>
                  <option value={ROLES.ADMIN}>Super Admin</option>
                </select>
              </div>

              {/* OPERATIONAL MODULE ACCESS CONTROLLER */}
              <div className="border border-indigo-200 dark:border-indigo-500/30 rounded-2xl bg-gradient-to-b from-indigo-50/50 to-white dark:from-indigo-950/20 dark:to-slate-950/60 overflow-hidden shadow-xs">
                
                {/* Section Ribbon Header */}
                <div className="px-3.5 py-2.5 bg-indigo-50/90 dark:bg-indigo-950/40 border-b border-indigo-200 dark:border-indigo-500/20 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400">
                      <Sliders className="w-3.5 h-3.5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                          Operational Module Access Controller
                        </h4>
                        <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-white dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700/60">
                          {(formData.permittedModules || []).length} of {OPERATIONAL_MODULES.length} Permitted
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Toggle modules ON/OFF individually just like the Public Module Release Controller
                      </p>
                    </div>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleApplyRoleDefaultModules}
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Reset toggles to default standard for this role"
                    >
                      <RotateCcw className="w-2.5 h-2.5 text-amber-500" />
                      <span>Role Default</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyAllModules}
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Turn all 5 modules ON for this user"
                    >
                      <Unlock className="w-2.5 h-2.5" />
                      <span>All ON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllModules}
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Lock all modules for this user"
                    >
                      <Lock className="w-2.5 h-2.5" />
                      <span>All OFF</span>
                    </button>
                  </div>
                </div>

                {/* 5 Modules List with Switch Toggles */}
                <div className="p-3 space-y-1.5 divide-y divide-slate-100 dark:divide-slate-800/60">
                  {OPERATIONAL_MODULES.map((mod) => {
                    const isPermitted = Array.isArray(formData.permittedModules) && formData.permittedModules.includes(mod.key);
                    const Icon = mod.icon;

                    return (
                      <div
                        key={mod.key}
                        className={`pt-1.5 first:pt-0 flex items-center justify-between gap-3 transition-colors rounded-xl px-2 py-1.5 ${
                          isPermitted 
                            ? 'bg-slate-50/80 dark:bg-slate-900/40' 
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className={`p-1.5 rounded-xl ${mod.bgLight} ${mod.borderLight} border shrink-0 mt-0.5`}>
                            <Icon className={`w-3.5 h-3.5 ${mod.iconColor}`} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                {mod.name}
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                {mod.badge}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {mod.description}
                            </p>
                          </div>
                        </div>

                        {/* Status Badge & Interactive Toggle Switch */}
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 transition-all ${
                              isPermitted
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isPermitted ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                            <span>{isPermitted ? 'Permitted' : 'Locked'}</span>
                          </span>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={isPermitted}
                            onClick={() => togglePermittedModule(mod.key)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                              isPermitted ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                            title={`Toggle ${mod.shortName} access`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                                isPermitted ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* DYNAMIC SCOPE CONFIGURATION ACCORDING TO ROLE */}
              {formData.role === ROLES.MANAGER && (
                <div className="p-3 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/50 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900 dark:text-blue-300">
                    <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Senior Manager Division Binding</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Supervised Division / Manager Key</label>
                    <select
                      value={formData.managerKey}
                      onChange={(e) => setFormData((prev) => ({ ...prev, managerKey: e.target.value }))}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/80 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                    >
                      {managersList.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                      {formData.name && !managersList.includes(formData.name) && (
                        <option value={formData.name}>{formData.name} (New Manager Division)</option>
                      )}
                    </select>
                  </div>
                  <p className="text-[10px] text-blue-700 dark:text-blue-300 leading-tight">
                    • <strong>Supervisory Scope:</strong> Oversees division's L2 Approvals, RM Telephony, and QA Audits in read-only review mode. QA scoring and upload access are disabled.
                  </p>
                </div>
              )}

              {formData.role === ROLES.CAPTAIN && (
                <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Team Captain Governance</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Assigned Pod / Team</label>
                      <select
                        value={formData.teamName || 'Unity-II'}
                        onChange={(e) => setFormData((prev) => ({ ...prev, teamName: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/80 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                      >
                        {teamsList.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Reporting Senior Manager</label>
                      <select
                        value={formData.managerKey}
                        onChange={(e) => setFormData((prev) => ({ ...prev, managerKey: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/80 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                      >
                        {managersList.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Dialer Agent ID (Optional)</label>
                    <input
                      type="text"
                      value={formData.dialerId || ''}
                      onChange={(e) => setFormData((prev) => ({ ...prev, dialerId: e.target.value }))}
                      placeholder="e.g. Suvra_S"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/80 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-300 leading-tight">
                    • <strong>Supervisory Scope:</strong> Directly oversees assigned pod's telephony and call records in read-only review mode. QA scoring and uploads are disabled.
                  </p>
                </div>
              )}

              {formData.role === ROLES.RM && (
                <div className="p-3 bg-cyan-50/60 dark:bg-cyan-950/20 border border-cyan-200/80 dark:border-cyan-900/50 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-900 dark:text-cyan-300">
                    <UserCheck className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>Relationship Manager (RM) Directory Binding</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Quick-Bind from Active RM Directory (Optional)
                    </label>
                    <select
                      value={formData.rmName || ''}
                      onChange={(e) => {
                        const chosen = (rmDirectory || []).find((r) => r.rm_name === e.target.value);
                        if (chosen) {
                          setFormData((prev) => ({
                            ...prev,
                            name: prev.name || chosen.rm_name,
                            rmName: chosen.rm_name,
                            dialerId: chosen.dialer_id || '',
                            email: modalMode === 'create' && !prev.email && chosen.email ? chosen.email : prev.email,
                            teamName: prev.teamName || chosen.team_name,
                            captainKey: prev.captainKey || chosen.captain_name,
                            managerKey: (prev.managerKey && prev.managerKey !== 'all') ? prev.managerKey : chosen.manager_name,
                            mobile: chosen.mobile_number || prev.mobile,
                            designation: `Relationship Manager (${prev.teamName || chosen.team_name || 'Digital Joy'})`,
                          }));
                        } else {
                          setFormData((prev) => ({ ...prev, rmName: e.target.value }));
                        }
                      }}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800/80 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                    >
                      <option value="">-- Select RM from Master Directory (or enter new RM details above) --</option>
                      {activeRms.map((r) => (
                        <option key={r.dialer_id || r.rm_name} value={r.rm_name}>
                          {r.rm_name} ({r.dialer_id || 'No Dialer ID'} • {r.team_name})
                        </option>
                      ))}
                    </select>
                    {modalMode === 'create' && formData.rmName && formData.teamName && (
                      <div className="mt-2 flex items-center justify-between gap-2 p-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-cyan-200 dark:border-cyan-800">
                        <span className="text-[11px] text-slate-600 dark:text-slate-300">
                          Already has an account? Assign <strong>{formData.rmName}</strong> directly to <strong>{formData.teamName}</strong>.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            updateRmMapping(
                              formData.rmName,
                              formData.captainKey || 'Direct Supervision',
                              formData.managerKey && formData.managerKey !== 'all' ? formData.managerKey : 'Arijit Nath',
                              formData.teamName
                            );
                            setAlertMsg({
                              type: 'success',
                              text: `Assigned existing agent "${formData.rmName}" to Pod "${formData.teamName}"!`,
                            });
                            setModalMode('none');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          Assign to Pod
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Dialer Agent ID</label>
                      <input
                        type="text"
                        value={formData.dialerId || ''}
                        onChange={(e) => setFormData((prev) => ({ ...prev, dialerId: e.target.value }))}
                        placeholder="e.g. Naga_CH"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800/80 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Assigned Team</label>
                      <select
                        value={formData.teamName || ''}
                        onChange={(e) => setFormData((prev) => ({ ...prev, teamName: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800/80 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                      >
                        <option value="">-- Select Team --</option>
                        {teamsList.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="text-[10px] text-cyan-800 dark:text-cyan-300 leading-tight">
                    • <strong>RM Access Scope:</strong> Sees only their own L2 Business Given, own RM Telephony Productivity, and own Audited Call Scorecards. QA Analytics Suite (7 QC Tools) is strictly hidden.
                  </p>
                </div>
              )}

              {formData.role === ROLES.AUDITOR && (
                <div className="p-3 bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Quality Auditor Scope &amp; Ingestion Rights</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">QA Evaluation &amp; Visibility Scope</label>
                    <select
                      value={formData.qaScope || 'self'}
                      onChange={(e) => setFormData((prev) => ({ ...prev, qaScope: e.target.value }))}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/80 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                    >
                      <option value="all">Lead Quality / Global Scope (Can evaluate all calls, views all audits)</option>
                      <option value="self">Self-Scoped Auditor (Evaluates assigned calls, views own audits only)</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.canUploadQA)}
                      onChange={(e) => setFormData((prev) => ({ ...prev, canUploadQA: e.target.checked }))}
                      className="w-3.5 h-3.5 text-amber-600 rounded border-slate-300 dark:border-slate-700"
                    />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Grant Data Ingestion Rights (Dialer Call Logs, Telephony &amp; QA Audits)
                    </span>
                  </label>
                  <p className="text-[10px] text-amber-700 dark:text-amber-300 leading-tight">
                    • <strong>Ingestion Rights:</strong> Authorizes uploading dialer call recordings, telephony dumps, and QA evaluations into the system.
                  </p>
                </div>
              )}

              {/* TELEPHONY UPLOAD RIGHT CHECKBOX */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.canUploadTelephony)}
                    onChange={(e) => setFormData((prev) => ({ ...prev, canUploadTelephony: e.target.checked }))}
                    className="w-3.5 h-3.5 text-purple-600 rounded border-slate-300 dark:border-slate-700"
                  />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Grant Telephony Calling APR / Dials Upload Rights
                  </span>
                </label>
                <p className="text-[10px] text-slate-500 pl-5.5">
                  Allows ingesting RM Calling Productivity spreadsheets and agent performance reports.
                </p>
              </div>

              {/* L2 FINANCIAL UPLOAD RIGHT CHECKBOX (AVAILABLE FOR BACKEND / LEADERSHIP / FINANCE) */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.canUploadL2)}
                    onChange={(e) => setFormData((prev) => ({ ...prev, canUploadL2: e.target.checked }))}
                    className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 dark:border-slate-700"
                  />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Grant L2 Financial Approvals Upload Rights
                  </span>
                </label>
                <p className="text-[10px] text-slate-500 pl-5.5">
                  Allows ingesting L2 Approval spreadsheets into the executive financial reconciliation engine (e.g., Tanmoy Kar &amp; finance backend).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Designation Label</label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData((prev) => ({ ...prev, designation: e.target.value }))}
                  placeholder="e.g. Senior Quality Auditor"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {modalMode === 'edit' ? 'Reset Password (leave blank to keep current password)' : 'Initial Password (Auto-generated • Mandatory Prompt on Login)'}
                </label>
                <input
                  type="text"
                  value={formData.initialPassword}
                  onChange={(e) => setFormData((prev) => ({ ...prev, initialPassword: e.target.value }))}
                  placeholder={modalMode === 'edit' ? 'Leave blank to keep existing password' : 'Enter temporary password'}
                  required={modalMode === 'create'}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="pt-3 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalMode('none')}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{modalMode === 'create' ? 'Create User & Assign Modules' : 'Save Account & Permissions'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Soft Deactivation Confirmation */}
      {deactivatingRm && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            
            <div className="flex items-start space-x-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
                <UserMinus className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Soft-Deactivate Employee
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Remove from active operations without deleting historical data.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Employee:</span>
                <span className="font-bold text-slate-900 dark:text-white">{deactivatingRm.rm_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Team / Franchise:</span>
                <span className="font-semibold text-purple-600 dark:text-purple-400">{deactivatingRm.team_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Team Captain:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">{deactivatingRm.captain_name}</span>
              </div>
            </div>

            {/* Captain Resignation Warning if applicable */}
            {(() => {
              const subRms = getSubordinatesOfCaptain(deactivatingRm.rm_name);
              if (subRms.length === 0) return null;
              return (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs space-y-1.5">
                  <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center space-x-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Team Captain Resignation Protocol</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                    This employee is a Team Captain supervising <strong>{subRms.length} active Relationship Managers</strong> under Senior Manager <strong>{deactivatingRm.manager_name || 'Arijit Nath'}</strong>.
                  </p>
                  <div className="p-2 rounded-lg bg-amber-100/70 dark:bg-amber-900/40 text-[11px] text-amber-900 dark:text-amber-200 font-semibold flex items-center space-x-1.5">
                    <span>⚡</span>
                    <span>
                      Auto-Failover: All {subRms.length} agents will temporarily report directly to Senior Manager {deactivatingRm.manager_name || 'Arijit Nath'}.
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Zero DB Impact Guarantee Box */}
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs space-y-1">
              <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Zero Database Impact Guarantee</span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                This employee will be hidden from new QA evaluations, live dialer lists, and active supervisory pods. 
                <strong> No records are deleted.</strong> All past sales tickets, call recordings, and historical QA scorecards remain 100% intact in the database.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Separation Reason
                </label>
                <select
                  value={deactivateReason}
                  onChange={(e) => setDeactivateReason(e.target.value)}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                >
                  <option value="Resignation / Separation">Resignation / Voluntary Separation</option>
                  <option value="End of Employment Contract">End of Employment Contract</option>
                  <option value="Role Transition / Department Transfer">Role Transition / Department Transfer</option>
                  <option value="Medical / Extended Leave">Medical / Extended Leave</option>
                  <option value="Disciplinary / Offboarded">Disciplinary / Involuntary Separation</option>
                  <option value="Other / Administrative Deactivation">Other / Administrative Deactivation</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Additional Note (Optional)
                </label>
                <input
                  type="text"
                  value={customDeactivateNote}
                  onChange={(e) => setCustomDeactivateNote(e.target.value)}
                  placeholder="e.g. Last working day Nov 24, 2026"
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="pt-3 flex items-center justify-end space-x-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeactivatingRm(null)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeactivate}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-500/20 flex items-center space-x-1.5"
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span>Confirm Soft Deactivation</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL: Pod Succession & Promotion */}
      {promotionModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            
            <div className="flex items-start space-x-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="p-2.5 rounded-xl bg-purple-100 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Pod Succession & Role Promotion
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Promote an employee to Team Captain or Senior Manager and assign subordinate teams.
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmPromotion} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Select Employee to Promote
                </label>
                <select
                  value={promotionData.candidateName}
                  onChange={(e) => {
                    const cand = e.target.value;
                    const matched = activeRms.find((r) => r.rm_name === cand);
                    const existingOfficial = (matched?.email || '').toLowerCase().endsWith('@centuryply.com')
                      ? matched.email.toLowerCase()
                      : (cand ? `${cand.toLowerCase().trim().replace(/\s+/g, '.')}@centuryply.com` : '');
                    setPromotionData((prev) => ({
                      ...prev,
                      candidateName: cand,
                      targetTeam: matched?.team_name || prev.targetTeam,
                      officialEmail: existingOfficial,
                    }));
                  }}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-semibold"
                  required
                >
                  <option value="">-- Choose Active Employee --</option>
                  {activeRms.map((rm) => (
                    <option key={rm.rm_name} value={rm.rm_name}>
                      {rm.rm_name} ({rm.team_name} • Current Supervisor: {rm.captain_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Promotion Role
                  </label>
                  <select
                    value={promotionData.targetRole}
                    onChange={(e) => setPromotionData((prev) => ({ ...prev, targetRole: e.target.value }))}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-medium"
                  >
                    <option value="captain">Promote to Team Captain</option>
                    <option value="manager">Promote to Senior Manager</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Assigned Franchise / Team
                  </label>
                  <select
                    value={promotionData.targetTeam}
                    onChange={(e) => setPromotionData((prev) => ({ ...prev, targetTeam: e.target.value }))}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-semibold"
                  >
                    {teamsList.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Official <span className="text-purple-600 dark:text-purple-400 font-bold">@centuryply.com</span> Email ID *
                </label>
                <input
                  type="email"
                  required
                  value={promotionData.officialEmail || ''}
                  onChange={(e) => setPromotionData((prev) => ({ ...prev, officialEmail: e.target.value }))}
                  placeholder="e.g. aparna.biswas@centuryply.com"
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-medium"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Upgrades login email to this official <code>@centuryply.com</code> ID, grants full Captain/Team scope, and sets this email as the primary Fatal Alert recipient for the team.
                </p>
              </div>

              {promotionData.targetRole === 'captain' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Assign Team Members to New Captain
                    </label>
                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold">
                      {promotionData.assignedAgents.length} Agents Selected
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 mb-2">
                    Select agents (including those temporarily reporting to Senior Manager) to transfer under this newly promoted captain:
                  </p>

                  <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl p-2 bg-slate-50/50 dark:bg-slate-900/40 space-y-1">
                    {activeRms
                      .filter((r) => r.rm_name !== promotionData.candidateName)
                      .map((rm) => {
                        const isChecked = promotionData.assignedAgents.includes(rm.rm_name);
                        return (
                          <label
                            key={rm.rm_name}
                            className="flex items-center space-x-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setPromotionData((prev) => ({
                                  ...prev,
                                  assignedAgents: checked
                                    ? [...prev.assignedAgents, rm.rm_name]
                                    : prev.assignedAgents.filter((a) => a !== rm.rm_name),
                                }));
                              }}
                              className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                            />
                            <span className="text-xs font-medium text-slate-900 dark:text-white">{rm.rm_name}</span>
                            <span className="text-[10px] text-slate-400">
                              ({rm.team_name} • Sup: {rm.captain_name})
                              {rm.tempSupervisedByManager ? ' [Direct to Manager]' : ''}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className="pt-3 flex items-center justify-end space-x-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPromotionModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 flex items-center space-x-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Approve & Execute Promotion</span>
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* MODAL: Create New Digital Team */}
      {createTeamModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-xl bg-purple-100 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Create New Digital Team
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Establish a new operational pod, designate its Team Captain, and set initial team members.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateTeamModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTeamSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Team Name *
                </label>
                <input
                  type="text"
                  required
                  value={createTeamData.teamName}
                  onChange={(e) => setCreateTeamData((prev) => ({ ...prev, teamName: e.target.value }))}
                  placeholder="e.g. Velocity-I, Nova Pod, Apex-I"
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Senior Manager *
                </label>
                <select
                  value={createTeamData.seniorManager}
                  onChange={(e) => setCreateTeamData((prev) => ({ ...prev, seniorManager: e.target.value }))}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-medium"
                >
                  {managersList.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Team Captain Assignment</span>
                  <div className="flex items-center space-x-2 text-[11px]">
                    <label className="flex items-center space-x-1 cursor-pointer">
                      <input
                        type="radio"
                        name="captainMode"
                        checked={createTeamData.captainMode === 'existing'}
                        onChange={() => setCreateTeamData((prev) => ({ ...prev, captainMode: 'existing' }))}
                        className="text-purple-600 focus:ring-purple-500"
                      />
                      <span>Promote Existing RM</span>
                    </label>
                    <label className="flex items-center space-x-1 cursor-pointer">
                      <input
                        type="radio"
                        name="captainMode"
                        checked={createTeamData.captainMode === 'new'}
                        onChange={() => setCreateTeamData((prev) => ({ ...prev, captainMode: 'new' }))}
                        className="text-purple-600 focus:ring-purple-500"
                      />
                      <span>Register New Captain</span>
                    </label>
                  </div>
                </div>

                {createTeamData.captainMode === 'existing' ? (
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Select Active RM to promote as Captain:
                    </label>
                    <select
                      value={createTeamData.existingCaptainName}
                      onChange={(e) => setCreateTeamData((prev) => ({ ...prev, existingCaptainName: e.target.value }))}
                      className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                    >
                      <option value="">-- Select Active Employee --</option>
                      {activeRms.map((rm) => (
                        <option key={rm.rm_name} value={rm.rm_name}>
                          {rm.rm_name} (Current: {rm.team_name} • {rm.designation || 'RM'})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">Captain Full Name *</label>
                      <input
                        type="text"
                        value={createTeamData.newCaptainName}
                        onChange={(e) => setCreateTeamData((prev) => ({ ...prev, newCaptainName: e.target.value }))}
                        placeholder="e.g. Rohan Sen"
                        className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Dialer ID</label>
                        <input
                          type="text"
                          value={createTeamData.newCaptainDialerId}
                          onChange={(e) => setCreateTeamData((prev) => ({ ...prev, newCaptainDialerId: e.target.value }))}
                          placeholder="e.g. Rohan_S"
                          className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Mobile Number</label>
                        <input
                          type="text"
                          value={createTeamData.newCaptainMobile}
                          onChange={(e) => setCreateTeamData((prev) => ({ ...prev, newCaptainMobile: e.target.value }))}
                          placeholder="e.g. 9830012345"
                          className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Assign Existing Team Members (RMs)
                  </label>
                  <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold">
                    {createTeamData.selectedMembers.length} Selected
                  </span>
                </div>
                <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl p-2 bg-slate-50/50 dark:bg-slate-900/40 space-y-1">
                  {activeRms.map((rm) => {
                    const isChecked = createTeamData.selectedMembers.includes(rm.rm_name);
                    return (
                      <label
                        key={rm.rm_name}
                        className="flex items-center space-x-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setCreateTeamData((prev) => ({
                              ...prev,
                              selectedMembers: checked
                                ? [...prev.selectedMembers, rm.rm_name]
                                : prev.selectedMembers.filter((m) => m !== rm.rm_name),
                            }));
                          }}
                          className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-medium text-slate-900 dark:text-white">{rm.rm_name}</span>
                        <span className="text-[10px] text-slate-400">({rm.team_name} • Sup: {rm.captain_name})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Or Add New Members Directly (Optional comma-separated)
                </label>
                <input
                  type="text"
                  value={createTeamData.extraNewMembers}
                  onChange={(e) => setCreateTeamData((prev) => ({ ...prev, extraNewMembers: e.target.value }))}
                  placeholder="e.g. Pooja Verma, Amit Roy, Priya Sen"
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Comma-separated names will automatically be registered as new RMs in this pod.
                </span>
              </div>

              <div className="pt-3 flex items-center justify-end space-x-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateTeamModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-600/20 flex items-center space-x-1.5 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Create Team & Synchronize Hierarchy</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Team Member (Relationship Manager) */}
      {addMemberModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-xl bg-purple-100 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Add Team Member (Relationship Manager)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Add a new RM or assign an existing agent to a specific pod.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddMemberModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddMemberSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Relationship Manager (RM) Name *
                </label>
                <input
                  type="text"
                  required
                  value={addMemberData.rmName}
                  onChange={(e) => {
                    const name = e.target.value;
                    setAddMemberData((prev) => ({
                      ...prev,
                      rmName: name,
                      dialerId: prev.dialerId ? prev.dialerId : name.trim().replace(/\s+/g, '_'),
                    }));
                  }}
                  placeholder="e.g. Pooja Verma"
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Franchise / Team *
                </label>
                <select
                  value={addMemberData.teamName}
                  onChange={(e) => {
                    const team = e.target.value;
                    const matchingPod = podsOverview.find((p) => p.teamName === team);
                    setAddMemberData((prev) => ({
                      ...prev,
                      teamName: team,
                      captainName: matchingPod?.captainName || prev.captainName,
                      managerName: matchingPod?.seniorManager || prev.managerName,
                    }));
                  }}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-semibold"
                >
                  {teamsList.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Assigned Team Captain
                  </label>
                  <select
                    value={addMemberData.captainName}
                    onChange={(e) => setAddMemberData((prev) => ({ ...prev, captainName: e.target.value }))}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                  >
                    <option value="">-- Choose Captain --</option>
                    {activeCaptainsList.map((c) => (
                      <option key={c.rm_name} value={c.rm_name}>
                        {c.rm_name} ({c.team_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Senior Manager
                  </label>
                  <select
                    value={addMemberData.managerName}
                    onChange={(e) => setAddMemberData((prev) => ({ ...prev, managerName: e.target.value }))}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                  >
                    {managersList.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Dialer Agent ID
                  </label>
                  <input
                    type="text"
                    value={addMemberData.dialerId}
                    onChange={(e) => setAddMemberData((prev) => ({ ...prev, dialerId: e.target.value }))}
                    placeholder="e.g. Pooja_V"
                    className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Mobile / Phone (Optional)
                  </label>
                  <input
                    type="text"
                    value={addMemberData.mobileNumber}
                    onChange={(e) => setAddMemberData((prev) => ({ ...prev, mobileNumber: e.target.value }))}
                    placeholder="e.g. 9830012345"
                    className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Designation
                </label>
                <input
                  type="text"
                  value={addMemberData.designation}
                  onChange={(e) => setAddMemberData((prev) => ({ ...prev, designation: e.target.value }))}
                  placeholder="Relationship Manager"
                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-3 flex items-center justify-end space-x-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAddMemberModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 flex items-center space-x-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Member to Team</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* MODAL: Remove / Dissolve Digital Team */}
      {removeTeamModalOpen && removingPod && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Remove / Dissolve Digital Team
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Decommission team "{removingPod.teamName}" with zero database data loss.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRemoveTeamModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Team Name:</span>
                <span className="font-bold text-slate-900 dark:text-white">{removingPod.teamName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Senior Manager:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">{removingPod.seniorManager}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Team Captain:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">{removingPod.captainName || 'None'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Active Team Members:</span>
                <span className="font-bold text-purple-600 dark:text-purple-400">{removingPod.totalRms} RMs</span>
              </div>
            </div>

            <form onSubmit={handleRemoveTeamSubmit} className="space-y-3.5 text-xs">
              {removingPod.totalRms > 0 && (
                <div className="space-y-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    Disposition for {removingPod.totalRms} Active Team Members:
                  </label>
                  
                  <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <label className="flex items-start space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="removeAction"
                        checked={removeTeamData.action === 'reassign'}
                        onChange={() => setRemoveTeamData((prev) => ({ ...prev, action: 'reassign' }))}
                        className="mt-0.5 text-purple-600 focus:ring-purple-500"
                      />
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white block">
                          Reassign all members to another team (Recommended)
                        </span>
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          Transfers all {removingPod.totalRms} members into another active pod so their calls and operations continue uninterrupted.
                        </span>
                      </div>
                    </label>

                    {removeTeamData.action === 'reassign' && (
                      <div className="pt-2 pl-5">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Select Target Team:
                        </label>
                        <select
                          value={removeTeamData.targetTeam}
                          onChange={(e) => setRemoveTeamData((prev) => ({ ...prev, targetTeam: e.target.value }))}
                          className="w-full p-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-semibold"
                        >
                          {teamsList
                            .filter((t) => t.toLowerCase() !== removingPod.teamName.toLowerCase())
                            .map((t) => (
                              <option key={t} value={t}>{t}</option>
                            ))}
                        </select>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                      <label className="flex items-start space-x-2 cursor-pointer">
                        <input
                          type="radio"
                          name="removeAction"
                          checked={removeTeamData.action === 'deactivate'}
                          onChange={() => setRemoveTeamData((prev) => ({ ...prev, action: 'deactivate' }))}
                          className="mt-0.5 text-rose-600 focus:ring-rose-500"
                        />
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white block">
                            Soft-Deactivate all {removingPod.totalRms} members
                          </span>
                          <span className="text-[11px] text-slate-500 block mt-0.5">
                            Separates the team members from active scheduling without deleting past sales tickets or completed QA scorecards.
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Zero DB Impact Guarantee */}
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs space-y-1">
                <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center space-x-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Zero Database Impact Guarantee</span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                  Removing this pod will prevent new assignments and evaluations under this name. 
                  <strong> No historical data is deleted.</strong> All past financial disbursements, call recordings, and completed QA scorecards remain 100% permanently preserved.
                </p>
              </div>

              <div className="pt-3 flex items-center justify-end space-x-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setRemoveTeamModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-500/20 flex items-center space-x-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Confirm & Dissolve Team</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
