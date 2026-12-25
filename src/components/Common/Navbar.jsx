import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../../context/DataContext';
import { ROLE_DEFINITIONS, ROLES, getPermittedModules, getAllowedUploadTabs, canViewUploadLog } from '../../utils/auth';
import CenturyJoyLogo from './CenturyJoyLogo';
import { 
  LayoutDashboard, 
  CreditCard, 
  PhoneCall, 
  CheckCircle2, 
  Users, 
  Moon, 
  Sun, 
  LogOut, 
  ShieldCheck, 
  ChevronDown, 
  Calendar, 
  Check, 
  UploadCloud, 
  FileSpreadsheet,
  RefreshCw,
  Layers,
  Monitor,
  Laptop,
  Sliders,
  KeyRound,
  Lock,
  X,
  AlertCircle,
  GraduationCap
} from 'lucide-react';

export default function Navbar() {
  const [isMonthDropdownOpen, setIsMonthDropdownOpen] = useState(false);
  const monthDropdownRef = useRef(null);
  const [isScaleDropdownOpen, setIsScaleDropdownOpen] = useState(false);
  const scaleDropdownRef = useRef(null);
  const [isPwdModalOpen, setIsPwdModalOpen] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const { 
    currentUser, 
    logout,
    updateUserPassword, 
    activeModule, 
    switchModule, 
    theme, 
    toggleTheme,
    tickets,
    userScopedTickets,
    scopedTickets,
    telephony,
    scopedTelephony,
    qaAudits,
    scopedQaAudits,
    selectedMonth,
    selectMonth,
    availableMonths,
    activeDatasetMeta,
    openUploadModal,
    displayScale,
    setDisplayScale,
    effectiveZoom,
    isDevDevice,
    previewPublicMode,
    togglePreviewPublicMode,
    setIsDevModuleModalOpen,
    publicModulesConfig,
    cloudSyncing,
    syncCloudState,
  } = useData();

  // Close dropdowns when clicking outside or pressing Escape
  useEffect(() => {
    function handleClickOutside(event) {
      if (monthDropdownRef.current && !monthDropdownRef.current.contains(event.target)) {
        setIsMonthDropdownOpen(false);
      }
      if (scaleDropdownRef.current && !scaleDropdownRef.current.contains(event.target)) {
        setIsScaleDropdownOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsMonthDropdownOpen(false);
        setIsScaleDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const permittedModules = currentUser ? getPermittedModules(currentUser, publicModulesConfig) : [];

  // Auto-redirect if current active module is restricted under the user's supervisory scope
  useEffect(() => {
    if (currentUser && permittedModules.length > 0 && !permittedModules.includes(activeModule)) {
      switchModule(permittedModules[0]);
    }
  }, [currentUser, permittedModules, activeModule, switchModule]);

  if (!currentUser) return null;

  const isDeveloperOrAdmin = currentUser.role === ROLES.ADMIN;
  const isManager = currentUser.role === ROLES.MANAGER;
  const allowedUploadTabs = getAllowedUploadTabs(currentUser, publicModulesConfig);
  const canUpload = allowedUploadTabs.length > 0;
  const canViewLog = canViewUploadLog(currentUser, isDevDevice);
  const roleConfig = ROLE_DEFINITIONS[currentUser.role] || ROLE_DEFINITIONS[ROLES.VIEWER];

  const consolidatedLabel = 'Command Center';

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#090d16]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors shadow-sm print:hidden">
      <div className="w-full px-3 sm:px-4">
        {/* Row 1: Brand, Month Switcher & Right Utility Actions */}
        <div className="flex items-center justify-between h-14 gap-1.5">
          
          {/* Brand & Title */}
          <div className="flex items-center space-x-2 shrink-0 min-w-0">
            <CenturyJoyLogo 
              size="hero" 
              onClick={() => permittedModules.includes('consolidated') ? switchModule('consolidated') : switchModule(permittedModules[0])} 
            />
            <div className="shrink-0 flex items-center space-x-2">
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 whitespace-nowrap shrink-0">
                Operations Suite
              </span>

              {/* Interactive Month Switcher in Header */}
                <div className="relative inline-block ml-1 shrink-0" ref={monthDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsMonthDropdownOpen(!isMonthDropdownOpen)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold tracking-tight bg-red-50 hover:bg-red-100 text-[#e31e24] dark:bg-red-950/60 dark:hover:bg-red-900/80 dark:text-red-400 border border-red-200 dark:border-red-900/80 transition-all cursor-pointer shadow-2xs group whitespace-nowrap shrink-0"
                    title="Click to select month"
                  >
                    <Calendar className="w-3 h-3 text-[#e31e24] group-hover:scale-110 transition-transform" />
                    <span>{activeDatasetMeta?.badgeText || activeDatasetMeta?.label || 'October 2026 Live'}</span>
                    <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${isMonthDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Month Dropdown Menu */}
                  {isMonthDropdownOpen && (
                    <div className="absolute left-0 mt-2 w-72 bg-white dark:bg-[#0f172a] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span>Select Operational Month</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                          {availableMonths.length} available
                        </span>
                      </div>
                      <div className="py-1">
                        {availableMonths.map((m) => {
                          const isSelected = selectedMonth === m.key;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => {
                                selectMonth(m.key);
                                setIsMonthDropdownOpen(false);
                              }}
                              className={`w-full px-3 py-2 text-left text-xs transition-colors flex items-center justify-between group cursor-pointer ${
                                isSelected 
                                  ? 'bg-red-50/70 dark:bg-red-950/30 text-slate-900 dark:text-white font-bold' 
                                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className={isSelected ? 'text-[#e31e24]' : 'text-slate-700 dark:text-slate-200'}>
                                    {m.label}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                                  {m.count > 0
                                    ? `${m.count.toLocaleString()} tickets • ₹${(m.amount / 10000000).toFixed(2)} Cr`
                                    : 'QA / Telemetry Active'}
                                </div>
                              </div>
                              {isSelected && (
                                <Check className="w-4 h-4 text-[#e31e24] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                        {availableMonths.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              selectMonth('all');
                              setIsMonthDropdownOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left text-xs transition-colors flex items-center justify-between border-t border-slate-100 dark:border-slate-800 group cursor-pointer ${
                              selectedMonth === 'all'
                                ? 'bg-red-50/70 dark:bg-red-950/30 text-slate-900 dark:text-white font-bold' 
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <div>
                              <div className="text-slate-700 dark:text-slate-200">All Months (Consolidated)</div>
                              <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                                {(userScopedTickets || tickets).length > 0
                                  ? `${(userScopedTickets || tickets).length.toLocaleString()} tickets • ₹${((userScopedTickets || tickets).reduce((s, t) => s + (t.finalTotalAmount || 0), 0) / 10000000).toFixed(2)} Cr`
                                  : 'Consolidated QA & Telemetry'}
                              </div>
                            </div>
                            {selectedMonth === 'all' && (
                              <Check className="w-4 h-4 text-[#e31e24] shrink-0" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
          </div>

          {/* Right Action Bar */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            
            {/* Upload Data Button */}
            {canUpload && (
              <button
                onClick={() => {
                  let defaultTab = 'l2';
                  if (activeModule === 'productivity' && allowedUploadTabs.includes('telephony')) {
                    defaultTab = 'telephony';
                  } else if (activeModule === 'qa' && (allowedUploadTabs.includes('qa') || allowedUploadTabs.includes('dialer'))) {
                    defaultTab = allowedUploadTabs.includes('dialer') ? 'dialer' : 'qa';
                  } else if (!allowedUploadTabs.includes(defaultTab)) {
                    defaultTab = allowedUploadTabs[0];
                  }
                  openUploadModal(defaultTab);
                }}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                title="Open Universal Data Ingestion Center"
              >
                <UploadCloud className="w-3.5 h-3.5 text-[#e31e24] shrink-0" />
                <span className="hidden xl:inline">Upload</span>
              </button>
            )}

            {/* Central Upload History & Ingestion Ledger Button - Restricted to Backend Team, Managers & Executive Leadership */}
            {canViewLog && (
              <button
                onClick={() => openUploadModal('history')}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xs transition-all cursor-pointer whitespace-nowrap shrink-0 group"
                title="View Central Ingestion Ledger & Upload Records History"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500 group-hover:scale-110 transition-transform shrink-0" />
                <span className="hidden xl:inline">Upload Log</span>
              </button>
            )}

            {/* Live Cloud Sync Refresh Button */}
            <button
              onClick={() => syncCloudState({ force: true }).catch(() => window.location.reload())}
              disabled={cloudSyncing}
              title="Sync Latest Data from Cloud Server"
              className="p-2 rounded-xl text-slate-500 hover:text-purple-600 dark:text-slate-400 dark:hover:text-purple-400 bg-slate-100 hover:bg-purple-50 dark:bg-slate-900 dark:hover:bg-purple-950/40 border border-slate-200 dark:border-slate-800 transition-colors shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${cloudSyncing ? 'animate-spin text-purple-500' : ''}`} />
            </button>

            {/* Developer Device Staging Indicator & Public Preview Toggle */}
            {isDevDevice && (
              <button
                type="button"
                onClick={togglePreviewPublicMode}
                title={
                  previewPublicMode
                    ? 'Public Preview Mode Active (Only permitted public modules visible). Click to restore Developer Unlocked Mode.'
                    : 'Authorized Developer Computer (All views unlocked). Click to preview Public Mode.'
                }
                className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer shadow-2xs whitespace-nowrap shrink-0 ${
                  previewPublicMode
                    ? 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${previewPublicMode ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`}></span>
                <Laptop className={`w-3.5 h-3.5 shrink-0 ${previewPublicMode ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                <span className="hidden 2xl:inline font-bold text-[11px]">
                  {previewPublicMode ? 'Public Mode' : 'Dev Unlocked'}
                </span>
              </button>
            )}

            {/* Developer Mode: Public Module Release Controls */}
            {isDevDevice && (
              <button
                type="button"
                onClick={() => setIsDevModuleModalOpen(true)}
                title="Developer Mode: Control Public Module Visibility (Turn individual modules ON / OFF for outside devices)"
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 transition-all cursor-pointer shadow-2xs whitespace-nowrap shrink-0"
              >
                <Sliders className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="hidden 2xl:inline font-bold text-[11px]">
                  Public Gates
                </span>
              </button>
            )}

            {/* Resolution / Viewport Scale Controller */}
            <div className="relative inline-block shrink-0" ref={scaleDropdownRef}>
              <button
                type="button"
                onClick={() => setIsScaleDropdownOpen(!isScaleDropdownOpen)}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl transition-all cursor-pointer shadow-2xs whitespace-nowrap shrink-0 group"
                title="Display Resolution Scaling & Auto-Fit Control"
              >
                <Monitor className="w-3.5 h-3.5 text-indigo-500 group-hover:scale-110 transition-transform shrink-0" />
                <span className="font-mono text-[11px] font-bold">
                  {Math.round(effectiveZoom * 100)}%
                </span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${isScaleDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isScaleDropdownOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#0f172a] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Screen Adaptation Scale</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 font-mono font-bold">
                      {Math.round(effectiveZoom * 100)}% Active
                    </span>
                  </div>
                  <div className="py-1">
                    {[
                      {
                        id: 'auto',
                        label: `Auto-Fit (${Math.round(effectiveZoom * 100)}%)`,
                        subtitle: 'Dynamic screen resolution adaptation',
                        badge: 'Recommended',
                        icon: '⚡',
                      },
                      {
                        id: '100',
                        label: 'Standard (100%)',
                        subtitle: 'Default 1:1 pixel rendering',
                        icon: '🔍',
                      },
                      {
                        id: '90',
                        label: 'Roomy (90%)',
                        subtitle: 'Slight scale compensation for 1080p',
                        icon: '📖',
                      },
                      {
                        id: '85',
                        label: 'Laptop View (85%)',
                        subtitle: 'Optimized readability for laptops',
                        icon: '💻',
                      },
                      {
                        id: '80',
                        label: 'Compact (80%)',
                        subtitle: 'Balanced overview for smaller screens',
                        icon: '📱',
                      },
                      {
                        id: '75',
                        label: 'Fit to Screen (75%)',
                        subtitle: 'Complete full view for dense displays',
                        icon: '🖥️',
                      },
                    ].map((opt) => {
                      const isSelected = displayScale === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setDisplayScale(opt.id);
                            setIsScaleDropdownOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left text-xs transition-colors flex items-center justify-between group cursor-pointer ${
                            isSelected
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/40 text-slate-900 dark:text-white font-bold'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm shrink-0">{opt.icon}</span>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className={isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-200'}>
                                  {opt.label}
                                </span>
                                {opt.badge && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded-full font-bold uppercase bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                    {opt.badge}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                {opt.subtitle}
                              </div>
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>

            {/* User Profile & Scope Pill */}
            <div className="flex items-center space-x-2.5 pl-2 border-l border-slate-200 dark:border-slate-800 shrink-0">
              <div className="text-right hidden xl:block shrink-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-end space-x-1 whitespace-nowrap">
                  <span>{currentUser.name}</span>
                  {isDeveloperOrAdmin && <ShieldCheck className="w-3.5 h-3.5 text-purple-500 shrink-0" />}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                  {currentUser.designation || roleConfig.label}
                </div>
              </div>

              {/* Self-Service Change Password */}
              <button
                  type="button"
                  onClick={() => {
                    setCurPwd('');
                    setNewPwd('');
                    setConfirmPwd('');
                    setPwdError('');
                    setPwdSuccess('');
                    setIsPwdModalOpen(true);
                  }}
                  title="Change Password"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 bg-slate-100 hover:bg-indigo-50 dark:bg-slate-900 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-800 transition-colors shrink-0 cursor-pointer"
                >
                <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                <span className="hidden 2xl:inline">Change Password</span>
              </button>

              {/* Logout button */}
              <button
                onClick={logout}
                title="Sign out"
                className="p-2 rounded-xl text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-transparent hover:border-rose-200 dark:hover:border-rose-800/50 transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

          </div>

        </div>

        {/* Row 2: Dedicated Two-Tier Hero Module Navigation Bar (Desktop & Tablet) */}
        <nav className="hidden md:flex items-stretch justify-between gap-1.5 py-2 border-t border-slate-200/80 dark:border-slate-800/90 overflow-x-auto">
          {permittedModules.includes('consolidated') && (
            <button
              onClick={() => switchModule('consolidated')}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] xl:text-xs font-extrabold tracking-tight transition-all whitespace-nowrap cursor-pointer ${
                activeModule === 'consolidated'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-indigo-400/50'
                  : 'bg-slate-100/90 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-400/50 shadow-2xs'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>{consolidatedLabel}</span>
            </button>
          )}

          {permittedModules.includes('divisions') && (
            <button
              onClick={() => switchModule('divisions')}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] xl:text-xs font-extrabold tracking-tight transition-all whitespace-nowrap cursor-pointer ${
                activeModule === 'divisions'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-indigo-400/50'
                  : 'bg-slate-100/90 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-400/50 shadow-2xs'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>
                {currentUser.role === ROLES.MANAGER
                  ? 'My Division'
                  : currentUser.role === ROLES.CAPTAIN
                  ? 'My Team'
                  : 'Divisions & Teams'}
              </span>
            </button>
          )}

          {permittedModules.includes('l2') && (
            <button
              onClick={() => switchModule('l2')}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] xl:text-xs font-extrabold tracking-tight transition-all whitespace-nowrap cursor-pointer ${
                activeModule === 'l2'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-indigo-400/50'
                  : 'bg-slate-100/90 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-400/50 shadow-2xs'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              <span>L2 Approvals</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold shrink-0 ${
                activeModule === 'l2' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}>
                {(scopedTickets || tickets).length}
              </span>
            </button>
          )}

          {permittedModules.includes('productivity') && (
            <button
              onClick={() => switchModule('productivity')}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] xl:text-xs font-extrabold tracking-tight transition-all whitespace-nowrap cursor-pointer ${
                activeModule === 'productivity'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-indigo-400/50'
                  : 'bg-slate-100/90 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-400/50 shadow-2xs'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" />
              <span>RM Telephony</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold shrink-0 ${
                activeModule === 'productivity' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}>
                {(scopedTelephony || telephony).length}
              </span>
            </button>
          )}

          {permittedModules.includes('qa') && (
            <button
              onClick={() => switchModule('qa')}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] xl:text-xs font-extrabold tracking-tight transition-all whitespace-nowrap cursor-pointer ${
                activeModule === 'qa'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-indigo-400/50'
                  : 'bg-slate-100/90 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-400/50 shadow-2xs'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{currentUser?.role === ROLES.RM ? 'Audited Scorecards' : 'QA Analytics'}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold shrink-0 ${
                activeModule === 'qa' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}>
                {(scopedQaAudits || qaAudits).length}
              </span>
            </button>
          )}

          {permittedModules.includes('users') && (
            <button
              onClick={() => switchModule('users')}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] xl:text-xs font-extrabold tracking-tight transition-all whitespace-nowrap cursor-pointer ${
                activeModule === 'users'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30 ring-1 ring-purple-400/50'
                  : 'bg-slate-100/90 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-purple-400/50 shadow-2xs'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Users & Scope</span>
            </button>
          )}

          {permittedModules.includes('training') && (
            <button
              onClick={() => switchModule('training')}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] xl:text-xs font-extrabold tracking-tight transition-all whitespace-nowrap cursor-pointer ${
                activeModule === 'training'
                  ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-lg shadow-orange-600/30 ring-1 ring-orange-400/50'
                  : 'bg-slate-100/90 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-orange-400/50 shadow-2xs'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>HR &amp; Training</span>
            </button>
          )}
        </nav>

        {/* Mobile Navigation Bar */}
        <div className="md:hidden flex items-center justify-start py-2 border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto space-x-1.5">
          {permittedModules.includes('consolidated') && (
            <button
              onClick={() => switchModule('consolidated')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
                activeModule === 'consolidated' ? 'bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-brand-300' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {consolidatedLabel}
            </button>
          )}
          {permittedModules.includes('divisions') && (
            <button
              onClick={() => switchModule('divisions')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
                activeModule === 'divisions' ? 'bg-indigo-50 text-indigo-700 dark:bg-slate-800 dark:text-indigo-300' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {currentUser.role === ROLES.MANAGER ? 'Division' : currentUser.role === ROLES.CAPTAIN ? 'Pod' : 'Divisions'}
            </button>
          )}
          {permittedModules.includes('l2') && (
            <button
              onClick={() => switchModule('l2')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
                activeModule === 'l2' ? 'bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-brand-300' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              L2
            </button>
          )}
          {permittedModules.includes('productivity') && (
            <button
              onClick={() => switchModule('productivity')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
                activeModule === 'productivity' ? 'bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-brand-300' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Telephony
            </button>
          )}
          {permittedModules.includes('qa') && (
            <button
              onClick={() => switchModule('qa')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
                activeModule === 'qa' ? 'bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-brand-300' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              QA
            </button>
          )}
          {permittedModules.includes('users') && (
            <button
              onClick={() => switchModule('users')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
                activeModule === 'users' ? 'bg-purple-50 text-purple-700 dark:bg-slate-800 dark:text-purple-300' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Users
            </button>
          )}
          {permittedModules.includes('training') && (
            <button
              onClick={() => switchModule('training')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
                activeModule === 'training' ? 'bg-orange-50 text-orange-700 dark:bg-slate-800 dark:text-orange-300' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              HR &amp; Training
            </button>
          )}
        </div>

      </div>

      {/* Self-Service Change Password Modal (Portal to document.body so header backdrop-blur never clips it) */}
      {isPwdModalOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="max-w-md w-full bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5 my-auto">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Change Your Password</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{currentUser.name} • {currentUser.designation || roleConfig.label}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPwdModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              noValidate
              onSubmit={async (e) => {
                e.preventDefault();
                setPwdError('');
                setPwdSuccess('');
                const p1 = newPwd.trim();
                const p2 = confirmPwd.trim();
                if (!curPwd) {
                  setPwdError('Please enter your current password.');
                  return;
                }
                if (p1.length < 6) {
                  setPwdError('New password must be at least 6 characters.');
                  return;
                }
                if (p1 === '123456') {
                  setPwdError('New password cannot be the default password (123456).');
                  return;
                }
                if (p1 !== p2) {
                  setPwdError('New password and confirm password do not match.');
                  return;
                }
                setPwdSaving(true);
                try {
                  await updateUserPassword(currentUser.email, p1, curPwd);
                  setPwdSuccess('Password updated successfully!');
                  setTimeout(() => setIsPwdModalOpen(false), 1200);
                } catch (err) {
                  setPwdError(err?.message || 'Failed to update password.');
                } finally {
                  setPwdSaving(false);
                }
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Current Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    autoFocus
                    value={curPwd}
                    onChange={(e) => setCurPwd(e.target.value)}
                    placeholder="Enter current password"
                    required
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">New Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="Minimum 6 characters"
                    required
                    minLength={6}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Confirm New Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    placeholder="Re-enter new password"
                    required
                    minLength={6}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {pwdError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pwdError}</span>
                </div>
              )}

              {pwdSuccess && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 font-semibold">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{pwdSuccess}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPwdModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwdSaving}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  {pwdSaving ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </header>
  );
}
