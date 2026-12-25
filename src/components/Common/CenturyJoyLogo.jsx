import React from 'react';

/**
 * CenturyJoyLogo Component
 * Renders the authentic Century Joy brand emblem and typography.
 * Automatically adapts its background container and typography contrast 
 * according to the currently active application theme (Light vs Dark).
 *
 * @param {'xs' | 'sm' | 'md' | 'hero' | 'lg' | 'xl'} size - Scale of the logo
 * @param {boolean} showBadge - Whether to enclose inside theme-adaptive container badge
 * @param {string} className - Additional CSS classes for image
 * @param {string} badgeClassName - Additional CSS classes for badge container
 * @param {boolean} interactive - Enables hover transitions and cursor pointer
 * @param {Function} onClick - Optional click handler
 */
export default function CenturyJoyLogo({
  size = 'hero',
  showBadge = true,
  className = '',
  badgeClassName = '',
  interactive = true,
  onClick,
}) {
  const sizeMap = {
    xs: { h: 'h-8', text: 'text-base', px: 'px-2.5' },
    sm: { h: 'h-10', text: 'text-xl', px: 'px-3' },
    md: { h: 'h-12', text: 'text-2xl', px: 'px-3.5' },
    hero: { h: 'h-12 sm:h-14', text: 'text-2xl sm:text-[1.85rem]', px: 'px-3.5 sm:px-4' },
    lg: { h: 'h-16 sm:h-18', text: 'text-3xl sm:text-4xl', px: 'px-4' },
    xl: { h: 'h-20 sm:h-24', text: 'text-4xl sm:text-5xl', px: 'px-5' },
  };

  const currentSize = sizeMap[size] || sizeMap.hero;

  const content = (
    <div
      className={`relative inline-flex items-baseline leading-none select-none shrink-0 ${currentSize.text} ${className}`}
      aria-label="Century Joy"
    >
      <span
        className="font-black tracking-[-0.02em] text-[#e31e24] inline-block"
        style={{
          fontFamily: "'Impact', 'Arial Narrow', 'Oswald', 'Plus Jakarta Sans', sans-serif",
          transform: 'scaleX(0.88)',
          transformOrigin: 'left center',
          marginRight: '-0.06em',
        }}
      >
        CENTURY
      </span>
      <span className="font-bold tracking-[-0.03em] text-slate-950 dark:text-white">
        Joy
      </span>
    </div>
  );

  if (!showBadge) {
    return content;
  }

  // Theme-adaptive background container badge:
  // Light Mode: Subtle white frosted card with slate border and soft elevation
  // Dark Mode: Slate 900/90 dark card with slate 800 border and subtle inner shadow
  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center justify-center ${currentSize.px} py-1.5 rounded-xl transition-all duration-200 shrink-0 ${
        currentSize.h
      } ${
        interactive ? 'cursor-pointer hover:shadow-md hover:border-red-400/50 dark:hover:border-red-500/50 hover:scale-[1.02]' : ''
      } bg-white/95 hover:bg-white dark:bg-slate-900/95 dark:hover:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs ${badgeClassName}`}
      title="Century Joy Enterprise System"
    >
      {content}
    </div>
  );
}
