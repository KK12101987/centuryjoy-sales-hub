import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { ROLES, ROLE_DEFINITIONS } from '../../utils/auth';
import { ShieldAlert, Lock, CheckCircle2, AlertCircle, LogOut } from 'lucide-react';

export default function ChangeDefaultPasswordModal() {
  const { currentUser, updateUserPassword, logout } = useData();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Determine if this user is a Captain, Manager, RM, or HR Trainer requiring mandatory password update
  const isManagerOrCaptain =
    currentUser && (currentUser.role === ROLES.MANAGER || currentUser.role === ROLES.CAPTAIN || currentUser.role === ROLES.RM || currentUser.role === ROLES.HR_TRAINER);

  const shouldPrompt =
    isManagerOrCaptain &&
    (currentUser.mustChangePassword || !currentUser.passwordChanged);

  if (!shouldPrompt) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const p1 = (newPassword || '').trim();
    const p2 = (confirmPassword || '').trim();

    if (!p1 || p1.length < 6) {
      setError('New password must contain at least 6 characters.');
      return;
    }

    if (p1 === '123456') {
      setError('New password cannot remain the default password (123456). Please choose a secure personal password.');
      return;
    }

    if (p1 !== p2) {
      setError('New password and confirm password do not match.');
      return;
    }

    setLoading(true);
    try {
      await updateUserPassword(currentUser.email, p1);
    } catch (err) {
      setError(err.message || 'Failed to update password.');
      setLoading(false);
    }
  };

  const roleLabel = ROLE_DEFINITIONS[currentUser?.role]?.label || 'Pod Captain / Manager';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="max-w-md w-full bg-white dark:bg-[#0e1320] border-2 border-amber-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
        
        {/* Header Icon & Title */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-sm">
            <ShieldAlert className="w-7 h-7" />
          </div>
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60">
            <span>Mandatory Security Update</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Set Your Secure Password
          </h2>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Welcome <strong>{currentUser?.name}</strong> ({roleLabel}). Default password (<code className="font-mono text-amber-600 dark:text-amber-400 font-bold">123456</code>) detected. 
            For enterprise governance, please set a personal password to access your dashboard.
          </p>
        </div>

        {/* Change Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
              New Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters (not 123456)"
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

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 space-y-2.5">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-600 to-indigo-600 hover:from-amber-700 hover:to-indigo-700 text-white shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center space-x-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Saving New Password...' : 'Save Password & Continue'}</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out and Log In Later</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
