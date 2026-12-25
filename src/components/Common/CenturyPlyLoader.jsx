import React from 'react';
import CenturyJoyLogo from './CenturyJoyLogo';

export default function CenturyPlyLoader() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[420px] w-full px-4 select-none">
      {/* Option 1: Left-to-Right Color-Fill CENTURY Joy Logo (Light & Dark Adaptive) */}
      <div className="relative inline-block">
        {/* Soft ambient glow in dark mode */}
        <div className="hidden dark:block absolute -inset-4 rounded-full bg-red-600/15 blur-2xl animate-pulse pointer-events-none" />

        {/* Muted / Grayscale Base Layer */}
        <div className="opacity-20 grayscale">
          <CenturyJoyLogo size="xl" showBadge={false} interactive={false} />
        </div>

        {/* Animated Full-Color Left-to-Right Fill Overlay */}
        <div className="absolute inset-0 overflow-hidden whitespace-nowrap cj-logo-fill-ltr">
          <CenturyJoyLogo size="xl" showBadge={false} interactive={false} />
        </div>
      </div>

      {/* Caption */}
      <div className="mt-5 text-[11px] font-extrabold tracking-[0.22em] uppercase text-slate-800 dark:text-slate-300 text-center">
        CENTURYPLY &bull; OPERATIONS SUITE
      </div>
    </div>
  );
}
