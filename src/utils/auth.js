/**
 * Authentication, RBAC & Supervisory Scope Management
 * Unified User Registry for Century Joy Complete Dashboard
 */

import rmDirectorySeed from '../data/rmDirectory.json';

export const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  CAPTAIN: 'captain',
  RM: 'rm',
  HR_TRAINER: 'hr_trainer',
  TRAINER: 'trainer',
  AUDITOR: 'auditor',
  VIEWER: 'viewer',
};

export const ROLE_DEFINITIONS = {
  [ROLES.ADMIN]: {
    label: 'Super Admin / Developer',
    description: 'Unrestricted enterprise access across all dashboards, user management, and configuration',
    badgeColor: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    canManageUsers: true,
    canAssignScope: true,
    canUploadData: true,
    canViewAllFinancials: true,
    canConductAudits: true,
  },
  [ROLES.MANAGER]: {
    label: 'Senior Manager',
    description: 'Oversees assigned division (Consolidated, L2 Approvals, RM Telephony, QA History & 7 QC Tools in read-only review; no call scoring or uploads)',
    badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    canManageUsers: false,
    canAssignScope: false,
    canUploadData: false,
    canViewAllFinancials: false, // Scoped to their division
    canConductAudits: false,
  },
  [ROLES.CAPTAIN]: {
    label: 'Team Captain',
    description: 'Directly oversees assigned team metrics and call history in read-only review; no direct call scoring or uploads',
    badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    canManageUsers: false,
    canAssignScope: false,
    canUploadData: false,
    canViewAllFinancials: false,
    canConductAudits: false,
  },
  [ROLES.RM]: {
    label: 'Relationship Manager (RM)',
    description: 'Scoped self-service view of own L2 business given, own RM Telephony productivity, and own audited call scorecards (no QA Analytics Suite)',
    badgeColor: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
    canManageUsers: false,
    canAssignScope: false,
    canUploadData: false,
    canViewAllFinancials: false,
    canConductAudits: false,
  },
  [ROLES.HR_TRAINER]: {
    label: 'HR / Trainer',
    description: 'Manages ongoing & historical training attendance batches, newly inducted RM onboarding, and employee joining/leaving dates',
    badgeColor: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 border-violet-200 dark:border-violet-800',
    canManageUsers: false,
    canAssignScope: false,
    canUploadData: true,
    canViewAllFinancials: false,
    canConductAudits: false,
  },
  [ROLES.TRAINER]: {
    label: 'Trainer',
    description: 'Marks per-day training attendance and uploads training batches (without HR onboarding/lifecycle access)',
    badgeColor: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 border-orange-200 dark:border-orange-800',
    canManageUsers: false,
    canAssignScope: false,
    canUploadData: true,
    canViewAllFinancials: false,
    canConductAudits: false,
  },
  [ROLES.AUDITOR]: {
    label: 'Quality Auditor',
    description: 'Dedicated access to QA Scorecard and 7 QC Tools; designated auditors have upload access for dialer, telephony, and QA records',
    badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    canManageUsers: false,
    canAssignScope: false,
    canUploadData: false, // Granted individually to designated auditors (Arindam & Nabonita)
    canViewAllFinancials: false,
    canConductAudits: true,
  },
  [ROLES.VIEWER]: {
    label: 'Executive Viewer',
    description: 'Read-only access to high-level consolidated KPI dashboards',
    badgeColor: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    canManageUsers: false,
    canAssignScope: false,
    canUploadData: false,
    canViewAllFinancials: false,
    canConductAudits: false,
  },
};

export const SEED_USERS = [
  {
    name: 'Kushal Kar',
    email: 'kushal.centuryply@gmail.com',
    role: ROLES.ADMIN,
    managerKey: 'all',
    designation: 'Developer & Super Admin (Full Access)',
    isPhysicalOnly: false,
    canUploadQA: true,
    canUploadL2: true,
    mustChangePassword: false,
    passwordChanged: true,
    status: 'active',
    isProtected: true,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Tanmoy Kar',
    email: 'tanmoykar.centuryply@gmail.com',
    role: ROLES.ADMIN,
    managerKey: 'all',
    designation: 'Senior Manager (Financial Operations & L2 Approvals)',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: true,
    mustChangePassword: false,
    passwordChanged: true,
    status: 'active',
    isProtected: false,
    allowAppendMode: false,
    createdAt: '2026-11-20T00:00:00.000Z',
  },
  {
    name: 'Niladri Bhadra',
    email: 'niladri.bhadra@centuryply.com',
    role: ROLES.MANAGER,
    managerKey: 'Niladri Bhadra',
    designation: 'Senior Manager',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Surajit Laha',
    email: 'surajit.laha@centuryply.com',
    role: ROLES.MANAGER,
    managerKey: 'Surajit Laha',
    designation: 'Senior Manager',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Arijit Nath',
    email: 'arijit.nath@centuryply.com',
    role: ROLES.MANAGER,
    managerKey: 'Arijit Nath',
    designation: 'Senior Manager',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Amit Singal',
    email: 'amit.singal@centuryply.com',
    role: ROLES.MANAGER,
    managerKey: 'Amit Singal',
    designation: 'Senior Manager (Field Operations)',
    isPhysicalOnly: true,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Arshi Afreen Jamal',
    email: 'arshi.jamal@centuryply.com',
    role: ROLES.CAPTAIN,
    managerKey: 'Arijit Nath',
    captainKey: 'Arshi Afreen Jamal',
    teamName: 'Unity-II',
    designation: 'Team Captain (Unity-II / Vibrant)',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Suvra Sen',
    email: 'suvra.centuryply@gmail.com',
    role: ROLES.CAPTAIN,
    managerKey: 'Arijit Nath',
    captainKey: 'Suvra Sen',
    teamName: 'Unity-I',
    designation: 'Team Captain (Unity-I)',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    permittedModules: ['consolidated', 'divisions', 'l2', 'productivity'],
    mustChangePassword: false,
    passwordChanged: true,
    status: 'active',
    isProtected: false,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    name: 'Nasima Banu',
    email: 'nasima.banu@centuryply.com',
    role: ROLES.CAPTAIN,
    managerKey: 'Surajit Laha',
    captainKey: 'Nasima Banu',
    teamName: 'Catlyst-II',
    designation: 'Team Captain (Catlyst-II)',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Pallabi Chura',
    email: 'pallabi.chura@centuryply.com',
    role: ROLES.CAPTAIN,
    managerKey: 'Surajit Laha',
    captainKey: 'Pallabi Chura',
    teamName: 'Catlyst-I',
    designation: 'Team Captain (Catlyst-I)',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Ranjana Mohajan',
    email: 'ranjana.mohajan@centuryply.com',
    role: ROLES.CAPTAIN,
    managerKey: 'Niladri Bhadra',
    captainKey: 'Ranjana Mohajan',
    teamName: 'SoarZone-II',
    designation: 'Team Captain (Dynamic Pod)',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Shiuli Bhattacharjee',
    email: 'shiuli.bhattacharjee@centuryply.com',
    role: ROLES.CAPTAIN,
    managerKey: 'Niladri Bhadra',
    captainKey: 'Shiuli Bhattacharjee',
    teamName: 'SoarZone-I',
    designation: 'Team Captain (Apex Pod)',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Silpa Palchina',
    email: 'silpa.palchina@centuryply.com',
    role: ROLES.CAPTAIN,
    managerKey: 'Arpan Ghosh',
    captainKey: 'Silpa Palchina',
    teamName: 'Vibrant',
    designation: 'Team Captain (Vibrant)',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    permittedModules: ['consolidated', 'divisions', 'l2', 'productivity'],
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    name: 'Nabonita Roy',
    email: 'nabonita.roy@centuryply.com',
    role: ROLES.ADMIN,
    qaScope: 'all',
    managerKey: 'all',
    reportsTo: 'Executive Leadership',
    designation: 'Backend & Quality Captain',
    isPhysicalOnly: false,
    canUploadQA: true,
    canUploadL2: true,
    canConductAudits: true,
    permittedModules: ['consolidated', 'divisions', 'l2', 'productivity', 'qa'],
    mustChangePassword: false,
    passwordChanged: true,
    status: 'active',
    isProtected: false,
    createdAt: '2026-11-23T00:00:00.000Z',
  },
  {
    name: 'Arpan Ghosh',
    email: 'arpan.ghosh@centuryply.com',
    role: ROLES.MANAGER,
    qaScope: 'all',
    managerKey: 'all',
    reportsTo: 'Executive Leadership',
    designation: 'Backend & Quality Manager',
    isPhysicalOnly: false,
    canUploadQA: true,
    canUploadL2: true,
    canConductAudits: false,
    permittedModules: ['consolidated', 'divisions', 'l2', 'productivity', 'qa'],
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-12-10T00:00:00.000Z',
  },
  {
    name: 'Pradip Chakraborty',
    email: 'pradip.centuryply@gmail.com',
    role: ROLES.HR_TRAINER,
    managerKey: 'all',
    designation: 'HR & Training Lead',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    canConductAudits: false,
    permittedModules: ['training'],
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-12-10T00:00:00.000Z',
  },
  {
    name: 'Dhriti Sundar Bose',
    email: 'dhriti.bose@centuryply.com',
    role: ROLES.TRAINER,
    managerKey: 'all',
    designation: 'Trainer',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    canConductAudits: false,
    canConductTraining: true,
    permittedModules: ['training'],
    mustChangePassword: true,
    passwordChanged: false,
    status: 'active',
    isProtected: false,
    createdAt: '2026-12-15T00:00:00.000Z',
  },
  { name: 'Arindam Mitra',
    email: 'arindam.centuryply@gmail.com',
    role: ROLES.AUDITOR,
    qaScope: 'all',
    managerKey: 'all',
    captainKey: 'Arindam Mitra',
    teamName: 'QA',
    designation: 'Senior Quality Auditor',
    isPhysicalOnly: false,
    canUploadQA: true,
    canUploadTelephony: true,
    canUploadL2: false,
    permittedModules: ['qa', 'productivity', 'consolidated'],
    mustChangePassword: false,
    passwordChanged: true,
    status: 'active',
    isProtected: false,
    createdAt: '2026-11-23T00:00:00.000Z',
  },
  {
    name: 'Sayan Banik',
    email: 'sayanbanik.centuryply@gmail.com',
    role: ROLES.AUDITOR,
    qaScope: 'self',
    managerKey: 'all',
    designation: 'Quality Auditor',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: false,
    passwordChanged: true,
    status: 'active',
    isProtected: false,
    createdAt: '2026-11-23T00:00:00.000Z',
  },
  {
    name: 'Arnab Chakladaar',
    email: 'arnabcenturyply2024@gmail.com',
    role: ROLES.AUDITOR,
    qaScope: 'self',
    managerKey: 'all',
    designation: 'Quality Auditor',
    isPhysicalOnly: false,
    canUploadQA: false,
    canUploadL2: false,
    mustChangePassword: false,
    passwordChanged: true,
    status: 'active',
    isProtected: false,
    createdAt: '2026-11-23T00:00:00.000Z',
  },
  {
    name: 'Executive Leadership',
    email: 'admin@centuryply.com',
    role: ROLES.ADMIN,
    managerKey: 'all',
    designation: 'Executive Director (All Teams)',
    isPhysicalOnly: false,
    canUploadQA: true,
    canUploadL2: true,
    mustChangePassword: false,
    passwordChanged: true,
    status: 'active',
    isProtected: false,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  // Auto-seeded Relationship Manager (RM) accounts from Digital Joy Team master directory
  // Captains are users who appear as their own captain_name in rmDirectory (member == captain)
  // This dynamically identifies captains instead of using a hardcoded list
  ...(() => {
    const captainNames = new Set();
    if (rmDirectorySeed && Array.isArray(rmDirectorySeed)) {
      for (const r of rmDirectorySeed) {
        if (r.status === 'inactive' || !r.email) continue;
        const rmNameLower = (r.rm_name || '').toLowerCase().trim();
        const captainNameLower = (r.captain_name || '').toLowerCase().trim();
        if (rmNameLower && captainNameLower && rmNameLower === captainNameLower) {
          captainNames.add(rmNameLower);
        }
      }
    }
    return (rmDirectorySeed || [])
      .filter((r) => r.status !== 'inactive' && r.email && !captainNames.has((r.rm_name || '').toLowerCase().trim()))
      .map((r) => ({
        name: r.rm_name,
        email: r.email.toLowerCase().trim(),
        role: ROLES.RM,
        rmName: r.rm_name,
        dialerId: r.dialer_id,
        managerKey: r.manager_name,
        captainKey: r.captain_name,
        teamName: r.team_name,
        mobile: r.mobile_number || '',
        designation: `Relationship Manager (${r.team_name})`,
        isPhysicalOnly: false,
        canUploadQA: false,
        canUploadL2: false,
        permittedModules: ['l2', 'productivity', 'qa'],
        mustChangePassword: true,
        passwordChanged: false,
        status: 'active',
        isProtected: false,
        createdAt: '2026-12-09T00:00:00.000Z',
      }));
  })(),
];

/**
 * Official QA Auditor Roster & Scoped Visibility Registry
 * Credentials are verified exclusively server-side (/api/auth).
 */
export const AUTHORIZED_AUDITORS = [
  {
    name: 'Nabonita Roy',
    email: 'nabonita.roy@centuryply.com',
    designation: 'Backend Team Lead',
    qaScope: 'all',
    role: ROLES.ADMIN,
  },
  {
    name: 'Arindam Mitra',
    email: 'arindam.centuryply@gmail.com',
    designation: 'Senior Quality Auditor',
    qaScope: 'all',
    role: ROLES.AUDITOR,
  },
  {
    name: 'Sayan Banik',
    email: 'sayanbanik.centuryply@gmail.com',
    designation: 'Quality Auditor',
    qaScope: 'self',
    role: ROLES.AUDITOR,
  },
  {
    name: 'Arnab Chakladaar',
    email: 'arnabcenturyply2024@gmail.com',
    designation: 'Quality Auditor',
    qaScope: 'self',
    role: ROLES.AUDITOR,
  },
];

export const AUTHORIZED_AUDITOR_EMAILS = AUTHORIZED_AUDITORS.map((a) => a.email.toLowerCase());

export function isAuthorizedAuditor(user) {
  if (!user) return false;
  if (user.role === ROLES.ADMIN) return true;
  const userEmail = (user.email || '').trim().toLowerCase();
  return AUTHORIZED_AUDITOR_EMAILS.includes(userEmail);
}

export function getAuditorScope(user) {
  if (!user) return 'none';
  if (user.role === ROLES.ADMIN) return 'all';
  const userEmail = (user.email || '').trim().toLowerCase();
  const matched = AUTHORIZED_AUDITORS.find((a) => a.email.toLowerCase() === userEmail);
  if (matched) return matched.qaScope;
  if (user.qaScope) return user.qaScope;
  return user.role === ROLES.AUDITOR ? 'self' : 'none';
}

// =========================================================================
// PROMOTION EMAIL UPDATE UTILITY
// =========================================================================
/**
 * Updates a user's email ID across both auth.js and rmDirectory.json
 * Use this function when a user's email changes due to promotion or role change
 * 
 * @param {string} oldEmail - Current email address
 * @param {string} newEmail - New email address
 * @returns {Object} - Result with success status and details
 */
export function updateUserEmail(oldEmail, newEmail) {
  if (!oldEmail || !newEmail) {
    return { success: false, error: 'Both oldEmail and newEmail are required' };
  }
  
  const normalizedOld = oldEmail.trim().toLowerCase();
  const normalizedNew = newEmail.trim().toLowerCase();
  
  if (normalizedOld === normalizedNew) {
    return { success: false, error: 'Old and new email are the same' };
  }
  
  // Note: This function requires manual edit of both files
  // The function returns instructions for the admin to follow
  return {
    success: true,
    message: 'Email update needed in two locations',
    instructions: {
      file1: {
        path: 'src/utils/auth.js',
        action: `Find user with email '${normalizedOld}' and change to '${normalizedNew}'`,
        affects: 'SEED_USERS array'
      },
      file2: {
        path: 'src/data/rmDirectory.json', 
        action: `Find entry with email '${normalizedOld}' and change to '${normalizedNew}'`,
        affects: 'rmDirectorySeed data'
      },
      afterUpdate: 'Run "npm run build" to verify syntax'
    }
  };
}

/**
 * Bulk update emails from an old domain to new domain
 * Useful for company migrations or domain changes
 * 
 * @param {string} oldDomain - Domain to replace (e.g., 'gmail.com')
 * @param {string} newDomain - New domain (e.g., 'centuryply.com')
 * @returns {Object} - Result with list of affected users
 */
export function bulkUpdateEmailDomain(oldDomain, newDomain) {
  if (!oldDomain || !newDomain) {
    return { success: false, error: 'Both oldDomain and newDomain are required' };
  }
  
  const usersAffected = [];
  
  // This function provides instructions - actual edits must be done manually
  return {
    success: true,
    message: 'Domain migration instructions provided',
    affectedUsers: usersAffected,
    instructions: {
      approach: 'Manual search and replace in SEED_USERS array and rmDirectory.json',
      searchPattern: `@${oldDomain}`,
      replacePattern: `@${newDomain}`,
      caution: 'Verify user identities before making bulk changes',
      afterUpdate: 'Run "npm run build" to verify syntax'
    }
  };
}

// =========================================================================
// DEVELOPER STAGING DEVICE AUTHORIZATION & CLOUD PUBLIC MODULE GATING
// =========================================================================
export const DEV_DEVICE_STORAGE_KEY = 'century_authorized_dev_device_v1';
export const DEV_PREVIEW_PUBLIC_KEY = 'century_preview_public_mode_v1';

export const DEFAULT_PUBLIC_MODULES = {
  consolidated: true,
  divisions: true,
  l2: true,           // L2 Approvals is ON by default
  productivity: true,
  qa: true,
  qc_insights: true,
  training: true
};

export const PUBLIC_MODULES_STORAGE_KEY = 'century_public_modules_config_v2';

// Cloud-synced authoritative mirror updated from /api/auth, /api/state & /api/mutate
let _syncedPublicModulesConfig = null;

export function getPublicModulesConfig() {
  if (_syncedPublicModulesConfig) {
    return { ...DEFAULT_PUBLIC_MODULES, ..._syncedPublicModulesConfig };
  }
  if (typeof window === 'undefined') return { ...DEFAULT_PUBLIC_MODULES };
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const query = searchParams.get('public_modules') || searchParams.get('public');
    if (query) {
      const parts = query.split(',').map(s => s.trim().toLowerCase());
      return {
        consolidated: true,
        divisions: true,
        l2: true,
        productivity: true,
        qa: true,
        qc_insights: true,
        training: true
      };
    }

    const saved = localStorage.getItem(PUBLIC_MODULES_STORAGE_KEY);
    if (saved) {
      return { ...DEFAULT_PUBLIC_MODULES, ...JSON.parse(saved) };
    }
  } catch (e) {}
  return { ...DEFAULT_PUBLIC_MODULES };
}

/**
 * Updates both the in-memory cloud mirror and browser cache for public module release flags.
 */
export function savePublicModulesConfig(newConfig) {
  const normalized = { ...DEFAULT_PUBLIC_MODULES, ...(newConfig || {}) };
  _syncedPublicModulesConfig = normalized;
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PUBLIC_MODULES_STORAGE_KEY, JSON.stringify(normalized));
  } catch (e) {}
}

/**
 * Checks whether developer staging preview UI is enabled on this browser.
 * Note: Cloud data access & mutations always require an authenticated HttpOnly session cookie.
 */
export function isDevDeviceAuthorized() {
  if (typeof window === 'undefined') return false;
  try {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('dev_lock') === 'true' || searchParams.get('dev_revoke') === 'true') {
      localStorage.removeItem(DEV_DEVICE_STORAGE_KEY);
      localStorage.removeItem(DEV_PREVIEW_PUBLIC_KEY);
      return false;
    }
    return localStorage.getItem(DEV_DEVICE_STORAGE_KEY) === 'true';
  } catch (e) {
    return false;
  }
}

export function setDevDeviceAuthorized(authorized = true) {
  if (typeof window === 'undefined') return;
  try {
    if (authorized) {
      localStorage.setItem(DEV_DEVICE_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(DEV_DEVICE_STORAGE_KEY);
    }
  } catch (e) {}
}

export function isPreviewPublicMode() {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(DEV_PREVIEW_PUBLIC_KEY) === 'true';
  } catch (e) {
    return false;
  }
}

export function setPreviewPublicMode(active = true) {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      localStorage.setItem(DEV_PREVIEW_PUBLIC_KEY, 'true');
    } else {
      localStorage.removeItem(DEV_PREVIEW_PUBLIC_KEY);
    }
  } catch (e) {}
}

/**
 * Resolves full standard role modules without staging restrictions
 */
export function getRoleStandardModules(user) {
  if (!user) return ['l2'];
  if (Array.isArray(user.permittedModules)) {
    return user.permittedModules;
  }
  const email = (user.email || '').toLowerCase().trim();
  if (email === 'kushal.centuryply@gmail.com' || isDeveloperUser(user)) {
    return ['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training', 'users'];
  }
  if (email.includes('tanmoy')) {
    return ['l2', 'consolidated', 'divisions'];
  }
  if (email === 'nabonita.roy@centuryply.com' || email.includes('nabonita')) {
    return ['consolidated', 'divisions', 'l2', 'productivity', 'qa'];
  }
  if (email === 'admin@centuryply.com') {
    return ['consolidated', 'divisions', 'l2', 'productivity', 'qa'];
  }
  if (email === 'arindam.centuryply@gmail.com' || email.includes('arindam')) {
    // Arindam Mitra - QA Auditor: 3 views (qa, productivity, consolidated)
    return ['qa', 'productivity', 'consolidated'];
  }
  if (email === 'suvra.centuryply@gmail.com' || email === 'suvra.sen@centuryply.com' || (user.role === ROLES.CAPTAIN && (user.teamName || '').toLowerCase() === 'unity-i')) {
    // Suvra Sen - Unity I Captain: 4 views (l2, productivity, consolidated, divisions)
    return ['l2', 'productivity', 'consolidated', 'divisions'];
  }
  if (user.role === ROLES.HR_TRAINER) {
    return ['training', 'users'];
  }
  if (user.role === ROLES.TRAINER) {
    return ['training'];
  }
  if (user.role === ROLES.AUDITOR) {
    return ['qa'];
  }
  if (user.role === ROLES.RM) {
    return ['consolidated', 'divisions', 'l2', 'productivity', 'qa'];
  }
  if (user.role === ROLES.MANAGER || user.role === ROLES.CAPTAIN) {
    return ['consolidated', 'divisions', 'l2', 'productivity', 'qa'];
  }
  if (user.role === ROLES.ADMIN) {
    return ['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'users', 'training'];
  }
  return ['consolidated'];
}

/**
 * Resolves the array of module keys permitted for the authenticated user.
 * Available modules: 'consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training', 'users'
 *
 * Staging Lock Policy:
 * On Public / Outside Devices (or when Developer toggles "Public Preview"):
 * - Only modules toggled ON in the Developer Public Module Release Controller are permitted!
 * - Other modules are strictly locked and hidden from navigation and DOM.
 *
 * Developer Device Mode:
 * - When the device is authorized and not in Public Preview, all role-assigned modules are unlocked.
 */
export function getPermittedModules(user, publicConfigOverride = null) {
  // If user has explicit permittedModules set (governance-controlled), use those
  if (user && Array.isArray(user.permittedModules) && user.permittedModules.length > 0) {
    const explicitModules = [...new Set(user.permittedModules)];
    const isDevActive = isDevDeviceAuthorized() && !isPreviewPublicMode();
    
    if (isDevActive) {
      return explicitModules.filter(mod => mod !== 'users');
    }
    
    // On Public / Outside Devices, still respect user's explicit module assignment
    const publicConfig = publicConfigOverride
      ? { ...DEFAULT_PUBLIC_MODULES, ...publicConfigOverride }
      : getPublicModulesConfig();
    const publicAllowed = Object.keys(publicConfig).filter(k => publicConfig[k]);
    
    // Users with explicit modules get priority, but still respect public gating for non-dev mode
    const permitted = explicitModules.filter(mod =>
      publicAllowed.includes(mod) || (mod === 'qa' && user?.role !== ROLES.RM && Boolean(publicConfig.qc_insights))
    );
    
    return permitted.filter(mod => mod !== 'users');
  }
  
  const standardModules = getRoleStandardModules(user);
  const isDevActive = isDevDeviceAuthorized() && !isPreviewPublicMode();

  // In Developer Unlocked mode: full role permissions
  if (isDevActive) {
    return standardModules;
  }

  // On Public / Outside Devices (or in Developer Public Preview Mode):
  // Filter by developer-controlled cloud public release flags
  const publicConfig = publicConfigOverride
    ? { ...DEFAULT_PUBLIC_MODULES, ...publicConfigOverride }
    : getPublicModulesConfig();
  const publicAllowed = Object.keys(publicConfig).filter(k => publicConfig[k]);

  // Public users can only view modules that are both role-assigned AND toggled ON publicly
  const permitted = standardModules.filter(mod =>
    publicAllowed.includes(mod) || (mod === 'qa' && user?.role !== ROLES.RM && Boolean(publicConfig.qc_insights))
  );

  // 'users' management console is strictly admin/dev-only, never public
  return permitted.filter(mod => mod !== 'users');
}

/**
 * Resolves QA sub-module visibility when running on a Public / Outside device:
 * - 'full': Developer Unlocked mode OR publicConfig.qa === true
 * - 'insights_only': Public mode with publicConfig.qa === false AND publicConfig.qc_insights === true
 * - 'none': Neither enabled
 */
export function getQaPublicAccess(user, publicConfigOverride = null) {
  const standardModules = getRoleStandardModules(user);
  if (!standardModules.includes('qa')) return 'none';
  const isDevActive = isDevDeviceAuthorized() && !isPreviewPublicMode();
  if (user?.role === ROLES.RM) {
    if (isDevActive) return 'rm_history_only';
    const publicConfig = publicConfigOverride
      ? { ...DEFAULT_PUBLIC_MODULES, ...publicConfigOverride }
      : getPublicModulesConfig();
    return publicConfig.qa ? 'rm_history_only' : 'none';
  }
  if (isDevActive) return 'full';

  const publicConfig = publicConfigOverride
    ? { ...DEFAULT_PUBLIC_MODULES, ...publicConfigOverride }
    : getPublicModulesConfig();
  if (publicConfig.qa) return 'full';
  if (publicConfig.qc_insights) return 'insights_only';
  return 'none';
}

/**
 * Resolves the array of upload tabs permitted in the Universal Ingestion Center.
 * Available tabs: 'l2', 'telephony', 'qa', 'dialer'
 */
export function getAllowedUploadTabs(user, publicConfigOverride = null) {
  if (!user) return [];

  const email = (user.email || '').toLowerCase().trim();
  const isDevActive = isDevDeviceAuthorized() && !isPreviewPublicMode();

  if (isDevActive) {
    if (
      email === 'kushal.centuryply@gmail.com' ||
      email.includes('tanmoy') ||
      user.role === ROLES.ADMIN ||
      isDeveloperUser(user)
    ) {
      return ['l2', 'telephony', 'attendance', 'qa', 'dialer'];
    }
    const tabs = [];
    if (user.canUploadL2) tabs.push('l2');
    if (user.canUploadTelephony) tabs.push('telephony', 'attendance');
    else if (user.role === ROLES.HR_TRAINER || user.canUploadTraining) tabs.push('attendance');
    if (user.canUploadQA) tabs.push('qa', 'dialer');
    return tabs;
  }

  // On Public / Outside Devices:
  const publicConfig = publicConfigOverride
    ? { ...DEFAULT_PUBLIC_MODULES, ...publicConfigOverride }
    : getPublicModulesConfig();
  const allowed = [];
  if (publicConfig.l2 && (email === 'kushal.centuryply@gmail.com' || email.includes('tanmoy') || user.role === ROLES.ADMIN || user.canUploadL2)) {
    allowed.push('l2');
  }
  if (publicConfig.productivity && (user.role === ROLES.ADMIN || isDeveloperUser(user) || user.canUploadTelephony)) {
    allowed.push('telephony', 'attendance');
  } else if (user.role === ROLES.HR_TRAINER || user.canUploadTraining) {
    allowed.push('attendance');
  }
  if (publicConfig.qa && (user.role === ROLES.ADMIN || user.canUploadQA || isDeveloperUser(user))) {
    allowed.push('qa', 'dialer');
  }
  return allowed;
}

/**
 * Validates whether the user is authorized to perform call evaluations on the QA scorecard.
 * - Authorized QA Auditors & Super Admin: true
 * - Senior Managers, Team Captains, Viewers: false (Read-only review of audits and 7 QC tools)
 */
export function canConductCallAudits(user) {
  if (!user) return false;
  if (user.role === ROLES.MANAGER || user.role === ROLES.CAPTAIN || user.role === ROLES.RM || user.role === ROLES.VIEWER) {
    return false;
  }
  return isAuthorizedAuditor(user);
}

export function getAllUsers() {
  return SEED_USERS;
}

/**
 * Validates whether the active authenticated profile is the authorized Developer / Super Admin.
 * Developer-only features (e.g. historical data purge) are restricted to this profile.
 */
export function isDeveloperUser(user) {
  if (!user) return false;
  const email = (user.email || '').toLowerCase().trim();
  const desig = (user.designation || '').toLowerCase().trim();
  const role = (user.role || '').toLowerCase().trim();
  return (
    email === 'kushal.centuryply@gmail.com' ||
    email.includes('kushal') ||
    desig.includes('developer') ||
    (role === ROLES.ADMIN && desig.includes('super admin'))
  );
}

/**
 * Full Quality Assurance Analytics Suite access is restricted exclusively to:
 * - Quality Auditors (Sayan, Arnab, Arindam)
 * - Backend & Quality Captain (Nabonita Roy)
 * - Backend & Quality Manager (Arpan Ghosh)
 * - Developer (Kushal Kar)
 * All other roles (Senior Managers, Team Captains, etc.) receive the Call Defect Overview & Pareto Chart.
 */
export function hasFullQaAnalyticsAccess(user) {
  if (!user) return false;
  if (isDeveloperUser(user)) return true;
  if (user.role === ROLES.AUDITOR) return true;
  const email = (user.email || '').toLowerCase().trim();
  const name = (user.name || '').toLowerCase().trim();
  return (
    email === 'nabonita.roy@centuryply.com' ||
    email === 'arpan.ghosh@centuryply.com' ||
    name.includes('nabonita') ||
    name.includes('arpan ghosh')
  );
}

/**
 * Validates whether a user is authorized to view the Central Upload Records & Ingestion Ledger.
 * Permitted viewing roles per business rules:
 * 1. Developer (Kushal Kar or isDevDevice)
 * 2. Backend Team: tanmoykar.centuryply@gmail.com, nabonita.roy@centuryply.com
 * 3. All Senior Managers (Niladri Bhadra, Surajit Laha, Arijit Nath, Amit Singal, or user.role === ROLES.MANAGER)
 * 4. Executive Leadership (admin@centuryply.com or Executive Director/Leadership designation)
 */
export function canViewUploadLog(user, isDevDevice = false) {
  if (!user) return false;
  if (isDevDevice) return true;

  const email = (user.email || '').toLowerCase().trim();
  const name = (user.name || '').toLowerCase().trim();
  const desig = (user.designation || '').toLowerCase().trim();
  const role = user.role;

  // 1. Developer
  if (isDeveloperUser(user) || email.includes('kushal') || name.includes('kushal')) {
    return true;
  }

  // 2. Backend Team
  if (email === 'tanmoykar.centuryply@gmail.com' || email === 'nabonita.roy@centuryply.com') {
    return true;
  }

  // 3. All Senior Managers
  if (
    role === ROLES.MANAGER ||
    role === 'manager' ||
    email === 'surajit.laha@centuryply.com' ||
    email === 'niladri.bhadra@centuryply.com' ||
    email === 'arijit.nath@centuryply.com' ||
    email === 'amit.singal@centuryply.com'
  ) {
    return true;
  }

  // 4. Executive Leadership
  if (
    email === 'admin@centuryply.com' ||
    name.includes('executive leadership') ||
    desig.includes('executive') ||
    desig.includes('leadership') ||
    desig.includes('director') ||
    role === ROLES.ADMIN
  ) {
    return true;
  }

  return false;
}

/**
 * Validates whether a user is authorized to edit / modify / delete records in the Central Upload Log.
 * Strictly Developer ONLY.
 */
export function canEditUploadLog(user, isDevDevice = false) {
  if (!user) return false;
  if (user.role === ROLES.ADMIN && isDevDevice) return true;

  const email = (user.email || '').toLowerCase().trim();
  const name = (user.name || '').toLowerCase().trim();
  const desig = (user.designation || '').toLowerCase().trim();

  return (
    isDeveloperUser(user) ||
    email.includes('kushal') ||
    name.includes('kushal') ||
    desig.includes('developer')
  );
}

const TEMP_PASSWORD_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';

export function generateTemporaryPassword(length = 16) {
  let password = '';
  const cryptoObj = typeof window !== 'undefined' && window.crypto ? window.crypto : (typeof require === 'function' ? require('crypto') : null);

  if (cryptoObj && cryptoObj.getRandomValues) {
    const array = new Uint32Array(length);
    cryptoObj.getRandomValues(array);
    for (let i = 0; i < length; i++) {
      password += TEMP_PASSWORD_CHARS[array[i] % TEMP_PASSWORD_CHARS.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      password += TEMP_PASSWORD_CHARS[Math.floor(Math.random() * TEMP_PASSWORD_CHARS.length)];
    }
  }
  return password;
}


