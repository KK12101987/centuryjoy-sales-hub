import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../../context/DataContext';
import { ROLES, getPermittedModules } from '../../utils/auth';
import {
  LayoutDashboard,
  Layers,
  CreditCard,
  PhoneCall,
  CheckCircle2,
  Users,
  GraduationCap,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'century_sidebar_collapsed_v1';

export default function Sidebar({ mobileOpen = false, onCloseMobile }) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const {
    currentUser,
    activeModule,
    switchModule,
    publicModulesConfig,
    tickets,
    scopedTickets,
    telephony,
    scopedTelephony,
    qaAudits,
    scopedQaAudits,
  } = useData();

  // Persist desktop sidebar collapse preference across reloads
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage quota / privacy mode failures
    }
  }, [collapsed]);

  // Allow Escape key to close the mobile navigation drawer
  useEffect(() => {
    if (!mobileOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onCloseMobile?.();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  if (!currentUser) return null;

  const permittedModules = getPermittedModules(currentUser, publicModulesConfig);
  // Align active indicator with AppContent's fallback resolution when activeModule is unpermitted
  const effectiveModule = permittedModules.includes(activeModule) ? activeModule : (permittedModules[0] || null);

  // Canonical module registry filtered strictly by RBAC + device release gates
  const navItems = [
    {
      key: 'consolidated',
      label: 'Command Center',
      icon: LayoutDashboard,
      activeClasses: 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-600/25 ring-1 ring-indigo-400/50',
      badgeActiveClasses: 'bg-white/20 text-white',
    },
    {
      key: 'divisions',
      label:
        currentUser.role === ROLES.MANAGER
          ? 'My Division'
          : currentUser.role === ROLES.CAPTAIN
          ? 'My Team'
          : 'Divisions & Teams',
      icon: Layers,
      activeClasses: 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-600/25 ring-1 ring-indigo-400/50',
      badgeActiveClasses: 'bg-white/20 text-white',
    },
    {
      key: 'l2',
      label: 'L2 Approvals',
      icon: CreditCard,
      count: (scopedTickets || tickets).length,
      activeClasses: 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-600/25 ring-1 ring-indigo-400/50',
      badgeActiveClasses: 'bg-white/20 text-white',
    },
    {
      key: 'productivity',
      label: 'RM Telephony',
      icon: PhoneCall,
      count: (scopedTelephony || telephony).length,
      activeClasses: 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-600/25 ring-1 ring-indigo-400/50',
      badgeActiveClasses: 'bg-white/20 text-white',
    },
    {
      key: 'qa',
      label: currentUser.role === ROLES.RM ? 'Audited Scorecards' : 'QA Analytics',
      icon: CheckCircle2,
      count: (scopedQaAudits || qaAudits).length,
      activeClasses: 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-600/25 ring-1 ring-indigo-400/50',
      badgeActiveClasses: 'bg-white/20 text-white',
    },
    {
      key: 'users',
      label: 'Users & Scope',
      icon: Users,
      activeClasses: 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/25 ring-1 ring-purple-400/50',
      badgeActiveClasses: 'bg-white/20 text-white',
    },
    {
      key: 'training',
      label: 'HR & Training',
      icon: GraduationCap,
      activeClasses: 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md shadow-orange-600/25 ring-1 ring-orange-400/50',
      badgeActiveClasses: 'bg-white/20 text-white',
    },
  ].filter((item) => permittedModules.includes(item.key));

  const handleSelectModule = (moduleKey, closeAfter = false) => {
    switchModule(moduleKey);
    if (closeAfter) {
      onCloseMobile?.();
    }
  };

  const renderNavButtons = (isCollapsed, closeAfterSelect = false) => (
    <nav className="flex flex-col gap-1.5">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = effectiveModule === item.key;
        const hasCount = typeof item.count === 'number';
        return (
          <button
            key={item.key}
            type="button"
            data-module={item.key}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            title={isCollapsed ? item.label : undefined}
            onClick={() => handleSelectModule(item.key, closeAfterSelect)}
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center px-2.5' : 'justify-between px-3'
            } py-2.5 rounded-xl text-xs font-extrabold tracking-tight transition-all cursor-pointer ${
              isActive
                ? item.activeClasses
                : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white bg-slate-100/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/50 shadow-sm'
            }`}
          >
            <span className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
              <Icon className="w-4 h-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!isCollapsed && hasCount && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold shrink-0 ${
                  isActive
                    ? item.badgeActiveClasses
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Persistent Collapsible Sidebar (stretches naturally inside flex body without 100vh assumptions under CSS zoom) */}
      <aside
        aria-label="Primary Navigation"
        className={`hidden md:flex flex-col shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#090d16]/95 transition-all duration-200 print:hidden ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="sticky top-14 flex flex-col gap-3 p-3">
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between px-1'}`}>
            {!collapsed && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Modules
              </span>
            )}
            <button
              type="button"
              data-testid="sidebar-collapse-toggle"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          {renderNavButtons(collapsed, false)}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer rendered via Portal to document.body so #app-scale-root zoom and Navbar backdrop-blur never clip fixed positioning */}
      {mobileOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100] md:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => onCloseMobile?.()}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile Navigation"
            className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-[#090d16] border-r border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col p-4 gap-4 overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Navigation
                </span>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                  {currentUser.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onCloseMobile?.()}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderNavButtons(false, true)}
          </aside>
        </div>,
        document.body
      )}
    </>
  );
}
