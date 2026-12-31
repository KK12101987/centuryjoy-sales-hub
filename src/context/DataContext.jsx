import React, { createContext, useContext, useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  SEED_USERS,
  ROLES,
  getPermittedModules,
  isDevDeviceAuthorized,
  setDevDeviceAuthorized,
  isPreviewPublicMode,
  setPreviewPublicMode,
  getPublicModulesConfig,
  savePublicModulesConfig,
} from '../utils/auth';
import {
  verifyWatermarkIntegrity,
  initAntiTamperWatcher,
  getWatermarkChecksumMultiplier,
  secureFetch,
} from '../utils/integrity';
import {
  readCloudCache,
  writeCloudCache,
  clearCloudCache,
  compressPayloadForUpload,
} from '../utils/clientCache';
import { normalizeQaAuditForSync } from '../utils/qaHelpers';
import { canonicalNameKey } from '../utils/attendanceHelpers';

// Minimal public shell default before cloud governance state hydrates
const DEFAULT_EMPTY_HIERARCHY = { tree: {} };

// Legacy localStorage keys from pre-cloud client builds that exhausted the 5 MB quota
const LEGACY_STORAGE_KEYS_TO_PRUNE = [
  'century_uploaded_tickets_v2',
  'century_telephony_data_v3',
  'century_qa_audits_v2',
  'century_dialer_calls_v2',
  'century_upload_records_log',
  'century_rm_directory_v2',
  'century_hierarchy_tree_v2',
  'century_joy_users_registry_v2',
  'century_joy_auth_user_v2',
  'century_team_email_chains',
  'century_mail_chain_history',
  'century_coaching_logs',
  'century_custom_teams_v2',
  'century_removed_teams_v2',
  'century_last_offboard_action',
];

const DataContext = createContext(null);

export function DataProvider({ children }) {
  // 1. Rule 22 Anti-Tamper DRM initialization
  useEffect(() => {
    initAntiTamperWatcher(() => {});
  }, []);

  // Purge bloated legacy localStorage keys once so browser quota remains clean
  useEffect(() => {
    try {
      for (const k of LEGACY_STORAGE_KEYS_TO_PRUNE) {
        localStorage.removeItem(k);
      }
    } catch {
      // Ignore storage access errors in restricted modes
    }
  }, []);

  // 2. Cloud Authentication & Sync Status
  const [currentUser, setCurrentUser] = useState(null);
  const [authBootstrapping, setAuthBootstrapping] = useState(true);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState(null);

  const [users, setUsers] = useState(SEED_USERS);

  // Staging / Public Device UI Preview Controls (Data RBAC is enforced strictly on backend)
  const [isDevDevice, setIsDevDevice] = useState(() => isDevDeviceAuthorized());
  const [previewPublicMode, setPreviewPublicModeState] = useState(() => isPreviewPublicMode());

  // Cloud-Synced Public Module Release Controls
  const [publicModulesConfig, setPublicModulesConfig] = useState(() => getPublicModulesConfig());
  const [isDevModuleModalOpen, setIsDevModuleModalOpen] = useState(false);

  // Domain Datasets (Populated cleanly from /api/state + IndexedDB cache after authentication)
  const [hierarchy, setHierarchy] = useState(DEFAULT_EMPTY_HIERARCHY);
  const [tickets, setTickets] = useState([]);
  const [telephony, setTelephony] = useState([]);
  const [qaAudits, setQaAudits] = useState([]);
  const [dialerCalls, setDialerCalls] = useState([]);
  const [uploadHistory, setUploadHistory] = useState([]);
  const [rmDirectory, setRmDirectory] = useState([]);
  const [teamEmailChains, setTeamEmailChains] = useState({});
  const [mailChainHistory, setMailChainHistory] = useState([]);
  const [coachingLogs, setCoachingLogs] = useState([]);
  const [trainingBatches, setTrainingBatches] = useState([]);
  const [dailyAttendance, setDailyAttendance] = useState([]);
  const [customTeams, setCustomTeams] = useState([]);
  const [removedTeams, setRemovedTeams] = useState([]);
  const [lastOffboardAction, setLastOffboardAction] = useState(null);
  const [loginLogs, setLoginLogs] = useState([]);

  // Ref mirrors avoid stale closures in async mutations & keep IndexedDB cache current
  const cloudVersionsRef = useRef({ tickets: 0, telephony: 0, qaOps: 0, governance: 0 });
  const cacheSnapshotRef = useRef({
    tickets: [],
    telephony: [],
    qaOps: {},
    governance: {},
  });

  // 3. Active Module
  const [activeModule, setActiveModule] = useState(() => {
    try {
      return localStorage.getItem('century_active_module_v2') || 'l2';
    } catch {
      return 'l2';
    }
  });

  const switchModule = (mod) => {
    verifyWatermarkIntegrity();
    const permitted = getPermittedModules(currentUser, publicModulesConfig);
    const target = permitted.includes(mod) ? mod : (permitted[0] || 'l2');
    setActiveModule(target);
    try {
      localStorage.setItem('century_active_module_v2', target);
    } catch {}
  };

  const togglePreviewPublicMode = () => {
    const nextState = !previewPublicMode;
    setPreviewPublicModeState(nextState);
    setPreviewPublicMode(nextState);
    const permitted = getPermittedModules(currentUser, publicModulesConfig);
    if (!permitted.includes(activeModule)) {
      const fallback = permitted[0] || 'l2';
      setActiveModule(fallback);
      try {
        localStorage.setItem('century_active_module_v2', fallback);
      } catch {}
    }
  };

  // Keep activeModule aligned whenever user or public gates update
  useEffect(() => {
    if (!currentUser) return;
    const permitted = getPermittedModules(currentUser, publicModulesConfig);
    if (permitted.length > 0 && !permitted.includes(activeModule)) {
      const fallback = permitted[0];
      setActiveModule(fallback);
      try {
        localStorage.setItem('century_active_module_v2', fallback);
      } catch {}
    }
  }, [currentUser, publicModulesConfig, previewPublicMode, isDevDevice]);

  // 4. Theme State
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('century_theme_v2');
      if (saved) return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('century_theme_v2', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // 4b. Dynamic Display Resolution Scaling & Auto-Fit Engine
  const computeAutoZoom = () => {
    if (typeof window === 'undefined') return 1.0;
    let browserZoom = 1.0;
    try {
      if (window.outerWidth && window.innerWidth) {
        browserZoom = window.outerWidth / window.innerWidth;
      }
    } catch {}
    if (browserZoom <= 0.85) return 1.0;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w < 1024) return 1.0;
    if (h < 720) return 0.80;
    if (h < 860) return 0.85;
    if (h < 1020) return 0.90;
    return 1.0;
  };

  const [displayScale, setDisplayScaleState] = useState(() => {
    try {
      return localStorage.getItem('century_display_scale_v2') || 'auto';
    } catch {
      return 'auto';
    }
  });

  const [effectiveZoom, setEffectiveZoom] = useState(() => {
    try {
      const saved = localStorage.getItem('century_display_scale_v2') || 'auto';
      if (saved === 'auto') return computeAutoZoom();
      return parseFloat(saved) / 100 || 1.0;
    } catch {
      return 1.0;
    }
  });

  useEffect(() => {
    if (displayScale !== 'auto') {
      setEffectiveZoom(parseFloat(displayScale) / 100 || 1.0);
      return;
    }
    const handleResize = () => setEffectiveZoom(computeAutoZoom());
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [displayScale]);

  const updateDisplayScale = (newScale) => {
    setDisplayScaleState(newScale);
    try {
      localStorage.setItem('century_display_scale_v2', newScale);
    } catch {}
    if (newScale !== 'auto') {
      setEffectiveZoom(parseFloat(newScale) / 100 || 1.0);
    } else {
      setEffectiveZoom(computeAutoZoom());
    }
  };

  // 5. Hydrate Domain Payload into React State & Ref Snapshot
  const applyDomainPayloads = useCallback((domainData, versions = null, userForCache = null) => {
    if (!domainData) return;
    if (versions) {
      cloudVersionsRef.current = { ...cloudVersionsRef.current, ...versions };
    }

    if (domainData.tickets !== undefined) {
      const nextTickets = Array.isArray(domainData.tickets) ? domainData.tickets : [];
      cacheSnapshotRef.current.tickets = nextTickets;
      setTickets(nextTickets);
    }
    if (domainData.telephony !== undefined) {
      const nextTel = Array.isArray(domainData.telephony) ? domainData.telephony : [];
      cacheSnapshotRef.current.telephony = nextTel;
      setTelephony(nextTel);
    }
    if (domainData.qaOps !== undefined) {
      const q = domainData.qaOps || {};
      const activeRmDir = Array.isArray(domainData.governance?.rmDirectory)
        ? domainData.governance.rmDirectory
        : (cacheSnapshotRef.current.governance?.rmDirectory || rmDirectory);
      const normalizedQaAudits = Array.isArray(q.qaAudits)
        ? q.qaAudits.map((a) => normalizeQaAuditForSync(a, activeRmDir))
        : [];
      const nextQaOps = { ...q, qaAudits: normalizedQaAudits };
      cacheSnapshotRef.current.qaOps = nextQaOps;
      setQaAudits(normalizedQaAudits);
      setDialerCalls(Array.isArray(q.dialerCalls) ? q.dialerCalls : []);
      setUploadHistory(Array.isArray(q.uploadHistory) ? q.uploadHistory : []);
      setTeamEmailChains(q.teamEmailChains || {});
      setMailChainHistory(Array.isArray(q.mailChainHistory) ? q.mailChainHistory : []);
      setCoachingLogs(Array.isArray(q.coachingLogs) ? q.coachingLogs : []);
      setTrainingBatches(Array.isArray(q.trainingBatches) ? q.trainingBatches : []);
      setDailyAttendance(Array.isArray(q.dailyAttendance) ? q.dailyAttendance : []);
    }
    if (domainData.governance !== undefined) {
      const g = domainData.governance || {};
      cacheSnapshotRef.current.governance = g;
      if (g.hierarchy) setHierarchy(g.hierarchy);
      if (Array.isArray(g.rmDirectory)) setRmDirectory(g.rmDirectory);
      if (Array.isArray(g.users) && g.users.length > 0) setUsers(g.users);
      if (Array.isArray(g.loginLogs)) setLoginLogs(g.loginLogs);
      if (Array.isArray(g.customTeams)) setCustomTeams(g.customTeams);
      if (Array.isArray(g.removedTeams)) setRemovedTeams(g.removedTeams);
      if (g.lastOffboardAction !== undefined) setLastOffboardAction(g.lastOffboardAction);
      if (g.publicModulesConfig && userForCache !== null) {
        savePublicModulesConfig(g.publicModulesConfig);
        setPublicModulesConfig(g.publicModulesConfig);
      }
    }

    const emailKey = (userForCache?.email || '').toLowerCase().trim();
    if (emailKey) {
      writeCloudCache(emailKey, {
        versions: cloudVersionsRef.current,
        data: cacheSnapshotRef.current,
        updatedAt: new Date().toISOString(),
      });
    }
  }, []);

  const persistCacheSnapshot = useCallback((emailOverride = null) => {
    const emailKey = (emailOverride || currentUser?.email || '').toLowerCase().trim();
    if (!emailKey) return;
    writeCloudCache(emailKey, {
      versions: cloudVersionsRef.current,
      data: cacheSnapshotRef.current,
      updatedAt: new Date().toISOString(),
    });
  }, [currentUser]);

  const syncSeqRef = useRef(0);
  const syncAbortRef = useRef(null);

  // 6. Fetch Incremental Cloud State from /api/state (Zero Polling)
  const syncCloudState = useCallback(async ({ force = false, userOverride = null, cachedVersions = null } = {}) => {
    verifyWatermarkIntegrity();
    const targetUser = userOverride || currentUser;
    if (!targetUser) return null;

    if (syncAbortRef.current) {
      syncAbortRef.current.abort();
    }
    const controller = new AbortController();
    syncAbortRef.current = controller;
    const requestSeq = ++syncSeqRef.current;

    setCloudSyncing(true);
    setCloudError(null);
    try {
      const v = cachedVersions || cloudVersionsRef.current;
      const params = new URLSearchParams({
        vt: String(force ? 0 : (v.tickets || 0)),
        vtel: String(force ? 0 : (v.telephony || 0)),
        vqa: String(force ? 0 : (v.qaOps || 0)),
        vgov: String(force ? 0 : (v.governance || 0)),
        force: force ? '1' : '0',
      });
      const res = await secureFetch(`/api/state?${params.toString()}`, {
        method: 'GET',
        signal: controller.signal
      });
      if (requestSeq !== syncSeqRef.current) return null;
      const payload = await res.json();
      if (requestSeq !== syncSeqRef.current) return null;
      if (!res.ok || payload.success === false) {
        if (res.status === 401) {
          setDevDeviceAuthorized(false);
          setPreviewPublicMode(false);
          setIsDevDevice(false);
          setPreviewPublicModeState(false);
          setCurrentUser(null);
          return null;
        }
        throw new Error(payload.error || payload.message || 'Failed to sync cloud dashboard data.');
      }

      if (payload.user) {
        setCurrentUser(payload.user);
      }
      applyDomainPayloads(payload.data || {}, payload.versions, payload.user || targetUser);
      return payload;
    } catch (err) {
      if (err?.name === 'AbortError' || requestSeq !== syncSeqRef.current) {
        return null;
      }
      setCloudError(err.message || 'Cloud sync encountered an error.');
      throw err;
    } finally {
      if (requestSeq === syncSeqRef.current) {
        setCloudSyncing(false);
      }
    }
  }, [currentUser, applyDomainPayloads]);

  // Helper to apply user scope defaults when authenticating or switching session
  const bindUserScopeState = useCallback((user, pubConfig = null, forceCommandCenter = false) => {
    if (pubConfig) {
      savePublicModulesConfig(pubConfig);
      setPublicModulesConfig(pubConfig);
    }
    setCurrentUser(user);

    const email = (user?.email || '').toLowerCase().trim();
    if (email === 'kushal.centuryply@gmail.com') {
      setDevDeviceAuthorized(true);
      setIsDevDevice(true);
    }

    const effectiveMgr = user?.managerKey || (user?.role === ROLES.MANAGER ? user.name : null);
    const effectiveCap = user?.captainKey || (user?.role === ROLES.CAPTAIN ? (user.teamName || user.name) : null);

    if (user?.role === ROLES.MANAGER && effectiveMgr && effectiveMgr !== 'all') {
      setSelectedManager(effectiveMgr);
      setScopeFilter({ manager: effectiveMgr, captain: 'all', stream: 'all' });
    } else if (user?.role === ROLES.CAPTAIN) {
      setSelectedManager(effectiveMgr || 'all');
      setSelectedCaptain(effectiveCap || 'all');
      setScopeFilter({ manager: effectiveMgr || 'all', captain: effectiveCap || 'all', stream: 'all' });
    } else {
      setSelectedManager('all');
      setSelectedCaptain('all');
      setScopeFilter({ manager: 'all', captain: 'all', stream: 'all' });
    }

    const permitted = getPermittedModules(user, pubConfig || publicModulesConfig);
    if (permitted.length > 0) {
      setActiveModule((prevMod) => {
        const nextMod = (forceCommandCenter && permitted.includes('consolidated'))
          ? 'consolidated'
          : (permitted.includes(prevMod) ? prevMod : permitted[0]);
        try { localStorage.setItem('century_active_module_v2', nextMod); } catch {}
        return nextMod;
      });
    }
  }, [publicModulesConfig]);

  // 7. Initial Session Restore on Page Load (GET /api/auth -> IndexedDB -> GET /api/state)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await secureFetch('/api/auth', { method: 'GET' });
        const data = await res.json();
        if (cancelled) return;

        if (data.publicModulesConfig) {
          savePublicModulesConfig(data.publicModulesConfig);
          setPublicModulesConfig(data.publicModulesConfig);
        }

        if (data.authenticated && data.user) {
          bindUserScopeState(data.user, data.publicModulesConfig);
          const emailKey = (data.user.email || '').toLowerCase().trim();
          const cached = await readCloudCache(emailKey);
          if (!cancelled && cached?.data) {
            applyDomainPayloads(cached.data, cached.versions, null);
          }
          if (!cancelled) {
            await syncCloudState({
              force: false,
              userOverride: data.user,
              cachedVersions: cached?.versions || null,
            }).catch(() => {});
          }
        }
      } catch {
        // Fallback: stay at login screen cleanly if offline
      } finally {
        if (!cancelled) setAuthBootstrapping(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const [backups, setBackups] = useState([]);
  const [aprArchives, setAprArchives] = useState([]);

  const listAprArchives = async () => {
    const res = await secureFetch('/api/apr-archive', { method: 'GET' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load APR archives.');
    setAprArchives(Array.isArray(data.archives) ? data.archives : []);
    return data.archives || [];
  };

  const archiveAprFile = async ({ fileName, mimeType, base64Content, rowCount }) => {
    verifyWatermarkIntegrity();
    const res = await secureFetch('/api/apr-archive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName, mimeType, base64Content, rowCount }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to archive APR file.');
    if (Array.isArray(data.archives)) setAprArchives(data.archives);
    return data.archive;
  };

  const downloadOriginalAprFile = async (archiveId) => {
    const res = await secureFetch(`/api/apr-archive?action=download&id=${encodeURIComponent(archiveId)}`, { method: 'GET' });
    const data = await res.json();
    if (!res.ok || !data.archive?.base64Content) throw new Error(data.error || 'Failed to download original APR file.');
    const binStr = atob(data.archive.base64Content);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const blob = new Blob([bytes], { type: data.archive.mimeType || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = data.archive.fileName || `${archiveId}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const listCloudBackups = async () => {
    const res = await secureFetch('/api/backup', { method: 'GET' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load backups.');
    setBackups(Array.isArray(data.backups) ? data.backups : []);
    return data.backups || [];
  };

  const createCloudBackup = async () => {
    verifyWatermarkIntegrity();
    const res = await secureFetch('/api/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create' }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to create backup.');
    if (Array.isArray(data.backups)) setBackups(data.backups);
    return data;
  };

  const exportBrowserCacheSnapshot = () => {
    const snap = {
      exportedAt: new Date().toISOString(),
      tickets: cacheSnapshotRef.current.tickets || tickets || [],
      telephony: cacheSnapshotRef.current.telephony || telephony || [],
      qaOps: cacheSnapshotRef.current.qaOps || {
        qaAudits: resolvedQaAudits,
        dialerCalls: resolvedDialerCalls,
        uploadHistory,
        teamEmailChains,
        mailChainHistory,
        coachingLogs: resolvedCoachingLogs,
        trainingBatches,
        dailyAttendance
      },
      governance: {
        hierarchy,
        rmDirectory,
        customTeams,
        removedTeams,
        publicModulesConfig
      }
    };
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CenturyJoy_Cache_Snapshot_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return snap;
  };

  const restoreBrowserCacheToCloud = async (customSnapshot = null) => {
    verifyWatermarkIntegrity();
    const snap = customSnapshot || {
      tickets: cacheSnapshotRef.current.tickets || tickets || [],
      telephony: cacheSnapshotRef.current.telephony || telephony || [],
      qaOps: cacheSnapshotRef.current.qaOps || {
        qaAudits: resolvedQaAudits,
        dialerCalls: resolvedDialerCalls,
        uploadHistory,
        teamEmailChains,
        mailChainHistory,
        coachingLogs: resolvedCoachingLogs,
        trainingBatches,
        dailyAttendance
      },
      governance: {
        hierarchy,
        rmDirectory,
        customTeams,
        removedTeams,
        publicModulesConfig
      }
    };
    const sendDomain = async (domain, dataObj) => {
      const packed = await compressPayloadForUpload(dataObj);
      return mutateCloud({
        action: 'restore_domain_snapshot',
        domain,
        ...(packed.compressed && packed.gzBase64 ? { gzRows: packed.gzBase64 } : { payload: dataObj })
      });
    };
    await sendDomain('governance', snap.governance || {});
    await sendDomain('tickets', snap.tickets || []);
    await sendDomain('telephony', snap.telephony || []);
    await sendDomain('qaOps', snap.qaOps || {});
    return {
      tickets: (snap.tickets || []).length,
      telephony: (snap.telephony || []).length,
      qaAudits: (snap.qaOps?.qaAudits || []).length,
      dailyAttendance: (snap.qaOps?.dailyAttendance || []).length
    };
  };

  const downloadCloudBackup = async (backupId) => {
    const res = await secureFetch(`/api/backup?action=download&id=${encodeURIComponent(backupId)}`, { method: 'GET' });
    const data = await res.json();
    if (!res.ok || !data.snapshot) throw new Error(data.error || 'Failed to download backup.');
    const blob = new Blob([JSON.stringify(data.snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${backupId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const restoreCloudBackup = async (backupId) => {
    verifyWatermarkIntegrity();
    const res = await secureFetch('/api/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restore', backupId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to restore backup.');
    if (Array.isArray(data.backups)) setBackups(data.backups);
    await syncWithCloud(true);
    return data;
  };

  // Automatic Daily Backup safeguard (runs once per IST day when Super Admin opens the app)
  useEffect(() => {
    if (!currentUser || currentUser.role !== ROLES.ADMIN) return;
    const istDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
    try {
      if (localStorage.getItem('century_daily_backup_checked') === istDay) return;
    } catch {}
    let cancelled = false;
    (async () => {
      try {
        const res = await secureFetch('/api/backup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'ensure_daily' }),
        });
        const data = await res.json();
        if (!cancelled && res.ok) {
          if (Array.isArray(data.backups)) setBackups(data.backups);
          try {
            localStorage.setItem('century_daily_backup_checked', istDay);
          } catch {}
        }
      } catch {
        // Silent background safeguard; user can still trigger manually in Backups tab
      }
    })();
    return () => { cancelled = true; };
  }, [currentUser?.email, currentUser?.role]);

  // Unified Cloud Mutation Caller
  const mutateCloud = async (bodyPayload) => {
    verifyWatermarkIntegrity();
    const res = await secureFetch('/api/mutate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
    });
    const rawText = await res.text();
    let data = null;
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      throw new Error(
        res.status >= 500
          ? `Server error (${res.status}): Cloud database request timed out or failed. Please wait a moment and retry.`
          : `Unexpected server response (${res.status}).`
      );
    }
    if (!res.ok || data.success === false) {
      throw new Error(data.error || data.message || 'Cloud persistence operation failed.');
    }
    // Do not advance cloudVersionsRef here: partial mutations must not stamp a newer server version
    // onto an incomplete local cache, otherwise /api/state would skip syncing missed background updates.
    return data;
  };

  // Public Gate Controls (Admin/Developer only, persisted to cloud Blob)
  const updatePublicModuleToggle = async (moduleKey, enabled) => {
    const next = { ...publicModulesConfig, [moduleKey]: !!enabled };
    savePublicModulesConfig(next);
    setPublicModulesConfig(next);
    try {
      const res = await mutateCloud({ action: 'update_public_modules', config: next });
      if (res.publicModulesConfig) {
        savePublicModulesConfig(res.publicModulesConfig);
        setPublicModulesConfig(res.publicModulesConfig);
        cacheSnapshotRef.current.governance = {
          ...cacheSnapshotRef.current.governance,
          publicModulesConfig: res.publicModulesConfig,
        };
        persistCacheSnapshot();
      }
    } catch (err) {
      setCloudError(err.message);
      throw err;
    }
  };

  const setAllPublicModules = async (newConfig) => {
    savePublicModulesConfig(newConfig);
    setPublicModulesConfig(newConfig);
    try {
      const res = await mutateCloud({ action: 'update_public_modules', config: newConfig });
      if (res.publicModulesConfig) {
        savePublicModulesConfig(res.publicModulesConfig);
        setPublicModulesConfig(res.publicModulesConfig);
        cacheSnapshotRef.current.governance = {
          ...cacheSnapshotRef.current.governance,
          publicModulesConfig: res.publicModulesConfig,
        };
        persistCacheSnapshot();
      }
    } catch (err) {
      setCloudError(err.message);
      throw err;
    }
  };

  const updateHierarchy = async (newTree) => {
    verifyWatermarkIntegrity();
    setHierarchy(newTree);
    cacheSnapshotRef.current.governance = { ...cacheSnapshotRef.current.governance, hierarchy: newTree };
    await mutateCloud({ action: 'update_hierarchy', hierarchy: newTree });
    persistCacheSnapshot();
  };

  // 8. Selected Month & Filter States (Auto-selects latest populated month cleanly)
  const [selectedMonth, setSelectedMonth] = useState(() => {
    try {
      return localStorage.getItem('century_selected_month_v2') || '2026-11';
    } catch {
      return '2026-11';
    }
  });

  const selectMonth = (monthKey) => {
    setSelectedMonth(monthKey);
    try {
      localStorage.setItem('century_selected_month_v2', monthKey);
    } catch {}
  };

  const [domReady, setDomReady] = useState(false);
  useEffect(() => {
    setDomReady(true);
  }, []);

  const [streamFilter, setStreamFilter] = useState('all');
  const [auditPodFilter, setAuditPodFilter] = useState('all');
  const [selectedManager, setSelectedManager] = useState('all');
  const [selectedCaptain, setSelectedCaptain] = useState('all');
  const [selectedL2Assign, setSelectedL2Assign] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [scopeFilter, setScopeFilter] = useState({ manager: 'all', captain: 'all', stream: 'all' });

  const resetFilters = () => {
    setStreamFilter('all');
    setAuditPodFilter('all');
    setSelectedManager(currentUser?.role === ROLES.MANAGER ? currentUser.managerKey : 'all');
    setSelectedCaptain(currentUser?.role === ROLES.CAPTAIN ? (currentUser.captainKey || currentUser.teamName || currentUser.name) : 'all');
    setSelectedL2Assign('all');
    setSearchQuery('');
    setDateRange({ start: '', end: '' });
  };

  // Live RM Directory lookup for dynamic Captain / Team / Manager resolution across all modules
  const { resolveByDir } = useMemo(() => {
    const map = new Map();
    const normKey = (v) => String(v || '').toLowerCase().trim().replace(/[\s_\-]+/g, '_');
    for (const rm of rmDirectory || []) {
      if (!rm || rm.status === 'inactive') continue;
      if (rm.rm_name) {
        map.set(rm.rm_name.toLowerCase().trim(), rm);
        map.set(normKey(rm.rm_name), rm);
        const cKey = canonicalNameKey(rm.rm_name);
        if (cKey && !map.has(cKey)) map.set(cKey, rm);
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
    const sreya = map.get('sreya diwanji') || map.get('shreya diwanji');
    if (sreya) {
      for (const alias of ['shreya diwanji', 'sreya diwanji', 'shreya_diwanji', 'sreya_diwanji', 'shreyadiwanji', 'sreyadiwanji']) {
        if (!map.has(alias)) map.set(alias, sreya);
      }
    }
    const lookup = (name, agentId) => {
      const ag = String(agentId || '').toLowerCase().trim();
      const nm = String(name || '').toLowerCase().trim();
      const nmCanon = nm ? canonicalNameKey(nm) : '';
      return (
        (ag ? (map.get(ag) || map.get(normKey(ag))) : null) ||
        (nm ? (map.get(nm) || map.get(normKey(nm)) || (nmCanon ? map.get(nmCanon) : null)) : null)
      );
    };
    return { resolveByDir: lookup };
  }, [rmDirectory]);

  const resolvedTickets = useMemo(() => {
    if (!tickets || tickets.length === 0) return [];
    return tickets.map((t) => {
      const live = resolveByDir(t.relationshipManager);
      if (!live) return t;
      const isPhys = Boolean(live.isPhysical) || String(live.pool || '').toLowerCase().includes('physical');
      return {
        ...t,
        relationshipManager: live.rm_name || t.relationshipManager,
        manager: live.manager_name || t.manager,
        captain: isPhys ? '— (Physical)' : (live.captain_name || t.captain),
        teamDisplay: live.team_name || t.teamDisplay,
        isPhysical: isPhys ? true : t.isPhysical,
      };
    });
  }, [tickets, resolveByDir]);

  // Client defense-in-depth RBAC filter over already server-scoped tickets
  const userScopedTickets = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === ROLES.AUDITOR) return [];
    if (currentUser.role === ROLES.RM) {
      const rawName = (currentUser.rmName || currentUser.name || '').toLowerCase().trim();
      const dialer = (currentUser.dialerId || '').toLowerCase().trim();
      const rmSet = new Set([rawName, dialer].filter(Boolean));
      if (rawName === 'swastika kolla') rmSet.add('swasitka kolla');
      if (rawName === 'sreya diwanji' || rawName === 'shreya diwanji') {
        rmSet.add('sreya diwanji');
        rmSet.add('shreya diwanji');
      }
      return resolvedTickets.filter((t) => rmSet.has((t.relationshipManager || '').toLowerCase().trim()));
    }
    const effectiveMgr = currentUser.managerKey || (currentUser.role === ROLES.MANAGER ? currentUser.name : null);
    if (currentUser.role === ROLES.MANAGER && effectiveMgr && effectiveMgr !== 'all') {
      return resolvedTickets.filter((t) => t.manager === effectiveMgr);
    }
    if (currentUser.role === ROLES.CAPTAIN) {
      const effectiveCap = currentUser.captainKey || currentUser.name;
      return resolvedTickets.filter((t) => {
        const cMatch = effectiveCap && t.captain?.toLowerCase() === effectiveCap.toLowerCase();
        const nMatch = currentUser.name && t.captain?.toLowerCase() === currentUser.name.toLowerCase();
        const tMatch = currentUser.teamName && (
          t.teamDisplay?.toLowerCase() === currentUser.teamName.toLowerCase() ||
          t.captain?.toLowerCase().includes(currentUser.teamName.toLowerCase())
        );
        return cMatch || nMatch || tMatch;
      });
    }
    return resolvedTickets;
  }, [resolvedTickets, currentUser]);

  // Format short period label e.g. 'Nov 2 - Nov 30, 2026'
  const formatDateRangeLabel = (minDate, maxDate, fallbackLabel) => {
    if (!minDate || !maxDate) return fallbackLabel;
    const fmt = (iso) => {
      const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
      const dt = new Date(Date.UTC(y, m - 1, d));
      return {
        short: dt.toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
        year: y,
      };
    };
    const s = fmt(minDate);
    const e = fmt(maxDate);
    return `${s.short} - ${e.short}, ${e.year}`;
  };

  // Compute available months dynamically from userScopedTickets (or telephony/QA for QA Auditors)
  const availableMonths = useMemo(() => {
    const monthMap = new Map();
    const recordDateRange = (ym, fullDate) => {
      if (!ym || ym.length < 7) return;
      if (!monthMap.has(ym)) {
        const [y, m] = ym.split('-');
        const dateObj = new Date(Date.UTC(parseInt(y, 10), parseInt(m, 10) - 1, 1));
        const label = !isNaN(dateObj)
          ? dateObj.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
          : ym;
        monthMap.set(ym, {
          key: ym,
          label,
          badgeText: `${label} Live`,
          dateLabel: label,
          period: label,
          minDate: null,
          maxDate: null,
          count: 0,
          amount: 0,
          isTest: false,
        });
      }
      const entry = monthMap.get(ym);
      if (fullDate && fullDate.length >= 10) {
        const d10 = fullDate.slice(0, 10);
        if (!entry.minDate || d10 < entry.minDate) entry.minDate = d10;
        if (!entry.maxDate || d10 > entry.maxDate) entry.maxDate = d10;
      }
      return entry;
    };

    for (const t of userScopedTickets) {
      const fullD = t.l2ApprovedDate || t.createdDate || '';
      const ym = fullD.slice(0, 7);
      const entry = recordDateRange(ym, fullD);
      if (entry) {
        entry.count += 1;
        entry.amount += t.finalTotalAmount || 0;
      }
    }
    for (const a of qaAudits) {
      const fullD = a.audit_date || a.call_date || a.created_at || '';
      const entry = recordDateRange(fullD.slice(0, 7), fullD);
      if (entry && userScopedTickets.length === 0) entry.count += 1;
      else if (entry && entry.count === 0) entry.count += 1;
    }
    for (const r of telephony) {
      const fullD = r.d || '';
      const entry = recordDateRange(fullD.slice(0, 7), fullD);
      if (entry && userScopedTickets.length === 0) entry.count += 1;
      else if (entry && entry.count === 0) entry.count += 1;
    }
    for (const c of dialerCalls) {
      const fullD = c.call_date || c.upload_time || '';
      const entry = recordDateRange(fullD.slice(0, 7), fullD);
      if (entry && entry.count === 0) entry.count += 1;
    }
    for (const c of coachingLogs) {
      const fullD = c.date || c.raisedAt || '';
      const entry = recordDateRange(fullD.slice(0, 7), fullD);
      if (entry && entry.count === 0) entry.count += 1;
    }

    return Array.from(monthMap.values())
      .filter((m) => m.count > 0)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((m) => ({
        ...m,
        period: formatDateRangeLabel(m.minDate, m.maxDate, m.label),
      }));
  }, [userScopedTickets, qaAudits, telephony, dialerCalls, coachingLogs]);

  // Auto-select latest populated month when current month (e.g. '2026-12') has 0 records
  useEffect(() => {
    if (
      selectedMonth !== 'all' &&
      availableMonths.length > 0 &&
      !availableMonths.some((m) => m.key === selectedMonth)
    ) {
      const latest = availableMonths[availableMonths.length - 1].key;
      setSelectedMonth(latest);
      try {
        localStorage.setItem('century_selected_month_v2', latest);
      } catch {}
    }
  }, [availableMonths, selectedMonth]);

  const scopedTickets = useMemo(() => {
    if (selectedMonth === 'all') return userScopedTickets;
    return userScopedTickets.filter((t) => {
      const d = t.l2ApprovedDate || t.createdDate || '';
      return d.startsWith(selectedMonth);
    });
  }, [userScopedTickets, selectedMonth]);

  const activeDatasetMeta = useMemo(() => {
    if (selectedMonth === 'all') {
      const allAmt = scopedTickets.reduce((sum, t) => sum + (t.finalTotalAmount || 0), 0);
      let minD = null;
      let maxD = null;
      for (const t of scopedTickets) {
        const d = (t.l2ApprovedDate || t.createdDate || '').slice(0, 10);
        if (d.length === 10) {
          if (!minD || d < minD) minD = d;
          if (!maxD || d > maxD) maxD = d;
        }
      }
      return {
        key: 'all',
        label: 'Consolidated (All Months)',
        badgeText: 'All Months Combined',
        dateLabel: 'All Active Records',
        period: formatDateRangeLabel(minD, maxD, 'All Active Periods'),
        count: scopedTickets.length,
        amount: allAmt,
        isTest: false,
      };
    }
    const found = availableMonths.find((m) => m.key === selectedMonth);
    if (found) return found;
    return {
      key: selectedMonth,
      label: selectedMonth,
      badgeText: `${selectedMonth} Live`,
      dateLabel: selectedMonth,
      period: selectedMonth,
      count: scopedTickets.length,
      amount: scopedTickets.reduce((s, t) => s + (t.finalTotalAmount || 0), 0),
      isTest: false,
    };
  }, [selectedMonth, availableMonths, scopedTickets]);

  // Filtered Tickets
  const filteredTickets = useMemo(() => {
    return scopedTickets.filter((t) => {
      if (streamFilter === 'digital' && t.isPhysical) return false;
      if (streamFilter === 'physical' && !t.isPhysical) return false;
      if (auditPodFilter !== 'all' && t.invType !== auditPodFilter) return false;

      if (selectedManager !== 'all' && t.manager !== selectedManager) return false;
      if (selectedCaptain !== 'all') {
        if (t.isPhysical) {
          if (t.teamDisplay !== selectedCaptain && t.manager !== selectedCaptain) return false;
        } else {
          if (t.captain !== selectedCaptain) return false;
        }
      }

      if (selectedL2Assign !== 'all' && t.l2Assign !== selectedL2Assign) return false;
      if (dateRange.start && t.l2ApprovedDate < dateRange.start) return false;
      if (dateRange.end && t.l2ApprovedDate > dateRange.end) return false;

      if (searchQuery && searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          t.ticketNo?.toLowerCase().includes(q) ||
          t.architectName?.toLowerCase().includes(q) ||
          t.userCode?.toLowerCase().includes(q) ||
          t.relationshipManager?.toLowerCase().includes(q) ||
          t.team?.toLowerCase().includes(q) ||
          t.teamDisplay?.toLowerCase().includes(q) ||
          t.captain?.toLowerCase().includes(q) ||
          t.manager?.toLowerCase().includes(q) ||
          t.l2Assign?.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [scopedTickets, streamFilter, auditPodFilter, selectedManager, selectedCaptain, selectedL2Assign, dateRange, searchQuery]);

  // Aggregate L2 Metrics
  const metrics = useMemo(() => {
    // NOTE: integrityMult is a security DRM anti-tamper check (Rule 22) that returns 1 when watermark is intact.
    // It should NOT be applied to financial amounts - that would corrupt billing data.
    // Only apply to counts for display purposes (not financial metrics).
    const totalCount = filteredTickets.length;
    const totalAmount = Math.round(filteredTickets.reduce((sum, t) => sum + (t.finalTotalAmount || 0), 0) * 100) / 100;
    const avgAmount = totalCount > 0 ? totalAmount / totalCount : 0;

    let digitalCount = 0;
    let digitalAmount = 0;
    let physicalCount = 0;
    let physicalAmount = 0;
    let auditableCount = 0;
    let auditableAmount = 0;
    let nonAuditableCount = 0;
    let nonAuditableAmount = 0;

    for (const t of filteredTickets) {
      if (t.isPhysical) {
        physicalCount += 1;
        physicalAmount += t.finalTotalAmount || 0;
      } else {
        digitalCount += 1;
        digitalAmount += t.finalTotalAmount || 0;
      }

      if (t.invType === 'Non-Auditable') {
        nonAuditableCount += 1;
        nonAuditableAmount += t.finalTotalAmount || 0;
      } else {
        auditableCount += 1;
        auditableAmount += t.finalTotalAmount || 0;
      }
    }

    const uniqueRMs = new Set(filteredTickets.map((t) => t.relationshipManager).filter(Boolean)).size;
    const uniqueApprovers = new Set(filteredTickets.map((t) => t.l2Assign).filter(Boolean)).size;

    const dailyMap = {};
    for (const t of filteredTickets) {
      const d = t.l2ApprovedDate;
      if (!d) continue;
      if (!dailyMap[d]) dailyMap[d] = { count: 0, amount: 0 };
      dailyMap[d].count += 1;
      dailyMap[d].amount += t.finalTotalAmount || 0;
    }

    let peakDay = { date: '', count: 0, amount: 0 };
    for (const [date, data] of Object.entries(dailyMap)) {
      if (data.count > peakDay.count) {
        peakDay = { date, count: data.count, amount: data.amount };
      }
    }

    const validTATs = filteredTickets.filter((t) => t.tatL1ToL2Days !== null && t.tatL1ToL2Days >= 0);
    const avgTAT = validTATs.length > 0
      ? validTATs.reduce((acc, t) => acc + t.tatL1ToL2Days, 0) / validTATs.length
      : 0;

    return {
      totalCount,
      totalAmount,
      avgAmount,
      digitalCount,
      digitalAmount,
      physicalCount,
      physicalAmount,
      auditableCount,
      auditableAmount,
      nonAuditableCount,
      nonAuditableAmount,
      uniqueRMs,
      uniqueApprovers,
      peakDay,
      avgTAT: Math.round(avgTAT * 10) / 10,
      dailyMap,
    };
  }, [filteredTickets, domReady]);

  // 9. Cloud Mutations: L2, Telephony, QA, Dialer, Upload Log, Governance

  const importTickets = async (newRecords, mode = 'replace', meta = {}) => {
    verifyWatermarkIntegrity();
    const packed = await compressPayloadForUpload(newRecords);
    const res = await mutateCloud({
      action: 'import_tickets',
      mode,
      uploadMeta: meta && Object.keys(meta).length ? meta : undefined,
      ...(packed.compressed ? { gzRows: packed.gzBase64 } : { rows: packed.data }),
    });

    // Apply identical merge locally & update IndexedDB cache
    let updatedTickets = [];
    if (mode === 'replace') {
      const tagged = newRecords.map((r, i) => ({ ...r, _uid: r._uid || `upload-${Date.now()}-${i}-${r.ticketNo || i}` }));
      const uploadedMonths = new Set(
        tagged.map((t) => (t.l2ApprovedDate || t.createdDate || '').slice(0, 7)).filter((m) => m.length === 7)
      );
      const otherMonthsTickets = tickets.filter((t) => {
        const m = (t.l2ApprovedDate || t.createdDate || '').slice(0, 7);
        return !uploadedMonths.has(m);
      });
      updatedTickets = [...otherMonthsTickets, ...tagged];
      setTickets(updatedTickets);
      cacheSnapshotRef.current.tickets = updatedTickets;

      if (uploadedMonths.size === 1) {
        const targetMonth = [...uploadedMonths][0];
        selectMonth(targetMonth);
      } else {
        selectMonth('all');
      }
      resetFilters();
    } else {
      const currentTickets = cacheSnapshotRef.current.tickets?.length ? cacheSnapshotRef.current.tickets : tickets;
      const existingMap = new Map(currentTickets.map((t) => [t.ticketNo || t._uid, t]));
      for (let i = 0; i < newRecords.length; i++) {
        const nr = newRecords[i];
        const uid = nr._uid || `upload-${Date.now()}-${i}-${nr.ticketNo || i}`;
        existingMap.set(nr.ticketNo || uid, { ...nr, _uid: uid });
      }
      updatedTickets = Array.from(existingMap.values());
      setTickets(updatedTickets);
      cacheSnapshotRef.current.tickets = updatedTickets;
      const newMonth = (newRecords[0]?.l2ApprovedDate || newRecords[0]?.createdDate || '').slice(0, 7);
      if (newMonth && newMonth.length === 7) {
        selectMonth(newMonth);
      }
    }

    if (res.uploadEntry) {
      const nextHistory = [res.uploadEntry, ...(cacheSnapshotRef.current.qaOps?.uploadHistory || uploadHistory || [])];
      cacheSnapshotRef.current.qaOps = { ...cacheSnapshotRef.current.qaOps, uploadHistory: nextHistory };
      setUploadHistory(nextHistory);
    }
    persistCacheSnapshot();
    return res;
  };

  const importDailyAttendance = async (records, backfillEmpIds = [], mode = 'append', uploadMeta = {}) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({
      action: 'import_daily_attendance',
      records,
      backfillEmpIds,
      mode,
      uploadMeta
    });
    if (Array.isArray(res.dailyAttendance)) {
      setDailyAttendance(res.dailyAttendance);
      cacheSnapshotRef.current.qaOps = {
        ...cacheSnapshotRef.current.qaOps,
        dailyAttendance: res.dailyAttendance
      };
    }
    if (res.governancePatch?.rmDirectory) {
      setRmDirectory(res.governancePatch.rmDirectory);
      cacheSnapshotRef.current.governance = {
        ...cacheSnapshotRef.current.governance,
        rmDirectory: res.governancePatch.rmDirectory
      };
    }
    if (res.uploadEntry) {
      const nextHistory = [res.uploadEntry, ...(cacheSnapshotRef.current.qaOps?.uploadHistory || uploadHistory || [])];
      cacheSnapshotRef.current.qaOps = { ...cacheSnapshotRef.current.qaOps, uploadHistory: nextHistory };
      setUploadHistory(nextHistory);
    }
    persistCacheSnapshot();
    return res;
  };

  const addTelephonyRows = async (newRows, mode = 'append', meta = {}, rmMappings = null) => {
    verifyWatermarkIntegrity();
    const packed = await compressPayloadForUpload(newRows);
    const res = await mutateCloud({
      action: 'import_telephony',
      mode,
      uploadMeta: meta && Object.keys(meta).length ? meta : undefined,
      ...(Array.isArray(rmMappings) && rmMappings.length > 0 ? { rmMappings } : {}),
      ...(packed.compressed ? { gzRows: packed.gzBase64 } : { rows: packed.data }),
    });

    const prevTel = cacheSnapshotRef.current.telephony?.length ? cacheSnapshotRef.current.telephony : (telephony || []);
    let updatedTel;
    if (mode === 'replace') {
      const uploadDates = new Set(newRows.map((r) => r.d));
      updatedTel = [...newRows, ...prevTel.filter((r) => !uploadDates.has(r.d))];
    } else {
      const newKeys = new Set(newRows.map((r) => `${r.r}__${r.d}`));
      updatedTel = [...newRows, ...prevTel.filter((r) => !newKeys.has(`${r.r}__${r.d}`))];
    }
    cacheSnapshotRef.current.telephony = updatedTel;
    setTelephony(updatedTel);

    if (res.governancePatch) {
      if (Array.isArray(res.governancePatch.rmDirectory)) {
        setRmDirectory(res.governancePatch.rmDirectory);
      }
      if (res.governancePatch.hierarchy) {
        setHierarchy(res.governancePatch.hierarchy);
      }
      cacheSnapshotRef.current.governance = {
        ...cacheSnapshotRef.current.governance,
        ...res.governancePatch,
      };
    }

    if (res.uploadEntry) {
      const nextHistory = [res.uploadEntry, ...(cacheSnapshotRef.current.qaOps?.uploadHistory || uploadHistory || [])];
      cacheSnapshotRef.current.qaOps = { ...cacheSnapshotRef.current.qaOps, uploadHistory: nextHistory };
      setUploadHistory(nextHistory);
    }

    const uploadedTelMonths = new Set(newRows.map((r) => (r.d || '').slice(0, 7)).filter((m) => m.length === 7));
    if (uploadedTelMonths.size === 1) {
      selectMonth([...uploadedTelMonths][0]);
    }
    persistCacheSnapshot();
    return res;
  };

  const addQaAudit = async (newAudit, meta = {}) => {
    verifyWatermarkIntegrity();
    const effDialerId = meta.dialerId || meta.dialerUpdate?.id;
    const effDialerPhone = meta.dialerPhone;
    const effDialerStatus = meta.dialerStatus || meta.dialerUpdate?.status;
    const normalizedAudit = normalizeQaAuditForSync(newAudit, rmDirectory);

    const res = await mutateCloud({
      action: 'add_qa_audit',
      audit: normalizedAudit,
      ...(meta.isUpdate ? { isUpdate: true } : {}),
      ...(effDialerId ? { dialerId: effDialerId, dialerStatus: effDialerStatus } : {}),
      ...(effDialerPhone ? { dialerPhone: effDialerPhone, dialerStatus: effDialerStatus } : {}),
      ...(meta.fatalEmailRecord ? { fatalEmailRecord: meta.fatalEmailRecord } : {}),
      ...(meta.emailChainUpdate ? { emailChainUpdate: meta.emailChainUpdate } : {}),
    });

    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const existingAudits = curQaOps.qaAudits || qaAudits || [];
    const targetId = res?.deduplicatedAuditId ?? (meta.isUpdate ? normalizedAudit.id : null);
    const nextAudits = targetId !== null && existingAudits.some((a) => String(a.id) === String(targetId))
      ? existingAudits.map((a) => (String(a.id) === String(targetId) ? { ...a, ...normalizedAudit, id: a.id } : a))
      : [normalizedAudit, ...existingAudits];

    let nextDialer = curQaOps.dialerCalls || dialerCalls || [];
    if (effDialerId || effDialerPhone) {
      nextDialer = nextDialer.map((c) => {
        const matchById = effDialerId && String(c.id) === String(effDialerId);
        const matchByPhone = !effDialerId && effDialerPhone && String(c.phone_no || '').trim() === String(effDialerPhone).trim();
        return (matchById || matchByPhone) ? { ...c, status: effDialerStatus || 'Disposed - Audited' } : c;
      });
      setDialerCalls(nextDialer);
    }
    let nextMailHistory = curQaOps.mailChainHistory || mailChainHistory || [];
    if (meta.fatalEmailRecord) {
      nextMailHistory = [{ id: Date.now(), timestamp: new Date().toISOString(), ...meta.fatalEmailRecord }, ...nextMailHistory];
      setMailChainHistory(nextMailHistory);
    }
    let nextChains = curQaOps.teamEmailChains || teamEmailChains || {};
    if (meta.emailChainUpdate?.teamName) {
      nextChains = {
        ...nextChains,
        [meta.emailChainUpdate.teamName]: {
          to: meta.emailChainUpdate.to || [],
          cc: meta.emailChainUpdate.cc || [],
        },
      };
      setTeamEmailChains(nextChains);
    }

    setQaAudits(nextAudits);
    cacheSnapshotRef.current.qaOps = {
      ...curQaOps,
      qaAudits: nextAudits,
      dialerCalls: nextDialer,
      mailChainHistory: nextMailHistory,
      teamEmailChains: nextChains,
    };
    persistCacheSnapshot();
    return res;
  };

  const addQaAuditsBulk = async (newAudits, mode = 'append', meta = {}) => {
    verifyWatermarkIntegrity();
    const normalizedNewAudits = (Array.isArray(newAudits) ? newAudits : []).map((a) =>
      normalizeQaAuditForSync(a, rmDirectory)
    );
    const packed = await compressPayloadForUpload(normalizedNewAudits);
    const res = await mutateCloud({
      action: 'import_qa',
      mode,
      uploadMeta: meta && Object.keys(meta).length ? meta : undefined,
      ...(packed.compressed ? { gzRows: packed.gzBase64 } : { rows: packed.data }),
    });
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const baseAudits = mode === 'replace' ? [] : (curQaOps.qaAudits || qaAudits || []);
    const seenAuditKeys = new Set();
    for (const item of baseAudits) {
      const p = String(item?.mobile_number || '').replace(/\D/g, '').slice(-10);
      const d = String(item?.audit_date || '').trim().slice(0, 10);
      if (p && d) seenAuditKeys.add(`${p}|${d}`);
    }
    const acceptedNew = [];
    for (const item of normalizedNewAudits) {
      const p = String(item?.mobile_number || '').replace(/\D/g, '').slice(-10);
      const d = String(item?.audit_date || '').trim().slice(0, 10);
      const k = p && d ? `${p}|${d}` : '';
      if (k) {
        if (seenAuditKeys.has(k)) continue;
        seenAuditKeys.add(k);
      }
      acceptedNew.push(item);
    }
    const updatedAudits = [...acceptedNew, ...baseAudits];
    const nextHistory = res.uploadEntry
      ? [res.uploadEntry, ...(curQaOps.uploadHistory || uploadHistory || [])]
      : (curQaOps.uploadHistory || uploadHistory || []);
    setQaAudits(updatedAudits);
    if (res.uploadEntry) setUploadHistory(nextHistory);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, qaAudits: updatedAudits, uploadHistory: nextHistory };

    const uploadedQaMonths = new Set(
      normalizedNewAudits.map((a) => (a.audit_date || a.call_date || a.created_at || '').slice(0, 7)).filter((m) => m.length === 7)
    );
    if (uploadedQaMonths.size === 1) {
      selectMonth([...uploadedQaMonths][0]);
    }
    persistCacheSnapshot();
    return res;
  };

  const deleteQaAudit = async (auditId) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'delete_qa_audit', auditId });
    const targetId = String(auditId);
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const prevAudits = curQaOps.qaAudits || qaAudits || [];
    const deletedAudit = prevAudits.find((a) => String(a.id) === targetId);
    const nextAudits = prevAudits.filter((a) => String(a.id) !== targetId);

    const normPhone = (v) => {
      const d = String(v || '').replace(/\D/g, '');
      return d.length >= 10 ? d.slice(-10) : d;
    };
    const delDialerId = deletedAudit?.dialer_call_id ? String(deletedAudit.dialer_call_id) : '';
    const delPhone = normPhone(deletedAudit?.mobile_number);
    const stillAudited = nextAudits.some((a) => {
      if (delDialerId && a.dialer_call_id && String(a.dialer_call_id) === delDialerId) return true;
      if (delPhone && normPhone(a.mobile_number) === delPhone) return true;
      return false;
    });

    let nextDialer = curQaOps.dialerCalls || dialerCalls || [];
    if (deletedAudit && !stillAudited && (delDialerId || delPhone)) {
      nextDialer = nextDialer.map((c) => {
        const matchId = delDialerId && String(c.id) === delDialerId;
        const matchPh = !delDialerId && delPhone && normPhone(c.phone_no) === delPhone;
        const isAuditedDisp = String(c.status || '').toLowerCase().startsWith('disposed - audited');
        return (matchId || matchPh) && isAuditedDisp ? { ...c, status: 'ANSWERED' } : c;
      });
      setDialerCalls(nextDialer);
    }

    setQaAudits(nextAudits);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, qaAudits: nextAudits, dialerCalls: nextDialer };
    persistCacheSnapshot();
    return res;
  };

  const updateQaAuditsAuditor = async (auditIds, auditorName) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'update_qa_audits_auditor', auditIds, auditorName });
    const idSet = new Set((auditIds || []).map((x) => String(x)));
    const nextAudits = (cacheSnapshotRef.current.qaOps?.qaAudits || qaAudits || []).map((a) =>
      idSet.has(String(a.id)) ? { ...a, auditor_name: auditorName } : a
    );
    setQaAudits(nextAudits);
    if (cacheSnapshotRef.current.qaOps) {
      cacheSnapshotRef.current.qaOps.qaAudits = nextAudits;
    }
    persistCacheSnapshot();
    return res;
  };

  const purgeAllQaAudits = async () => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'purge_qa_audits' });
    setQaAudits([]);
    cacheSnapshotRef.current.qaOps = { ...cacheSnapshotRef.current.qaOps, qaAudits: [] };
    persistCacheSnapshot();
    return res;
  };

  const purgeAllTelephony = async () => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'purge_telephony' });
    setTelephony([]);
    cacheSnapshotRef.current.telephony = [];
    persistCacheSnapshot();
    return res;
  };

  const restoreDefaultQaAudits = async () => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'restore_qa_audits' });
    const restored = Array.isArray(res.qaAudits) ? res.qaAudits : [];
    setQaAudits(restored);
    cacheSnapshotRef.current.qaOps = { ...cacheSnapshotRef.current.qaOps, qaAudits: restored };
    persistCacheSnapshot();
    return res;
  };

  const addDialerCalls = async (newCalls, mode = 'append', meta = {}) => {
    verifyWatermarkIntegrity();
    const packed = await compressPayloadForUpload(newCalls);
    const res = await mutateCloud({
      action: 'import_dialer',
      mode,
      uploadMeta: meta && Object.keys(meta).length ? meta : undefined,
      ...(packed.compressed ? { gzRows: packed.gzBase64 } : { rows: packed.data }),
    });
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const updatedCalls = mode === 'replace' ? newCalls : [...newCalls, ...(curQaOps.dialerCalls || dialerCalls || [])];
    const nextHistory = res.uploadEntry
      ? [res.uploadEntry, ...(curQaOps.uploadHistory || uploadHistory || [])]
      : (curQaOps.uploadHistory || uploadHistory || []);
    setDialerCalls(updatedCalls);
    if (res.uploadEntry) setUploadHistory(nextHistory);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, dialerCalls: updatedCalls, uploadHistory: nextHistory };

    const uploadedDialerMonths = new Set(
      newCalls.map((c) => (c.call_date || c.upload_time || '').slice(0, 7)).filter((m) => m.length === 7)
    );
    if (uploadedDialerMonths.size === 1) {
      selectMonth([...uploadedDialerMonths][0]);
    }
    persistCacheSnapshot();
    return res;
  };

  const updateDialerCall = async (phoneOrId, updates, groupedIds = null) => {
    verifyWatermarkIntegrity();
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const list = curQaOps.dialerCalls || dialerCalls || [];
    const idSet = Array.isArray(groupedIds) && groupedIds.length > 0 ? new Set(groupedIds.map((x) => String(x))) : null;
    const matched = list.find((c) => c.id === phoneOrId || c.phone_no === phoneOrId);
    const res = await mutateCloud({
      action: 'update_dialer_call',
      id: matched?.id,
      ids: idSet ? Array.from(idSet) : undefined,
      phone: matched?.phone_no || phoneOrId,
      updates,
    });
    const updated = list.map((c) => {
      const hit = idSet ? (c.id && idSet.has(String(c.id))) : (c.id === phoneOrId || c.phone_no === phoneOrId);
      return hit ? { ...c, ...updates } : c;
    });
    setDialerCalls(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, dialerCalls: updated };
    persistCacheSnapshot();
    return res;
  };

  const discardAllPendingDialerCalls = async (month = null) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'discard_dialer_calls', month: month || selectedMonth });
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const targetMonth = month && month !== 'all' ? month : (selectedMonth && selectedMonth !== 'all' ? selectedMonth : null);
    const updated = (curQaOps.dialerCalls || dialerCalls || []).map((c) => {
      const st = (c.status || '').toLowerCase();
      if (st.includes('audited') || st.includes('discarded')) return c;
      if (targetMonth && !(c.call_date || c.upload_time || '').startsWith(targetMonth)) return c;
      return { ...c, status: 'Disposed - Discarded' };
    });
    setDialerCalls(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, dialerCalls: updated };
    persistCacheSnapshot();
    return res;
  };

  const restoreDiscardedDialerCalls = async (month = null) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'restore_discarded_dialer_calls', month: month || selectedMonth });
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const targetMonth = month && month !== 'all' ? month : (selectedMonth && selectedMonth !== 'all' ? selectedMonth : null);
    const updated = (curQaOps.dialerCalls || dialerCalls || []).map((c) => {
      const st = (c.status || '').toLowerCase();
      if (!st.includes('discarded')) return c;
      if (targetMonth && !(c.call_date || c.upload_time || '').startsWith(targetMonth)) return c;
      return { ...c, status: 'Completed' };
    });
    setDialerCalls(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, dialerCalls: updated };
    persistCacheSnapshot();
    return res;
  };

  const purgeDisposedDialerCalls = async (month = null) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'purge_disposed_dialer_calls', month: month || selectedMonth });
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const targetMonth = month && month !== 'all' ? month : (selectedMonth && selectedMonth !== 'all' ? selectedMonth : null);
    const updated = (curQaOps.dialerCalls || dialerCalls || []).filter((c) => {
      const isDisp = /^disposed\b/i.test(String(c.status || '').trim());
      if (!isDisp) return true;
      if (targetMonth && !(c.call_date || c.upload_time || '').startsWith(targetMonth)) return true;
      return false;
    });
    setDialerCalls(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, dialerCalls: updated };
    persistCacheSnapshot();
    return res;
  };

  const updateTeamEmailChain = (teamName, chain) => {
    verifyWatermarkIntegrity();
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const prev = curQaOps.teamEmailChains || teamEmailChains || {};
    const toList = Array.isArray(chain?.to) ? chain.to : (chain?.to || '').split(',').map((s) => s.trim()).filter(Boolean);
    const ccList = Array.isArray(chain?.cc) ? chain.cc : (chain?.cc || '').split(',').map((s) => s.trim()).filter(Boolean);
    const updated = {
      ...prev,
      [teamName]: {
        to: toList.length > 0 ? toList : (prev[teamName]?.to || []),
        cc: ccList,
      },
    };
    setTeamEmailChains(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, teamEmailChains: updated };
    persistCacheSnapshot();
    return mutateCloud({ action: 'update_team_email_chain', teamName, chain }).catch((err) => {
      setCloudError(err.message);
    });
  };

  const logFatalEmail = (record) => {
    verifyWatermarkIntegrity();
    const entry = { id: Date.now(), timestamp: new Date().toISOString(), ...record };
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const updated = [entry, ...(curQaOps.mailChainHistory || mailChainHistory || [])];
    setMailChainHistory(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, mailChainHistory: updated };
    persistCacheSnapshot();
    mutateCloud({ action: 'log_fatal_email', record }).catch((err) => {
      setCloudError(err.message);
    });
    return entry;
  };

  const logCoachingAction = (coachingRecord) => {
    verifyWatermarkIntegrity();
    const entry = { id: Date.now(), loggedAt: new Date().toISOString(), ...coachingRecord };
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const updated = [entry, ...(curQaOps.coachingLogs || coachingLogs || [])];
    setCoachingLogs(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, coachingLogs: updated };
    persistCacheSnapshot();
    mutateCloud({ action: 'log_coaching_action', record: coachingRecord }).catch((err) => {
      setCloudError(err.message);
    });
    return entry;
  };

  const dispatchCoachingEmail = async (type, ticket, toList, ccList) => {
    const isLocalTest = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const mapTestRecipient = (em) => {
      const s = String(em || '').trim().toLowerCase();
      if (!s) return '';
      if (!isLocalTest) return s;
      if (s.includes('nabonita') || s.includes('arpan') || s.includes('arindam') || s.includes('sayan') || s.includes('arnab') || s === (ticket?.auditorEmail || '').toLowerCase()) {
        return 'kushal.centuryply@gmail.com';
      }
      return 'kar.k87@gmail.com';
    };
    const cleanTo = Array.from(new Set((toList || []).map(mapTestRecipient).filter(Boolean)));
    const cleanCc = Array.from(new Set((ccList || []).map(mapTestRecipient).filter((e) => e && !cleanTo.includes(e))));
    if (cleanTo.length === 0) return { delivered: false };
    try {
      const res = await secureFetch('/api/send-coaching-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          to: cleanTo,
          cc: cleanCc,
          replyTo: currentUser?.email || undefined,
          ticketId: ticket.ticketId,
          rmName: ticket.rmName,
          teamName: ticket.teamName,
          captainName: ticket.captainName,
          managerName: ticket.managerName,
          raisedBy: ticket.raisedBy,
          targetAuditor: ticket.targetAuditor,
          focus: ticket.focus,
          notes: ticket.notes,
          date: ticket.date,
          scheduledAt: ticket.scheduledAt,
          gmeetLink: ticket.gmeetLink,
          acceptedBy: ticket.acceptedBy,
          rmSignedBy: ticket.rmSignedBy,
          rmSignedAt: ticket.rmSignedAt,
          captainSignedBy: ticket.captainSignedBy,
          captainSignedAt: ticket.captainSignedAt,
          requiresCaptainSignOff: ticket.requiresCaptainSignOff
        })
      });
      const result = await res.json().catch(() => ({}));
      if (res.ok && result.delivered) {
        return { delivered: true, to: cleanTo, cc: cleanCc };
      }
      if (typeof window !== 'undefined' && result.subject) {
        const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(cleanTo.join(','))}&cc=${encodeURIComponent(cleanCc.join(','))}&su=${encodeURIComponent(result.subject)}&body=${encodeURIComponent(`Ticket: ${ticket.ticketId}\nRM: ${ticket.rmName} (${ticket.teamName})\nFocus: ${ticket.focus || ''}${ticket.gmeetLink ? `\nGoogle Meet: ${ticket.gmeetLink}` : ''}`)}`;
        window.open(gmailUrl, '_blank');
      }
      return { delivered: false, fallbackOpened: true, to: cleanTo, cc: cleanCc };
    } catch {
      return { delivered: false };
    }
  };

  const createCoachingTicket = async (coachingRecord) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'coaching_create', record: coachingRecord });
    if (res.ticket) {
      const curQaOps = cacheSnapshotRef.current.qaOps || {};
      const updated = [res.ticket, ...(curQaOps.coachingLogs || coachingLogs || [])];
      setCoachingLogs(updated);
      cacheSnapshotRef.current.qaOps = { ...curQaOps, coachingLogs: updated };
      persistCacheSnapshot();

      const emailResult = await dispatchCoachingEmail(
        'raised',
        res.ticket,
        ['nabonita.roy@centuryply.com'],
        ['arpan.ghosh@centuryply.com', 'arindam.centuryply@gmail.com', res.ticket.managerEmail, res.ticket.auditorEmail]
      );
      return { ticket: res.ticket, emailResult };
    }
    return { ticket: null };
  };

  const acceptCoachingTicket = async (ticketId, { gmeetLink, scheduledAt }) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'coaching_accept', ticketId, gmeetLink, scheduledAt });
    if (res.ticket) {
      const curQaOps = cacheSnapshotRef.current.qaOps || {};
      const updated = (curQaOps.coachingLogs || coachingLogs || []).map((t) =>
        (t.id === res.ticket.id || t.ticketId === res.ticket.ticketId) ? res.ticket : t
      );
      setCoachingLogs(updated);
      cacheSnapshotRef.current.qaOps = { ...curQaOps, coachingLogs: updated };
      persistCacheSnapshot();

      const toList = [res.ticket.rmEmail, res.ticket.captainEmail].filter(Boolean);
      const emailResult = await dispatchCoachingEmail(
        'scheduled',
        res.ticket,
        toList.length > 0 ? toList : [res.ticket.managerEmail],
        ['nabonita.roy@centuryply.com', 'arpan.ghosh@centuryply.com', 'arindam.centuryply@gmail.com', res.ticket.managerEmail, res.ticket.auditorEmail]
      );
      return { ticket: res.ticket, emailResult };
    }
    return { ticket: null };
  };

  const signOffCoachingTicket = async (ticketId, signOffRole) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'coaching_signoff', ticketId, signOffRole });
    if (res.ticket) {
      const curQaOps = cacheSnapshotRef.current.qaOps || {};
      const updated = (curQaOps.coachingLogs || coachingLogs || []).map((t) =>
        (t.id === res.ticket.id || t.ticketId === res.ticket.ticketId) ? res.ticket : t
      );
      setCoachingLogs(updated);
      cacheSnapshotRef.current.qaOps = { ...curQaOps, coachingLogs: updated };
      persistCacheSnapshot();

      let emailResult = null;
      if (res.justCompletedAck) {
        emailResult = await dispatchCoachingEmail(
          'acknowledged',
          res.ticket,
          ['nabonita.roy@centuryply.com'],
          ['arpan.ghosh@centuryply.com', 'arindam.centuryply@gmail.com', res.ticket.managerEmail, res.ticket.auditorEmail]
        );
      }
      return { ticket: res.ticket, justCompletedAck: res.justCompletedAck, emailResult };
    }
    return { ticket: null };
  };

  const closeCoachingTicket = async (ticketId) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'coaching_close', ticketId });
    if (res.ticket) {
      const curQaOps = cacheSnapshotRef.current.qaOps || {};
      const updated = (curQaOps.coachingLogs || coachingLogs || []).map((t) =>
        (t.id === res.ticket.id || t.ticketId === res.ticket.ticketId) ? res.ticket : t
      );
      setCoachingLogs(updated);
      cacheSnapshotRef.current.qaOps = { ...curQaOps, coachingLogs: updated };
      persistCacheSnapshot();
      return { ticket: res.ticket };
    }
    return { ticket: null };
  };

  const saveTrainingBatch = async (batch) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'training_batch_save', batch });
    if (Array.isArray(res.trainingBatches)) {
      setTrainingBatches(res.trainingBatches);
      cacheSnapshotRef.current.qaOps = {
        ...(cacheSnapshotRef.current.qaOps || {}),
        trainingBatches: res.trainingBatches,
      };
    }
    if (Array.isArray(res.rmDirectory)) setRmDirectory(res.rmDirectory);
    if (res.hierarchy) setHierarchy(res.hierarchy);
    if (Array.isArray(res.users)) setUsers(res.users);
    if (Array.isArray(res.rmDirectory) || res.hierarchy || Array.isArray(res.users)) {
      cacheSnapshotRef.current.governance = {
        ...(cacheSnapshotRef.current.governance || {}),
        ...(Array.isArray(res.rmDirectory) ? { rmDirectory: res.rmDirectory } : {}),
        ...(res.hierarchy ? { hierarchy: res.hierarchy } : {}),
        ...(Array.isArray(res.users) ? { users: res.users } : {}),
      };
    }
    if (Array.isArray(res.trainingBatches) || Array.isArray(res.rmDirectory) || res.hierarchy || Array.isArray(res.users)) {
      persistCacheSnapshot();
    }
    return res.batch;
  };

  const deleteTrainingBatch = async (batchId) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'training_batch_delete', batchId });
    if (Array.isArray(res.trainingBatches)) {
      setTrainingBatches(res.trainingBatches);
      cacheSnapshotRef.current.qaOps = {
        ...(cacheSnapshotRef.current.qaOps || {}),
        trainingBatches: res.trainingBatches,
      };
      persistCacheSnapshot();
    }
    return true;
  };

  const inductNewRm = async (rmPayload) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'hr_induct_rm', rm: rmPayload });
    if (Array.isArray(res.rmDirectory)) setRmDirectory(res.rmDirectory);
    if (res.hierarchy) setHierarchy(res.hierarchy);
    if (Array.isArray(res.users)) setUsers(res.users);
    if (Array.isArray(res.trainingBatches)) {
      setTrainingBatches(res.trainingBatches);
      cacheSnapshotRef.current.qaOps = {
        ...(cacheSnapshotRef.current.qaOps || {}),
        trainingBatches: res.trainingBatches,
      };
    }
    cacheSnapshotRef.current.governance = {
      ...(cacheSnapshotRef.current.governance || {}),
      ...(Array.isArray(res.rmDirectory) ? { rmDirectory: res.rmDirectory } : {}),
      ...(res.hierarchy ? { hierarchy: res.hierarchy } : {}),
      ...(Array.isArray(res.users) ? { users: res.users } : {}),
    };
    persistCacheSnapshot();
    return res;
  };

  const updateEmployeeLifecycle = async (payload) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'hr_update_employee', ...payload });
    if (Array.isArray(res.rmDirectory)) setRmDirectory(res.rmDirectory);
    if (res.hierarchy) setHierarchy(res.hierarchy);
    if (Array.isArray(res.users)) setUsers(res.users);
    if (Array.isArray(res.trainingBatches)) {
      setTrainingBatches(res.trainingBatches);
      cacheSnapshotRef.current.qaOps = {
        ...(cacheSnapshotRef.current.qaOps || {}),
        trainingBatches: res.trainingBatches,
      };
    }
    cacheSnapshotRef.current.governance = {
      ...(cacheSnapshotRef.current.governance || {}),
      ...(Array.isArray(res.rmDirectory) ? { rmDirectory: res.rmDirectory } : {}),
      ...(res.hierarchy ? { hierarchy: res.hierarchy } : {}),
      ...(Array.isArray(res.users) ? { users: res.users } : {}),
    };
    persistCacheSnapshot();
    return res;
  };

  const recordUploadEvent = async (recordData) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'add_upload_record', record: recordData });
    if (res.entry) {
      const curQaOps = cacheSnapshotRef.current.qaOps || {};
      const updated = [res.entry, ...(curQaOps.uploadHistory || uploadHistory || [])];
      setUploadHistory(updated);
      cacheSnapshotRef.current.qaOps = { ...curQaOps, uploadHistory: updated };
      persistCacheSnapshot();
    }
    return res.entry;
  };

  const updateUploadRecord = async (id, updatedFields) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'update_upload_record', id, updatedFields });
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const updated = (curQaOps.uploadHistory || uploadHistory || []).map((r) => (r.id === id ? { ...r, ...updatedFields } : r));
    setUploadHistory(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, uploadHistory: updated };
    persistCacheSnapshot();
    return res;
  };

  const deleteUploadRecord = async (id) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'delete_upload_record', id });
    const curQaOps = cacheSnapshotRef.current.qaOps || {};
    const updated = (curQaOps.uploadHistory || uploadHistory || []).filter((r) => r.id !== id);
    setUploadHistory(updated);
    cacheSnapshotRef.current.qaOps = { ...curQaOps, uploadHistory: updated };
    persistCacheSnapshot();
    return res;
  };

  const addUploadRecord = (recordData) => recordUploadEvent(recordData);

  const latestUploaders = useMemo(() => {
    const map = {
      l2: 'Kushal Kar',
      telephony: 'Nasima Banu',
      qa: 'Arindam Mitra',
      dialer: 'Kushal Kar',
    };
    if (Array.isArray(uploadHistory)) {
      for (const rec of uploadHistory) {
        if (rec.domain && rec.uploaderName && !map[`found_${rec.domain}`]) {
          map[rec.domain] = rec.uploaderName;
          map[`found_${rec.domain}`] = true;
        }
      }
    }
    return map;
  }, [uploadHistory]);

  // F. Universal Upload Modal Global State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadModalTab, setUploadModalTab] = useState('l2');

  const openUploadModal = (tab = 'l2') => {
    verifyWatermarkIntegrity();
    setUploadModalTab(tab);
    setIsUploadModalOpen(true);
  };

  const closeUploadModal = () => {
    setIsUploadModalOpen(false);
  };

  // Safe 4-hour idle hard reload (only when logged in, visible, no audio playing, no modal/input focused, and Scorecard closed)
  useEffect(() => {
    if (!currentUser || typeof window === 'undefined') return undefined;
    let lastActivityAt = Date.now();
    const markActive = () => {
      lastActivityAt = Date.now();
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const IDLE_HARD_RESET_MS = 4 * 60 * 60 * 1000; // 4 hours
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivityAt < IDLE_HARD_RESET_MS) return;
      if (document.visibilityState !== 'visible') return;
      if (isUploadModalOpen) return;
      if (document.querySelector('[data-qa-scorecard="open"]')) return;
      const activeTag = document.activeElement?.tagName || '';
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      const audioPlaying = Array.from(document.querySelectorAll('audio')).some((a) => !a.paused && !a.ended);
      if (audioPlaying) return;

      window.location.reload();
    }, 10000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(timer);
    };
  }, [currentUser, isUploadModalOpen]);

  const normalizeTeamName = (name) => {
    if (!name) return name;
    const clean = name.trim();
    if (/^unity[-_\s]*2$/i.test(clean) || /^unity[-_\s]*ii$/i.test(clean)) return 'Unity-II';
    if (/^unity[-_\s]*1$/i.test(clean) || /^unity[-_\s]*i$/i.test(clean)) return 'Unity-I';
    return clean;
  };

  const resolvedTelephony = useMemo(() => {
    if (!telephony || telephony.length === 0) return [];
    return telephony.map((r) => {
      const live = resolveByDir(r.r, r.agentId);
      if (!live) return r;
      return {
        ...r,
        r: live.rm_name || r.r,
        c: live.captain_name || r.c,
        m: live.manager_name || r.m,
        a: live.team_name || r.a,
      };
    });
  }, [telephony, resolveByDir]);

  // Role-scoped (all months) telephony & QA audits for MoM comparisons
  const userScopedTelephony = useMemo(() => {
    if (!resolvedTelephony) return [];
    let base = resolvedTelephony;
    if (currentUser && currentUser.role !== ROLES.ADMIN && currentUser.managerKey !== 'all') {
      if (currentUser.role === ROLES.RM) {
        const rawName = (currentUser.rmName || currentUser.name || '').toLowerCase().trim();
        const dialer = (currentUser.dialerId || '').toLowerCase().trim();
        const rmSet = new Set([rawName, dialer].filter(Boolean));
        if (rawName === 'swastika kolla') rmSet.add('swasitka kolla');
      if (rawName === 'sreya diwanji' || rawName === 'shreya diwanji') {
        rmSet.add('sreya diwanji');
        rmSet.add('shreya diwanji');
      }
        return base.filter((r) => rmSet.has((r.r || '').toLowerCase().trim()));
      }
      const effectiveMgr = currentUser.managerKey || (currentUser.role === ROLES.MANAGER ? currentUser.name : null);
      if (currentUser.role === ROLES.MANAGER && effectiveMgr && effectiveMgr !== 'all') {
        base = base.filter((r) => r.m === effectiveMgr);
      } else if (currentUser.role === ROLES.CAPTAIN) {
        const effectiveCap = currentUser.captainKey || (currentUser.teamName || currentUser.name);
        base = base.filter((r) => {
          const cMatch = effectiveCap && r.c?.toLowerCase() === effectiveCap.toLowerCase();
          const nMatch = currentUser.name && r.c?.toLowerCase() === currentUser.name.toLowerCase();
          const tMatch = currentUser.teamName && (
            r.a?.toLowerCase() === currentUser.teamName.toLowerCase() ||
            r.c?.toLowerCase().includes(currentUser.teamName.toLowerCase())
          );
          return cMatch || nMatch || tMatch;
        });
      }
    }
    return base;
  }, [resolvedTelephony, currentUser]);

  const scopedTelephony = useMemo(() => {
    if (selectedMonth && selectedMonth !== 'all') {
      return userScopedTelephony.filter((r) => (r.d || '').startsWith(selectedMonth));
    }
    return userScopedTelephony;
  }, [userScopedTelephony, selectedMonth]);

  const resolvedQaAudits = useMemo(() => {
    if (!qaAudits || qaAudits.length === 0) return [];
    return qaAudits.map((a) => {
      const live = resolveByDir(a.rm_name, a.agent_id);
      if (!live) {
        const resolvedTeam = a.team_name || a.franchise || '';
        return resolvedTeam && a.franchise !== resolvedTeam
          ? { ...a, team_name: resolvedTeam, franchise: resolvedTeam }
          : a;
      }
      const resolvedTeam = live.team_name || a.team_name || a.franchise || '';
      return {
        ...a,
        rm_name: live.rm_name || a.rm_name,
        captain_name: live.captain_name || a.captain_name,
        manager_name: live.manager_name || a.manager_name,
        team_name: resolvedTeam,
        franchise: resolvedTeam,
      };
    });
  }, [qaAudits, resolveByDir]);

  const userScopedQaAudits = useMemo(() => {
    if (!resolvedQaAudits) return [];
    let base = resolvedQaAudits;
    if (currentUser) {
      if (currentUser.role === ROLES.AUDITOR && currentUser.qaScope === 'self') {
        const uName = (currentUser.name || '').toLowerCase().trim();
        const uFirst = uName.split(/\s+/)[0] || '';
        const uEmail = (currentUser.email || '').toLowerCase().trim();
        base = base.filter((a) => {
          const aud = (a.auditor_name || '').toLowerCase().trim();
          return aud === uName || aud === uEmail || (uFirst.length >= 4 && aud.includes(uFirst));
        });
      } else if (currentUser.role === ROLES.RM) {
        const rawName = (currentUser.rmName || currentUser.name || '').toLowerCase().trim();
        const dialer = (currentUser.dialerId || '').toLowerCase().trim();
        const rmSet = new Set([rawName, dialer].filter(Boolean));
        if (rawName === 'swastika kolla') rmSet.add('swasitka kolla');
      if (rawName === 'sreya diwanji' || rawName === 'shreya diwanji') {
        rmSet.add('sreya diwanji');
        rmSet.add('shreya diwanji');
      }
        base = base.filter((a) => rmSet.has((a.rm_name || '').toLowerCase().trim()));
      } else if (currentUser.role !== ROLES.ADMIN && currentUser.managerKey !== 'all') {
        const effectiveMgr = currentUser.managerKey || (currentUser.role === ROLES.MANAGER ? currentUser.name : null);
        if (currentUser.role === ROLES.MANAGER && effectiveMgr && effectiveMgr !== 'all') {
          base = base.filter((a) => a.manager_name === effectiveMgr);
        } else if (currentUser.role === ROLES.CAPTAIN) {
          const effectiveCap = currentUser.captainKey || (currentUser.teamName || currentUser.name);
          base = base.filter((a) => {
            const cMatch = effectiveCap && a.captain_name?.toLowerCase() === effectiveCap.toLowerCase();
            const nMatch = currentUser.name && a.captain_name?.toLowerCase() === currentUser.name.toLowerCase();
            const tMatch = currentUser.teamName && a.team_name?.toLowerCase() === currentUser.teamName.toLowerCase();
            return cMatch || nMatch || tMatch;
          });
        }
      }
    }
    return base;
  }, [resolvedQaAudits, currentUser]);

  const scopedQaAudits = useMemo(() => {
    if (selectedMonth && selectedMonth !== 'all') {
      return userScopedQaAudits.filter((a) => (a.audit_date || a.call_date || a.created_at || '').startsWith(selectedMonth));
    }
    return userScopedQaAudits;
  }, [userScopedQaAudits, selectedMonth]);

  const resolvedDialerCalls = useMemo(() => {
    if (!dialerCalls || dialerCalls.length === 0) return [];
    return dialerCalls.map((c) => {
      const live = resolveByDir(c.rm_name, c.agent_id);
      if (!live) return c;
      return {
        ...c,
        rm_name: live.rm_name || c.rm_name,
        captain_name: live.captain_name || c.captain_name,
        manager_name: live.manager_name || c.manager_name,
        team_name: live.team_name || c.team_name,
      };
    });
  }, [dialerCalls, resolveByDir]);

  const scopedDialerCalls = useMemo(() => {
    let base = resolvedDialerCalls || [];
    if (currentUser && currentUser.role !== ROLES.ADMIN && currentUser.managerKey !== 'all') {
      if (currentUser.role === ROLES.RM) {
        return [];
      }
      const effectiveMgr = currentUser.managerKey || (currentUser.role === ROLES.MANAGER ? currentUser.name : null);
      if (currentUser.role === ROLES.MANAGER && effectiveMgr && effectiveMgr !== 'all') {
        const supervisedRms = new Set(
          (rmDirectory || [])
            .filter((rm) => rm.manager_name === effectiveMgr)
            .flatMap((rm) => [(rm.rm_name || '').toLowerCase(), (rm.dialer_id || '').toLowerCase()])
            .filter(Boolean)
        );
        base = base.filter((c) => {
          const agId = (c.agent_id || '').toLowerCase();
          const rmN = (c.rm_name || '').toLowerCase();
          return supervisedRms.has(agId) || supervisedRms.has(rmN);
        });
      } else if (currentUser.role === ROLES.CAPTAIN) {
        const effectiveCap = currentUser.captainKey || (currentUser.teamName || currentUser.name);
        const supervisedRms = new Set(
          (rmDirectory || [])
            .filter((rm) =>
              (effectiveCap && rm.captain_name?.toLowerCase() === effectiveCap.toLowerCase()) ||
              (currentUser.name && rm.captain_name?.toLowerCase() === currentUser.name.toLowerCase()) ||
              (currentUser.teamName && rm.team_name?.toLowerCase() === currentUser.teamName.toLowerCase())
            )
            .flatMap((rm) => [(rm.rm_name || '').toLowerCase(), (rm.dialer_id || '').toLowerCase()])
            .filter(Boolean)
        );
        base = base.filter((c) => {
          const agId = (c.agent_id || '').toLowerCase();
          const rmN = (c.rm_name || '').toLowerCase();
          return supervisedRms.has(agId) || supervisedRms.has(rmN);
        });
      }
    }
    if (selectedMonth && selectedMonth !== 'all') {
      return base.filter((c) => (c.call_date || c.upload_time || '').startsWith(selectedMonth));
    }
    return base;
  }, [dialerCalls, currentUser, rmDirectory, selectedMonth]);

  // 10. Governance Mutations (RM Reassignment, Offboarding, Promotions, Teams)
  const syncGovernanceSnapshot = (patch) => {
    cacheSnapshotRef.current.governance = {
      ...cacheSnapshotRef.current.governance,
      ...(patch.hierarchy !== undefined ? { hierarchy: patch.hierarchy } : {}),
      ...(patch.rmDirectory !== undefined ? { rmDirectory: patch.rmDirectory } : {}),
      ...(patch.customTeams !== undefined ? { customTeams: patch.customTeams } : {}),
      ...(patch.removedTeams !== undefined ? { removedTeams: patch.removedTeams } : {}),
      ...(patch.lastOffboardAction !== undefined ? { lastOffboardAction: patch.lastOffboardAction } : {}),
    };
    persistCacheSnapshot();
    mutateCloud({ action: 'save_governance_snapshot', patch }).catch((err) => {
      setCloudError(err.message);
    });
  };

  const updateRmMapping = (rmName, newCaptain, newManager, newProcess) => {
    verifyWatermarkIntegrity();
    const finalTeam = newProcess ? normalizeTeamName(newProcess) : undefined;

    const updatedRms = rmDirectory.map((rm) => {
      if (rm.rm_name.toLowerCase() === rmName.toLowerCase()) {
        return {
          ...rm,
          captain_name: newCaptain || rm.captain_name,
          manager_name: newManager || rm.manager_name,
          team_name: finalTeam || rm.team_name,
        };
      }
      return rm;
    });
    setRmDirectory(updatedRms);

    setQaAudits((prev) => {
      const nextAudits = prev.map((audit) => {
        if (audit.rm_name && audit.rm_name.toLowerCase() === rmName.toLowerCase()) {
          const nextTeam = finalTeam || audit.team_name || audit.franchise || '';
          return {
            ...audit,
            captain_name: newCaptain || audit.captain_name,
            manager_name: newManager || audit.manager_name,
            team_name: nextTeam,
            franchise: nextTeam,
          };
        }
        return audit;
      });
      if (cacheSnapshotRef.current.qaOps) {
        cacheSnapshotRef.current.qaOps = {
          ...cacheSnapshotRef.current.qaOps,
          qaAudits: nextAudits,
        };
      }
      return nextAudits;
    });

    const tree = JSON.parse(JSON.stringify(hierarchy.tree || {}));
    for (const m in tree) {
      for (const c in tree[m]) {
        tree[m][c] = (tree[m][c] || []).filter((agent) => agent.toLowerCase() !== rmName.toLowerCase());
      }
    }
    const mgr = newManager || 'Arijit Nath';
    const cap = newCaptain || 'Arshi Afreen Jamal';
    if (!tree[mgr]) tree[mgr] = {};
    if (!tree[mgr][cap]) tree[mgr][cap] = [];
    tree[mgr][cap].push(rmName);
    const nextHierarchy = { ...hierarchy, tree };
    setHierarchy(nextHierarchy);

    syncGovernanceSnapshot({
      rmDirectory: updatedRms,
      hierarchy: nextHierarchy,
      qaAuditSync: { rmName, captainName: newCaptain, managerName: newManager, teamName: finalTeam },
    });
  };

  const deactivateRm = (rmName, reason = 'Separated / Soft Offboarded') => {
    verifyWatermarkIntegrity();
    const targetRm = rmDirectory.find((r) => r.rm_name.toLowerCase() === rmName.toLowerCase());
    const immediateManager = targetRm?.manager_name || 'Arijit Nath';
    const subordinateAgents = rmDirectory.filter(
      (r) =>
        r.status !== 'inactive' &&
        (r.captain_name || '').toLowerCase() === rmName.toLowerCase() &&
        r.rm_name.toLowerCase() !== rmName.toLowerCase()
    );
    const isCaptain = subordinateAgents.length > 0;
    const affectedSubordinateNames = subordinateAgents.map((s) => s.rm_name);

    let updatedRm = null;
    const updatedRms = rmDirectory.map((rm) => {
      if (rm.rm_name.toLowerCase() === rmName.toLowerCase()) {
        updatedRm = {
          ...rm,
          status: 'inactive',
          deactivatedAt: new Date().toISOString(),
          deactivationReason: reason,
          wasCaptain: isCaptain,
        };
        return updatedRm;
      }
      if (
        isCaptain &&
        rm.status !== 'inactive' &&
        (rm.captain_name || '').toLowerCase() === rmName.toLowerCase() &&
        rm.rm_name.toLowerCase() !== rmName.toLowerCase()
      ) {
        return {
          ...rm,
          team_name: rm.team_name,
          captain_name: immediateManager,
          previousCaptain: rmName,
          tempSupervisedByManager: true,
        };
      }
      return rm;
    });
    setRmDirectory(updatedRms);

    const tree = JSON.parse(JSON.stringify(hierarchy.tree || {}));
    if (isCaptain && tree[immediateManager]) {
      const agentsInPod = tree[immediateManager][rmName] || affectedSubordinateNames;
      const intactPodKey = targetRm?.team_name
        ? `${targetRm.team_name} (Interim: ${immediateManager})`
        : `${rmName} (Interim: ${immediateManager})`;
      delete tree[immediateManager][rmName];
      tree[immediateManager][intactPodKey] = agentsInPod.filter((ag) => ag.toLowerCase() !== rmName.toLowerCase());
    } else {
      for (const m in tree) {
        for (const c in tree[m]) {
          tree[m][c] = (tree[m][c] || []).filter((agent) => agent.toLowerCase() !== rmName.toLowerCase());
        }
      }
    }
    const nextHierarchy = { ...hierarchy, tree };
    setHierarchy(nextHierarchy);

    const actionMeta = {
      rmName,
      wasCaptain: isCaptain,
      immediateManager,
      affectedSubordinateNames,
      timestamp: new Date().toISOString(),
      reason,
    };
    setLastOffboardAction(actionMeta);

    syncGovernanceSnapshot({
      rmDirectory: updatedRms,
      hierarchy: nextHierarchy,
      lastOffboardAction: actionMeta,
    });
    return updatedRm;
  };

  const revertOffboard = (rmName) => {
    verifyWatermarkIntegrity();
    const target = rmDirectory.find((r) => r.rm_name.toLowerCase() === rmName.toLowerCase());
    const wasCaptainFlag = Boolean(target?.wasCaptain);
    let restoredRm = null;

    const updatedRms = rmDirectory.map((rm) => {
      if (rm.rm_name.toLowerCase() === rmName.toLowerCase()) {
        restoredRm = {
          ...rm,
          status: 'active',
          deactivatedAt: null,
          deactivationReason: null,
          wasCaptain: false,
        };
        return restoredRm;
      }
      if (wasCaptainFlag && rm.previousCaptain && rm.previousCaptain.toLowerCase() === rmName.toLowerCase()) {
        return {
          ...rm,
          captain_name: rmName,
          previousCaptain: null,
          tempSupervisedByManager: false,
        };
      }
      return rm;
    });
    setRmDirectory(updatedRms);

    let nextHierarchy = hierarchy;
    if (target || restoredRm) {
      const refTarget = restoredRm || target;
      const tree = JSON.parse(JSON.stringify(hierarchy.tree || {}));
      const m = refTarget.manager_name || 'Arijit Nath';
      const c = refTarget.captain_name || 'Arshi Afreen Jamal';
      if (!tree[m]) tree[m] = {};

      if (wasCaptainFlag) {
        const subAgents = rmDirectory
          .filter((r) => (r.previousCaptain || '').toLowerCase() === rmName.toLowerCase())
          .map((r) => r.rm_name);
        const intactPodKey = refTarget?.team_name
          ? `${refTarget.team_name} (Interim: ${m})`
          : `${refTarget.rm_name} (Interim: ${m})`;
        delete tree[m][intactPodKey];
        if (tree[m][m]) {
          tree[m][m] = tree[m][m].filter((ag) => !subAgents.includes(ag));
        }
        tree[m][refTarget.rm_name] = subAgents.length > 0 ? subAgents : [refTarget.rm_name];
      } else {
        if (!tree[m][c]) tree[m][c] = [];
        if (!tree[m][c].some((a) => a.toLowerCase() === refTarget.rm_name.toLowerCase())) {
          tree[m][c].push(refTarget.rm_name);
        }
      }
      nextHierarchy = { ...hierarchy, tree };
      setHierarchy(nextHierarchy);
    }

    const nextOffboard = lastOffboardAction?.rmName?.toLowerCase() === rmName.toLowerCase() ? null : lastOffboardAction;
    setLastOffboardAction(nextOffboard);

    syncGovernanceSnapshot({
      rmDirectory: updatedRms,
      hierarchy: nextHierarchy,
      lastOffboardAction: nextOffboard,
    });
    return restoredRm;
  };

  const reactivateRm = (rmName) => revertOffboard(rmName);

  const promoteEmployee = async (candidateName, targetRole = 'captain', assignedAgents = [], teamName = '', officialEmail = '') => {
    verifyWatermarkIntegrity();
    const candidate = rmDirectory.find((r) => r.rm_name.toLowerCase() === candidateName.toLowerCase());
    if (!candidate) return null;
    const manager = candidate.manager_name || 'Arijit Nath';
    const finalTeam = teamName || candidate.team_name || 'Unity-II';
    const cleanOfficialEmail = String(officialEmail || '').trim().toLowerCase();
    const previousEmail = (candidate.email || '').trim().toLowerCase();

    let promotedCandidate = null;
    const updatedRms = rmDirectory.map((rm) => {
      if (rm.rm_name.toLowerCase() === candidateName.toLowerCase()) {
        promotedCandidate = {
          ...rm,
          email: cleanOfficialEmail || rm.email,
          designation: targetRole === 'manager' ? 'Senior Manager' : 'Team Captain',
          captain_name: targetRole === 'captain' ? candidateName : rm.captain_name,
          team_name: finalTeam,
          manager_name: targetRole === 'manager' ? candidateName : manager,
          status: 'active',
        };
        return promotedCandidate;
      }
      if (targetRole === 'captain' && assignedAgents.some((a) => a.toLowerCase() === rm.rm_name.toLowerCase())) {
        return {
          ...rm,
          captain_name: candidateName,
          manager_name: manager,
          team_name: finalTeam,
          tempSupervisedByManager: false,
          previousCaptain: null,
        };
      }
      return rm;
    });
    setRmDirectory(updatedRms);

    const tree = JSON.parse(JSON.stringify(hierarchy.tree || {}));
    if (targetRole === 'captain') {
      if (!tree[manager]) tree[manager] = {};
      const finalMembers = Array.from(new Set([candidateName, ...assignedAgents]));
      tree[manager][candidateName] = finalMembers;
      for (const cap in tree[manager]) {
        if (cap !== candidateName) {
          if (cap.includes('(Interim:') && cap.toLowerCase().includes((finalTeam || '').toLowerCase())) {
            delete tree[manager][cap];
          } else {
            tree[manager][cap] = (tree[manager][cap] || []).filter(
              (ag) => !finalMembers.includes(ag)
            );
            // Remove empty placeholder pod like "Unity - 1" once its members are transferred to the new captain
            if (tree[manager][cap].length === 0 && cap.toLowerCase().startsWith('unity')) {
              delete tree[manager][cap];
            }
          }
        }
      }
    } else if (targetRole === 'manager') {
      if (!tree[candidateName]) tree[candidateName] = {};
    }
    const nextHierarchy = { ...hierarchy, tree };
    setHierarchy(nextHierarchy);

    await syncGovernanceSnapshot({ rmDirectory: updatedRms, hierarchy: nextHierarchy });

    if (cleanOfficialEmail) {
      const res = await mutateCloud({
        action: 'promote_employee',
        candidateName,
        targetRole,
        teamName: finalTeam,
        managerName: manager,
        officialEmail: cleanOfficialEmail,
        previousEmail
      });
      if (Array.isArray(res.users)) {
        setUsers(res.users);
      }
      if (finalTeam) {
        setTeamEmailChains((prev) => {
          const existingChain = prev?.[finalTeam] || {};
          const mgrEmail = `${manager.toLowerCase().replace(/\s+/g, '.')}@centuryply.com`;
          const baseCc = Array.isArray(existingChain.cc)
            ? existingChain.cc
            : [mgrEmail, 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'];
          return {
            ...prev,
            [finalTeam]: {
              to: [cleanOfficialEmail],
              cc: Array.from(new Set([mgrEmail, ...baseCc].filter((e) => e && e.toLowerCase() !== cleanOfficialEmail && !e.toLowerCase().includes('mousumi'))))
            }
          };
        });
      }
    }
    return promotedCandidate;
  };

  const addNewTeam = async ({
    teamName,
    seniorManager = 'Arijit Nath',
    captainName = '',
    initialMembers = [],
    isNewCaptain = false,
    captainDetails = {},
  }) => {
    verifyWatermarkIntegrity();
    const cleanTeam = (teamName || '').trim();
    if (!cleanTeam) throw new Error('Team name cannot be empty.');

    const nextCustomTeams = customTeams.some((t) => t.toLowerCase() === cleanTeam.toLowerCase())
      ? customTeams
      : [...customTeams, cleanTeam];
    setCustomTeams(nextCustomTeams);

    const nextRemovedTeams = (removedTeams || []).filter((t) => t.toLowerCase() !== cleanTeam.toLowerCase());
    if (nextRemovedTeams.length !== (removedTeams || []).length) {
      setRemovedTeams(nextRemovedTeams);
    }

    const cleanCaptain = (captainName || '').trim();
    let updatedRms = [...rmDirectory];
    const normMob10 = (v) => {
      const d = String(v || '').replace(/\D/g, '');
      return d.length >= 10 ? d.slice(-10) : '';
    };
    const capMob = normMob10(captainDetails?.mobileNumber);
    if (cleanCaptain) {
      const idx = updatedRms.findIndex((r) =>
        (capMob && normMob10(r.mobile_number) === capMob) ||
        r.rm_name.toLowerCase() === cleanCaptain.toLowerCase()
      );
      if (idx >= 0) {
        updatedRms[idx] = {
          ...updatedRms[idx],
          team_name: cleanTeam,
          captain_name: cleanCaptain,
          manager_name: seniorManager,
          ...(captainDetails?.dialerId ? { dialer_id: captainDetails.dialerId } : {}),
          ...(captainDetails?.mobileNumber ? { mobile_number: captainDetails.mobileNumber } : {}),
          designation: 'Team Captain',
          status: 'active',
        };
      } else {
        updatedRms.push({
          id: Date.now() + Math.floor(Math.random() * 1000),
          rm_name: cleanCaptain,
          team_name: cleanTeam,
          captain_name: cleanCaptain,
          manager_name: seniorManager,
          dialer_id: captainDetails?.dialerId || cleanCaptain.replace(/\s+/g, '_'),
          mobile_number: captainDetails?.mobileNumber || '',
          designation: 'Team Captain',
          status: 'active',
        });
      }
    }
    if (Array.isArray(initialMembers) && initialMembers.length > 0) {
      updatedRms = updatedRms.map((rm) =>
        initialMembers.some((m) => m.toLowerCase() === rm.rm_name.toLowerCase())
          ? { ...rm, team_name: cleanTeam, captain_name: cleanCaptain || seniorManager, manager_name: seniorManager, status: 'active' }
          : rm
      );
    }
    setRmDirectory(updatedRms);

    const tree = JSON.parse(JSON.stringify(hierarchy.tree || {}));
    if (!tree[seniorManager]) tree[seniorManager] = {};
    const podCaptainKey = cleanCaptain || `${cleanTeam} (Interim)`;
    const memberList = Array.isArray(initialMembers) ? initialMembers : [];
    for (const m in tree) {
      for (const c in tree[m]) {
        if (m === seniorManager && c === podCaptainKey) continue;
        tree[m][c] = (tree[m][c] || []).filter(
          (ag) => !memberList.includes(ag) && ag.toLowerCase() !== cleanCaptain.toLowerCase()
        );
      }
    }
    const existingPodMembers = tree[seniorManager][podCaptainKey] || [];
    const combinedMembers = [...new Set([...existingPodMembers, ...memberList])];
    tree[seniorManager][podCaptainKey] = combinedMembers.length > 0 ? combinedMembers : cleanCaptain ? [cleanCaptain] : [];
    const nextHierarchy = { ...hierarchy, tree };
    setHierarchy(nextHierarchy);

    await syncGovernanceSnapshot({
      customTeams: nextCustomTeams,
      removedTeams: nextRemovedTeams,
      rmDirectory: updatedRms,
      hierarchy: nextHierarchy,
    });
    return { teamName: cleanTeam, captainName: cleanCaptain, seniorManager };
  };

  const addNewMemberToTeam = ({
    rmName,
    teamName,
    captainName = '',
    managerName = 'Arijit Nath',
    dialerId = '',
    mobileNumber = '',
    designation = 'Relationship Manager',
  }) => {
    verifyWatermarkIntegrity();
    const cleanName = (rmName || '').trim();
    const cleanTeam = (teamName || '').trim();
    if (!cleanName || !cleanTeam) throw new Error('Member name and Team name are required.');
    const finalCaptain = captainName || 'Direct Supervision';

    const updatedRms = [...rmDirectory];
    const mDigits = String(mobileNumber || '').replace(/\D/g, '');
    const m10 = mDigits.length >= 10 ? mDigits.slice(-10) : '';
    const existingIndex = updatedRms.findIndex((r) => {
      const rDigits = String(r.mobile_number || '').replace(/\D/g, '');
      const r10 = rDigits.length >= 10 ? rDigits.slice(-10) : '';
      return (m10 && r10 === m10) || r.rm_name.toLowerCase() === cleanName.toLowerCase();
    });
    if (existingIndex >= 0) {
      updatedRms[existingIndex] = {
        ...updatedRms[existingIndex],
        team_name: cleanTeam,
        captain_name: finalCaptain,
        manager_name: managerName,
        designation: designation || updatedRms[existingIndex].designation || 'Relationship Manager',
        dialer_id: dialerId || updatedRms[existingIndex].dialer_id || cleanName.replace(/\s+/g, '_'),
        mobile_number: mobileNumber || updatedRms[existingIndex].mobile_number || '',
        status: 'active',
      };
    } else {
      updatedRms.push({
        id: Date.now() + Math.floor(Math.random() * 1000),
        rm_name: cleanName,
        team_name: cleanTeam,
        captain_name: finalCaptain,
        manager_name: managerName,
        dialer_id: dialerId || cleanName.replace(/\s+/g, '_'),
        mobile_number: mobileNumber || '',
        designation: designation || 'Relationship Manager',
        status: 'active',
      });
    }
    setRmDirectory(updatedRms);

    const tree = JSON.parse(JSON.stringify(hierarchy.tree || {}));
    if (!tree[managerName]) tree[managerName] = {};
    if (!tree[managerName][finalCaptain]) tree[managerName][finalCaptain] = [];
    for (const m in tree) {
      for (const c in tree[m]) {
        tree[m][c] = (tree[m][c] || []).filter((ag) => ag.toLowerCase() !== cleanName.toLowerCase());
      }
    }
    if (!tree[managerName][finalCaptain].includes(cleanName)) {
      tree[managerName][finalCaptain].push(cleanName);
    }
    const nextHierarchy = { ...hierarchy, tree };
    setHierarchy(nextHierarchy);

    syncGovernanceSnapshot({ rmDirectory: updatedRms, hierarchy: nextHierarchy });
    return { rmName: cleanName, teamName: cleanTeam, captainName: finalCaptain };
  };

  const removeTeam = ({
    teamName,
    reassignToTeam = 'Unity-II',
    action = 'reassign',
    targetCaptain = '',
    targetManager = '',
  }) => {
    verifyWatermarkIntegrity();
    const cleanTeam = (teamName || '').trim();
    if (!cleanTeam) throw new Error('Team name to remove is required.');

    const nextCustomTeams = customTeams.filter((t) => t.toLowerCase() !== cleanTeam.toLowerCase());
    setCustomTeams(nextCustomTeams);

    const nextRemovedTeams = removedTeams.some((t) => t.toLowerCase() === cleanTeam.toLowerCase())
      ? removedTeams
      : [...removedTeams, cleanTeam];
    setRemovedTeams(nextRemovedTeams);

    const affectedMembers = rmDirectory.filter(
      (r) => (r.team_name || '').toLowerCase() === cleanTeam.toLowerCase()
    );
    const updatedRms = rmDirectory.map((rm) => {
      if ((rm.team_name || '').toLowerCase() === cleanTeam.toLowerCase()) {
        if (action === 'deactivate') {
          return {
            ...rm,
            status: 'inactive',
            deactivatedAt: new Date().toISOString(),
            deactivationReason: `Team Dissolution - Team "${cleanTeam}" removed`,
          };
        }
        return {
          ...rm,
          team_name: reassignToTeam,
          captain_name: targetCaptain || 'Direct Supervision',
          manager_name: targetManager || 'Arijit Nath',
          status: 'active',
          tempSupervisedByManager: false,
        };
      }
      return rm;
    });
    setRmDirectory(updatedRms);

    const tree = JSON.parse(JSON.stringify(hierarchy.tree || {}));
    const affectedNames = affectedMembers.map((m) => m.rm_name.toLowerCase());
    for (const m in tree) {
      for (const c in tree[m]) {
        if (c.toLowerCase().includes(cleanTeam.toLowerCase())) {
          delete tree[m][c];
        } else if (action === 'deactivate') {
          tree[m][c] = (tree[m][c] || []).filter((ag) => !affectedNames.includes(ag.toLowerCase()));
        }
      }
    }
    if (action === 'reassign' && reassignToTeam) {
      const mgr = targetManager || 'Arijit Nath';
      const cap = targetCaptain || 'Direct Supervision';
      if (!tree[mgr]) tree[mgr] = {};
      if (!tree[mgr][cap]) tree[mgr][cap] = [];
      tree[mgr][cap] = [...new Set([...tree[mgr][cap], ...affectedMembers.map((m) => m.rm_name)])];
    }
    const nextHierarchy = { ...hierarchy, tree };
    setHierarchy(nextHierarchy);

    syncGovernanceSnapshot({
      customTeams: nextCustomTeams,
      removedTeams: nextRemovedTeams,
      rmDirectory: updatedRms,
      hierarchy: nextHierarchy,
    });
    return { teamName: cleanTeam, memberCount: affectedMembers.length, action, reassignToTeam };
  };

  // 11. Server-Backed Authentication & Cloud User CRUD
  const loginWithCredentials = async (email, password) => {
    verifyWatermarkIntegrity();
    const res = await secureFetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', email, password }),
    });
    const data = await res.json();
    if (!res.ok || data.success === false) {
      throw new Error(data.error || data.message || 'Authentication failed.');
    }

    if (data.publicModulesConfig) {
      savePublicModulesConfig(data.publicModulesConfig);
      setPublicModulesConfig(data.publicModulesConfig);
    }

    if (data.requiresPasswordChange) {
      return {
        requiresPasswordChange: true,
        challengeToken: data.challengeToken,
        user: data.user,
      };
    }

    bindUserScopeState(data.user, data.publicModulesConfig, true);
    await syncCloudState({ force: true, userOverride: data.user });
    resetFilters();
    return { requiresPasswordChange: false, user: data.user };
  };

  const completePasswordChangeWithServer = async ({ challengeToken, currentPassword, newPassword }) => {
    verifyWatermarkIntegrity();
    const res = await secureFetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'complete_password_change', challengeToken, currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok || data.success === false) {
      throw new Error(data.error || data.message || 'Password update failed.');
    }

    bindUserScopeState(data.user, data.publicModulesConfig, true);
    await syncCloudState({ force: true, userOverride: data.user });
    resetFilters();
    return data.user;
  };

  // Backward-compatible wrapper when a caller passes pre-authenticated user
  const login = async (user) => {
    bindUserScopeState(user, publicModulesConfig);
    await syncCloudState({ force: true, userOverride: user }).catch(() => {});
  };

  const logout = async () => {
    syncSeqRef.current += 1;
    if (syncAbortRef.current) {
      syncAbortRef.current.abort();
      syncAbortRef.current = null;
    }
    try {
      await secureFetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {}
    await clearCloudCache();
    cloudVersionsRef.current = { tickets: 0, telephony: 0, qaOps: 0, governance: 0 };
    cacheSnapshotRef.current = { tickets: [], telephony: [], qaOps: {}, governance: {} };
    setDevDeviceAuthorized(false);
    setPreviewPublicMode(false);
    setIsDevDevice(false);
    setPreviewPublicModeState(false);
    setCurrentUser(null);
    setTickets([]);
    setTelephony([]);
    setQaAudits([]);
    setDialerCalls([]);
    setUploadHistory([]);
    setRmDirectory([]);
    setHierarchy(DEFAULT_EMPTY_HIERARCHY);
    setSelectedManager('all');
    setSelectedCaptain('all');
    setScopeFilter({ manager: 'all', captain: 'all', stream: 'all' });
    setActiveModule('l2');
    resetFilters();
  };

  const refreshUsers = async () => {
    if (currentUser) {
      await syncCloudState({ force: true });
    }
  };

  const createUser = async (userData) => {
    const res = await mutateCloud({ action: 'user_create', user: userData });
    if (Array.isArray(res.users)) {
      setUsers(res.users);
      cacheSnapshotRef.current.governance = {
        ...cacheSnapshotRef.current.governance,
        users: res.users,
        ...(Array.isArray(res.rmDirectory) ? { rmDirectory: res.rmDirectory } : {})
      };
      if (Array.isArray(res.rmDirectory)) setRmDirectory(res.rmDirectory);
      persistCacheSnapshot();
    }
    return res.user;
  };

  const syncMissingLogins = async (teamName = '') => {
    const res = await mutateCloud({ action: 'sync_missing_logins', teamName });
    if (Array.isArray(res.users)) {
      setUsers(res.users);
      cacheSnapshotRef.current.governance = {
        ...cacheSnapshotRef.current.governance,
        users: res.users
      };
      persistCacheSnapshot();
    }
    return res.createdAccounts || [];
  };

  const deduplicateRmDirectory = async () => {
    const res = await mutateCloud({ action: 'deduplicate_rm_directory' });
    if (Array.isArray(res.rmDirectory)) {
      setRmDirectory(res.rmDirectory);
      cacheSnapshotRef.current.governance = {
        ...cacheSnapshotRef.current.governance,
        rmDirectory: res.rmDirectory
      };
      persistCacheSnapshot();
    }
    return res.removedCount || 0;
  };

  const syncTrainingBatchToLifecycle = async (batchId) => {
    verifyWatermarkIntegrity();
    const res = await mutateCloud({ action: 'training_batch_sync_to_lifecycle', batchId });
    if (Array.isArray(res.rmDirectory)) setRmDirectory(res.rmDirectory);
    if (res.hierarchy) setHierarchy(res.hierarchy);
    if (Array.isArray(res.users)) setUsers(res.users);
    cacheSnapshotRef.current.governance = {
      ...(cacheSnapshotRef.current.governance || {}),
      ...(Array.isArray(res.rmDirectory) ? { rmDirectory: res.rmDirectory } : {}),
      ...(res.hierarchy ? { hierarchy: res.hierarchy } : {}),
      ...(Array.isArray(res.users) ? { users: res.users } : {}),
    };
    persistCacheSnapshot();
    return res;
  };

  const updateUser = async (email, updates) => {
    const res = await mutateCloud({ action: 'user_update', email, updates });
    if (Array.isArray(res.users)) {
      setUsers(res.users);
      cacheSnapshotRef.current.governance = {
        ...cacheSnapshotRef.current.governance,
        users: res.users,
        ...(Array.isArray(res.rmDirectory) ? { rmDirectory: res.rmDirectory } : {})
      };
      if (Array.isArray(res.rmDirectory)) setRmDirectory(res.rmDirectory);
      persistCacheSnapshot();
    }
    if (currentUser && (currentUser.email || '').toLowerCase() === (email || '').toLowerCase() && res.user) {
      setCurrentUser((prev) => ({ ...prev, ...res.user }));
    }
    return res.user;
  };

  const deleteUser = async (email) => {
    const res = await mutateCloud({ action: 'user_delete', email });
    if (Array.isArray(res.users)) {
      setUsers(res.users);
      cacheSnapshotRef.current.governance = {
        ...cacheSnapshotRef.current.governance,
        users: res.users,
        ...(Array.isArray(res.rmDirectory) ? { rmDirectory: res.rmDirectory } : {}),
        ...(res.hierarchy ? { hierarchy: res.hierarchy } : {})
      };
      if (Array.isArray(res.rmDirectory)) setRmDirectory(res.rmDirectory);
      if (res.hierarchy) setHierarchy(res.hierarchy);
      persistCacheSnapshot();
    }
    return true;
  };

  const toggleUserStatus = async (email) => {
    const res = await mutateCloud({ action: 'user_toggle_status', email });
    if (Array.isArray(res.users)) {
      setUsers(res.users);
      cacheSnapshotRef.current.governance = { ...cacheSnapshotRef.current.governance, users: res.users };
      persistCacheSnapshot();
    }
    return true;
  };

  const handleUpdateUserPassword = async (email, newPassword, currentPassword = '') => {
    const isSelf = currentUser && (currentUser.email || '').toLowerCase() === (email || '').toLowerCase();
    if (isSelf) {
      return await completePasswordChangeWithServer({ currentPassword, newPassword });
    }
    return await updateUser(email, { initialPassword: newPassword });
  };

  const resolvedCoachingLogs = useMemo(() => {
    if (!coachingLogs || coachingLogs.length === 0) return [];
    return coachingLogs.map((c) => {
      const live = resolveByDir(c.rmName);
      if (!live) return c;
      return {
        ...c,
        rmName: live.rm_name || c.rmName,
        captainName: live.captain_name || c.captainName,
        managerName: live.manager_name || c.managerName,
        teamName: live.team_name || c.teamName,
      };
    });
  }, [coachingLogs, resolveByDir]);

  const value = {
    currentUser,
    users,
    authBootstrapping,
    cloudSyncing,
    cloudError,
    syncCloudState,
    loginWithCredentials,
    completePasswordChangeWithServer,
    login,
    logout,
    refreshUsers,
    createUser,
    syncMissingLogins,
    deduplicateRmDirectory,
    updateUser,
    deleteUser,
    toggleUserStatus,
    updateUserPassword: handleUpdateUserPassword,
    activeModule,
    switchModule,
    theme,
    toggleTheme,
    hierarchy,
    updateHierarchy,
    tickets: resolvedTickets,
    importTickets,
    selectedMonth,
    selectMonth,
    availableMonths,
    activeDatasetMeta,
    streamFilter,
    setStreamFilter,
    auditPodFilter,
    setAuditPodFilter,
    selectedManager,
    setSelectedManager,
    selectedCaptain,
    setSelectedCaptain,
    selectedL2Assign,
    setSelectedL2Assign,
    searchQuery,
    setSearchQuery,
    dateRange,
    setDateRange,
    resetFilters,
    userScopedTickets,
    scopedTickets,
    filteredTickets,
    metrics,
    telephony: resolvedTelephony,
    userScopedTelephony,
    scopedTelephony,
    addTelephonyRows,
    purgeAllTelephony,
    qaAudits: resolvedQaAudits,
    userScopedQaAudits,
    scopedQaAudits,
    addQaAudit,
    addQaAuditsBulk,
    deleteQaAudit,
    updateQaAuditsAuditor,
    purgeAllQaAudits,
    restoreDefaultQaAudits,
    dialerCalls: resolvedDialerCalls,
    scopedDialerCalls,
    addDialerCalls,
    updateDialerCall,
    discardAllPendingDialerCalls,
    restoreDiscardedDialerCalls,
    purgeDisposedDialerCalls,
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
    scopeFilter,
    setScopeFilter,
    isUploadModalOpen,
    uploadModalTab,
    openUploadModal,
    closeUploadModal,
    uploadHistory,
    recordUploadEvent,
    updateUploadRecord,
    deleteUploadRecord,
    addUploadRecord,
    latestUploaders,
    teamEmailChains,
    updateTeamEmailChain,
    mailChainHistory,
    logFatalEmail,
    coachingLogs: resolvedCoachingLogs,
    logCoachingAction,
    createCoachingTicket,
    acceptCoachingTicket,
    signOffCoachingTicket,
    closeCoachingTicket,
    trainingBatches,
    dailyAttendance,
    importDailyAttendance,
    saveTrainingBatch,
    deleteTrainingBatch,
    syncTrainingBatchToLifecycle,
    inductNewRm,
    updateEmployeeLifecycle,
    displayScale,
    setDisplayScale: updateDisplayScale,
    effectiveZoom,
    isDevDevice,
    previewPublicMode,
    togglePreviewPublicMode,
    publicModulesConfig,
    updatePublicModuleToggle,
    setAllPublicModules,
    isDevModuleModalOpen,
    setIsDevModuleModalOpen,
    backups,
    listCloudBackups,
    createCloudBackup,
    exportBrowserCacheSnapshot,
    restoreBrowserCacheToCloud,
    downloadCloudBackup,
    restoreCloudBackup,
    aprArchives,
    listAprArchives,
    archiveAprFile,
    downloadOriginalAprFile,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
