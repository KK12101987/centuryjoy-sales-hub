import React, { lazy, Suspense } from 'react';
import { DataProvider, useData } from './context/DataContext';
import Navbar from './components/Common/Navbar';
import LoginPage from './components/Common/LoginPage';
import Watermark from './components/Common/Watermark';
import DevModuleControlModal from './components/Common/DevModuleControlModal';
import ChangeDefaultPasswordModal from './components/Common/ChangeDefaultPasswordModal';
import ErrorBoundary from './components/Common/ErrorBoundary';
import { getPermittedModules } from './utils/auth';

// Route-Based Code Splitting (React.lazy) with Auto-Recovery on Stale Deployment Chunks
function lazyWithRetry(importFn) {
  return lazy(async () => {
    try {
      const mod = await importFn();
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('cj_chunk_reload');
      }
      return mod;
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      const isChunkError =
        msg.includes('dynamically imported module') ||
        msg.includes('loading chunk') ||
        msg.includes('importing a module script failed');
      if (isChunkError && typeof window !== 'undefined') {
        const lastReload = Number(sessionStorage.getItem('cj_chunk_reload') || 0);
        if (Date.now() - lastReload > 15000) {
          sessionStorage.setItem('cj_chunk_reload', String(Date.now()));
          window.location.reload();
          return new Promise(() => {});
        }
      }
      throw err;
    }
  });
}

const ConsolidatedDashboard = lazyWithRetry(() => import('./components/ConsolidatedDashboard/ConsolidatedDashboard'));
const ManagerHub = lazyWithRetry(() => import('./components/ManagerHub/ManagerHub'));
const L2DashboardMain = lazyWithRetry(() => import('./components/L2Dashboard/L2DashboardMain'));
const RMProductivity = lazyWithRetry(() => import('./components/RMProductivity/RMProductivity'));
const QaDashboard = lazyWithRetry(() => import('./components/QaDashboard/QaDashboard'));
const UserManagement = lazyWithRetry(() => import('./components/UserManagement/UserManagement'));
const UploadCenterModal = lazyWithRetry(() => import('./components/Common/UploadCenterModal'));

function ModuleLoadingFallback() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[420px] space-y-4">
      <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
      <div className="text-xs font-bold text-slate-400 font-mono tracking-wider uppercase animate-pulse">
        Loading Module Operations...
      </div>
    </div>
  );
}

function AppContent() {
  const {
    currentUser,
    authBootstrapping,
    activeModule,
    isUploadModalOpen,
    closeUploadModal,
    uploadModalTab,
    effectiveZoom,
    publicModulesConfig,
    isDevModuleModalOpen,
    setIsDevModuleModalOpen,
    cloudError,
  } = useData();

  const permittedModules = currentUser ? getPermittedModules(currentUser, publicModulesConfig) : [];
  const effectiveModule = permittedModules.includes(activeModule) ? activeModule : (permittedModules[0] || null);

  return (
    <div 
      id="app-scale-root"
      style={{ zoom: effectiveZoom }}
      className="min-h-screen w-full bg-slate-50 dark:bg-[#070a12] text-slate-800 dark:text-slate-100 flex flex-col font-['Plus_Jakarta_Sans',sans-serif] transition-colors duration-150"
    >
      {/* Print zoom reset stylesheet */}
      <style>{`
        @media print {
          #app-scale-root, body, html {
            zoom: 1 !important;
          }
        }
      `}</style>

      {/* Viewport Content: Session Restore Loader, Login Page, or Authenticated Dashboard */}
      {authBootstrapping ? (
        <main className="flex-1 w-full flex flex-col items-center justify-center">
          <ModuleLoadingFallback />
        </main>
      ) : !currentUser ? (
        <main className="flex-1 w-full flex flex-col justify-center">
          <LoginPage />
        </main>
      ) : (
        <>
          {/* Global Navigation Header */}
          <Navbar />

          {cloudError && (
            <div className="mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-medium">
              Cloud Synchronization Notice: {cloudError}
            </div>
          )}

          {/* Universal Upload Center Modal */}
          {isUploadModalOpen && (
            <Suspense fallback={null}>
              <UploadCenterModal 
                isOpen={isUploadModalOpen} 
                onClose={closeUploadModal} 
                initialTab={uploadModalTab} 
              />
            </Suspense>
          )}

          {/* Developer Mode: Public Module Release Controller Modal */}
          <DevModuleControlModal
            isOpen={isDevModuleModalOpen}
            onClose={() => setIsDevModuleModalOpen(false)}
          />

          {/* Mandatory Password Change Prompt for Captains and Managers */}
          <ChangeDefaultPasswordModal />

          {/* Main Content Viewport with Suspense Code Splitting */}
          <main className="flex-1 w-full px-4 sm:px-6 py-5">
            <Suspense fallback={<ModuleLoadingFallback />}>
              {!effectiveModule ? (
                <div className="max-w-lg mx-auto mt-12 p-6 rounded-2xl bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Module Access Pending Public Release
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Your assigned modules are not yet enabled in the public release controller for external devices. Please ask the Super Admin to enable your module gate.
                  </p>
                </div>
              ) : (
                <>
                  {effectiveModule === 'l2' && <L2DashboardMain />}
                  {effectiveModule === 'consolidated' && <ConsolidatedDashboard />}
                  {effectiveModule === 'divisions' && <ManagerHub />}
                  {effectiveModule === 'productivity' && <RMProductivity />}
                  {effectiveModule === 'qa' && <QaDashboard />}
                  {effectiveModule === 'users' && <UserManagement />}
                </>
              )}
            </Suspense>
          </main>
        </>
      )}

      {/* Executive Footer - Permanently Mounted Across All Application Lifecycle States */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090d16] py-3.5 text-center text-xs text-slate-500 transition-colors print:hidden shrink-0">
        <div className="w-full px-4 sm:px-6 flex flex-col sm:flex-row justify-between items-center gap-2">
          {/* Left: Enterprise Status */}
          <div className="flex items-center space-x-2 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Century Joy Enterprise System
            </span>
            <span className="text-[10px] text-slate-400 font-mono">v5.0 Unified Release</span>
          </div>

          {/* Center: Author Watermark & DRM Anti-Tamper with 10% baseline opacity */}
          <Watermark />

          {/* Right: Division Classification */}
          <div className="text-[11px] text-slate-400 shrink-0">
            CenturyPly • Financial Reconciliation, Telephony & QA
          </div>
        </div>
      </footer>

    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DataProvider>
        <AppContent />
      </DataProvider>
    </ErrorBoundary>
  );
}
