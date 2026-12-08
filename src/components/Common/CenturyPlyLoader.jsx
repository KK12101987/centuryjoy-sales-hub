import React from 'react';

export default function CenturyPlyLoader({ label = 'Loading Module Operations...' }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[420px] w-full px-4 select-none">
      {/* Rotating CenturyPly Star Emblem */}
      <div className="relative flex items-center justify-center">
        {/* Light Mode (Option 4): soft ping halo */}
        <div
          className="dark:hidden absolute w-24 h-24 rounded-full bg-red-500/10 animate-ping"
          style={{ animationDuration: '2.4s' }}
        />
        {/* Dark Mode (Option 1): minimal red radial glow */}
        <div className="hidden dark:block absolute w-24 h-24 rounded-full bg-red-600/20 blur-xl animate-pulse" />

        <img
          src="/centuryply-logo.png"
          alt="CenturyPly"
          className="w-14 h-14 object-contain cp-spin-slow relative z-10 dark:drop-shadow-[0_0_12px_rgba(227,30,36,0.45)]"
        />
      </div>

      {/* Label */}
      <div className="mt-6 text-[11px] font-extrabold tracking-[0.18em] uppercase text-slate-800 dark:text-slate-300 dark:font-mono text-center">
        <span className="dark:hidden">CenturyPly • Operations Suite</span>
        <span className="hidden dark:inline">{label}</span>
      </div>

      {/* Progress Bar */}
      <div className="mt-3 w-56 h-2 dark:h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full bg-[#e31e24] dark:bg-gradient-to-r dark:from-[#e31e24] dark:via-rose-500 dark:to-amber-400 cp-progress-fill" />
      </div>
    </div>
  );
}
