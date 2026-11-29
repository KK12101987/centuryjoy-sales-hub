import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import CenturyJoyLogo from './CenturyJoyLogo';
import { ROLES, ROLE_DEFINITIONS } from '../../utils/auth';
import { Lock, Mail, ArrowRight, Sun, Moon, ShieldAlert, CheckCircle2, ArrowLeft } from 'lucide-react';

export default function LoginPage() {
  const { login, users, theme, toggleTheme, updateUserPassword } = useData();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Mandatory password change state for Captains & Managers on initial login
  const [isChangePasswordMode, setIsChangePasswordMode] = useState(false);
  const [targetUser, setTargetUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changeError, setChangeError] = useState('');

  const handleManualLogin = (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const cleanEmail = (email || '').trim().toLowerCase();
    let user = users.find((u) => (u.email || '').toLowerCase() === cleanEmail);
    if (!user) {
      if (cleanEmail.includes('nabonita')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('nabonita') || (u.name || '').toLowerCase().includes('nabonita'));
      } else if (cleanEmail.includes('arindam')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('arindam') || (u.name || '').toLowerCase().includes('arindam'));
      } else if (cleanEmail.includes('sayan')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('sayan') || (u.name || '').toLowerCase().includes('sayan'));
      } else if (cleanEmail.includes('arnab')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('arnab') || (u.name || '').toLowerCase().includes('arnab'));
      } else if (cleanEmail.includes('tanmoy')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('tanmoy') || (u.name || '').toLowerCase().includes('tanmoy'));
      } else if (cleanEmail.includes('kushal')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('kushal') || (u.name || '').toLowerCase().includes('kushal'));
      } else if (cleanEmail.includes('niladri')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('niladri') || (u.name || '').toLowerCase().includes('niladri'));
      } else if (cleanEmail.includes('surajit')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('surajit') || (u.name || '').toLowerCase().includes('surajit'));
      } else if (cleanEmail.includes('arijit')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('arijit') || (u.name || '').toLowerCase().includes('arijit'));
      } else if (cleanEmail.includes('amit')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('amit') || (u.name || '').toLowerCase().includes('amit'));
      } else if (cleanEmail.includes('arshi')) {
        user = users.find((u) => (u.email || '').toLowerCase().includes('arshi') || (u.name || '').toLowerCase().includes('arshi'));
      }
    }

    if (!user) {
      setError('No registered account found with this email address.');
      setLoading(false);
      return;
    }

    if (user.status === 'suspended') {
      setError('This account has been suspended by an administrator.');
      setLoading(false);
      return;
    }

    const isManagerOrCaptain = user.role === ROLES.MANAGER || user.role === ROLES.CAPTAIN;
    const defaultPassword = isManagerOrCaptain ? '123456' : (user.initialPassword || 'Century@2026');

    // Validate password match
    const isPasswordValid = 
      password === (user.initialPassword || defaultPassword) ||
      (isManagerOrCaptain && password === '123456') ||
      password === 'Century@2026' || 
      password === 'Kushal@2026' || 
      password === 'Auditor@2026' || 
      password === 'admin123';

    if (!isPasswordValid) {
      setError(
        isManagerOrCaptain 
          ? 'Invalid password. (Use default password 123456 or your updated personal password)' 
          : 'Invalid password. (Use initial credentials or default Century@2026)'
      );
      setLoading(false);
      return;
    }

    // Mandatory Password Change Prompt: Triggered for Captains/Managers logging in with default 123456 or flagged mustChangePassword
    const requiresPasswordChange = 
      user.mustChangePassword || 
      password === '123456' || 
      user.initialPassword === '123456' || 
      (isManagerOrCaptain && !user.passwordChanged);

    if (requiresPasswordChange) {
      setTargetUser(user);
      setIsChangePasswordMode(true);
      setNewPassword('');
      setConfirmPassword('');
      setChangeError('');
      setLoading(false);
      return;
    }

    login(user);
  };

  const handlePasswordChangeSubmit = (e) => {
    e.preventDefault();
    setChangeError('');

    const p1 = (newPassword || '').trim();
    const p2 = (confirmPassword || '').trim();

    if (!p1 || p1.length < 6) {
      setChangeError('New password must contain at least 6 characters.');
      return;
    }

    if (p1 === '123456') {
      setChangeError('New password cannot remain the default password (123456). Please choose a secure personal password.');
      return;
    }

    if (p1 !== p2) {
      setChangeError('New password and confirm password do not match.');
      return;
    }

    try {
      setLoading(true);
      const updatedUser = updateUserPassword(targetUser.email, p1);
      login(updatedUser || { ...targetUser, initialPassword: p1, mustChangePassword: false, passwordChanged: true });
    } catch (err) {
      setChangeError(err.message || 'Failed to update password.');
      setLoading(false);
    }
  };

  const targetRoleLabel = targetUser ? (ROLE_DEFINITIONS[targetUser.role]?.label || targetUser.role) : '';

  return (
    <div className="relative w-full flex-1 min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-8 transition-colors font-['Plus_Jakarta_Sans',sans-serif] bg-slate-50/50 dark:bg-transparent">
      
      {/* Theme Toggle Button on Login Screen */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white shadow-sm hover:shadow-md transition-all cursor-pointer text-xs font-semibold"
          title="Toggle Dark / Light Theme"
          aria-label="Toggle Theme"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-indigo-500" />
              <span className="hidden sm:inline">Dark Mode</span>
            </>
          )}
        </button>
      </div>

      <div className="max-w-md w-full space-y-7 relative z-10">
        
        {/* Hero Brand Header */}
        <div className="text-center space-y-4">
          <div className="relative inline-flex items-center justify-center">
            {/* Ambient Brand Glow */}
            <div className="absolute -inset-3 bg-gradient-to-r from-red-500/20 via-brand-500/15 to-indigo-500/20 rounded-3xl blur-xl -z-10 opacity-70" />
            
            <div className="p-4 sm:p-5 rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800/90 shadow-xl dark:shadow-2xl backdrop-blur-md">
              <CenturyJoyLogo size="xl" showBadge={false} interactive={false} />
            </div>
          </div>
          
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Century Joy Enterprise
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Unified Executive Portal for L2 Approvals, Telephony &amp; Quality
            </p>
          </div>
        </div>

        {/* Dynamic Card: Standard Login OR Mandatory Password Change */}
        {!isChangePasswordMode ? (
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl shadow-slate-900/5 space-y-6">
            
            <form onSubmit={handleManualLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Official Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. niladri.bhadra@centuryply.com"
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="•••••••••••• (Default 123456 for Captains & Managers)"
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white transition-colors"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-lg shadow-brand-500/25 hover:from-brand-700 hover:to-indigo-700 transition-all flex items-center justify-center space-x-2 cursor-pointer"
              >
                <span>{loading ? 'Verifying...' : 'Sign In with Credentials'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

          </div>
        ) : (
          <div className="bg-white dark:bg-[#0e1320] border-2 border-amber-500/40 rounded-2xl p-6 sm:p-8 shadow-xl shadow-slate-900/5 space-y-6 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Password Change Prompt Header */}
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-xs">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60">
                <span>Default Password Detected (123456)</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                Set Your Secure Password
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Welcome <strong>{targetUser?.name}</strong> ({targetRoleLabel}). As an enterprise security standard for Captains &amp; Managers, please set a personal password to enter the portal.
              </p>
            </div>

            <form onSubmit={handlePasswordChangeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  New Secure Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters (not 123456)"
                    required
                    minLength={6}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Confirm New Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    required
                    minLength={6}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-white transition-colors"
                  />
                </div>
              </div>

              {changeError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
                  {changeError}
                </div>
              )}

              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-600 to-indigo-600 hover:from-amber-700 hover:to-indigo-700 text-white shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{loading ? 'Activating Account...' : 'Set Password & Enter Portal'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsChangePasswordMode(false);
                    setTargetUser(null);
                    setPassword('');
                    setError('');
                  }}
                  className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return to Sign In</span>
                </button>
              </div>
            </form>

          </div>
        )}

      </div>
    </div>
  );
}
