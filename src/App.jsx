import React, { lazy, Suspense, useEffect, useState } from 'react';
import { DataProvider, useData } from './context/DataContext';
import Navbar from './components/Common/Navbar';
import Sidebar from './components/Common/Sidebar';
import LoginPage from './components/Common/LoginPage';
import DevModuleControlModal from './components/Common/DevModuleControlModal';
import ChangeDefaultPasswordModal from './components/Common/ChangeDefaultPasswordModal';
import ErrorBoundary from './components/Common/ErrorBoundary';
import CenturyPlyLoader from './components/Common/CenturyPlyLoader';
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
const TrainingDashboard = lazyWithRetry(() => import('./components/Training/TrainingDashboard'));

function ModuleLoadingFallback() {
  return <CenturyPlyLoader />;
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

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const permittedModules = currentUser ? getPermittedModules(currentUser, publicModulesConfig) : [];
  const effectiveModule = permittedModules.includes(activeModule) ? activeModule : (permittedModules[0] || null);

  // Option A: Compensated Adaptive Font Scaling when Screen Adaptation zoom < 100%
  useEffect(() => {
    const z = Number(effectiveZoom) || 1;
    const basePx = z < 1 ? Math.min(19.2, 16 / Math.max(0.75, z)) : 16;
    document.documentElement.style.fontSize = `${basePx.toFixed(2)}px`;
    return () => {
      document.documentElement.style.fontSize = '';
    };
  }, [effectiveZoom]);

  // Reset scroll position to top whenever the user switches primary modules
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [effectiveModule]);

  // Close mobile sidebar drawer on logout or user session change
  useEffect(() => {
    if (!currentUser) {
      setMobileSidebarOpen(false);
    }
  }, [currentUser]);

  return (
    <div 
      id="app-scale-root"
      style={{
        zoom: effectiveZoom,
        // Compensate min-height under CSS zoom (<1) so 100vh * zoom still reaches the viewport bottom edge
        minHeight: effectiveZoom && effectiveZoom !== 1 ? `${(100 / effectiveZoom).toFixed(2)}vh` : undefined,
      }}
      className="min-h-screen w-full bg-slate-50 dark:bg-[#070a12] text-slate-800 dark:text-slate-100 flex flex-col font-['Plus_Jakarta_Sans',sans-serif] transition-colors duration-150"
    >
      {/* Print zoom & font reset stylesheet */}
      <style>{`
        @media print {
          #app-scale-root, body, html {
            zoom: 1 !important;
            min-height: auto !important;
          }
          html {
            font-size: 16px !important;
          }
        }
      `}</style>

      {/* Viewport Content: Session Restore Loader, Login Page, or Authenticated Dashboard */}
      {authBootstrapping ? (
        <main className="flex-1 w-full flex flex-col items-center justify-center">
          <ModuleLoadingFallback />
        </main>
      ) : !currentUser ? (
        <main className="flex-1 w-full flex flex-col">
          <LoginPage />
        </main>
      ) : (
        <>
          {/* Global Navigation Header */}
          <Navbar onOpenMobileMenu={() => setMobileSidebarOpen(true)} />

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

          {/* Authenticated Shell Body: Persistent Sidebar + Scrollable Main Content Viewport */}
          <div className="flex flex-1 min-w-0">
            <Sidebar
              mobileOpen={mobileSidebarOpen}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />

            {/* Main Content Viewport with Suspense Code Splitting */}
            <main className="flex-1 min-w-0 px-4 sm:px-6 py-5">
              {cloudError && (
                <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-medium">
                  Cloud Synchronization Notice: {cloudError}
                </div>
              )}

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
                    {effectiveModule === 'training' && <TrainingDashboard />}
                  </>
                )}
              </Suspense>
            </main>
          </div>
        </>
      )}

      {/* Standard Enterprise Copyright Footer - Permanently Mounted Across All Application Lifecycle States */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090d16] py-3.5 text-xs text-slate-500 dark:text-slate-400 transition-colors print:hidden shrink-0">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p>© {new Date().getFullYear()} CenturyPly (Century Plyboards (India) Ltd.) • CenturyJoy Sales Hub. All rights reserved.</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">Executive Operations, Telephony &amp; Quality Portal</p>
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