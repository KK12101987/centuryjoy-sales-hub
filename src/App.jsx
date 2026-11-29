import React, { lazy, Suspense } from 'react';
import { DataProvider, useData } from './context/DataContext';
import Navbar from './components/Common/Navbar';
import LoginPage from './components/Common/LoginPage';
import Watermark from './components/Common/Watermark';
import UploadCenterModal from './components/Common/UploadCenterModal';
import DevModuleControlModal from './components/Common/DevModuleControlModal';
import ChangeDefaultPasswordModal from './components/Common/ChangeDefaultPasswordModal';
import ErrorBoundary from './components/Common/ErrorBoundary';

// Route-Based Code Splitting (React.lazy) for Optimal Bundle Delivery
const ConsolidatedDashboard = lazy(() => import('./components/ConsolidatedDashboard/ConsolidatedDashboard'));
const ManagerHub = lazy(() => import('./components/ManagerHub/ManagerHub'));
const L2DashboardMain = lazy(() => import('./components/L2Dashboard/L2DashboardMain'));
const RMProductivity = lazy(() => import('./components/RMProductivity/RMProductivity'));
const QaDashboard = lazy(() => import('./components/QaDashboard/QaDashboard'));
const UserManagement = lazy(() => import('./components/UserManagement/UserManagement'));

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
    activeModule, 
    isUploadModalOpen, 
    closeUploadModal, 
    uploadModalTab, 
    effectiveZoom,
    isDevDevice,
    previewPublicMode,
    isDevModuleModalOpen,
    setIsDevModuleModalOpen
  } = useData();

  // Staging / Public Lock Gate: Outside devices (and developer preview mode) can strictly ONLY view L2 Approvals
  const isPublicDeviceLocked = !isDevDevice || previewPublicMode;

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

      {/* Viewport Content: Login Page or Authenticated Dashboard */}
      {!currentUser ? (
        <main className="flex-1 w-full flex flex-col justify-center">
          <LoginPage />
        </main>
      ) : (
        <>
          {/* Global Navigation Header */}
          <Navbar />

          {/* Universal Upload Center Modal */}
          <UploadCenterModal 
            isOpen={isUploadModalOpen} 
            onClose={closeUploadModal} 
            initialTab={uploadModalTab} 
          />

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
              {(isPublicDeviceLocked || activeModule === 'l2') && <L2DashboardMain />}
              {!isPublicDeviceLocked && activeModule === 'consolidated' && <ConsolidatedDashboard />}
              {!isPublicDeviceLocked && activeModule === 'divisions' && <ManagerHub />}
              {!isPublicDeviceLocked && activeModule === 'productivity' && <RMProductivity />}
              {!isPublicDeviceLocked && activeModule === 'qa' && <QaDashboard />}
              {!isPublicDeviceLocked && activeModule === 'users' && <UserManagement />}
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
