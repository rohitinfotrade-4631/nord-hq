import React from 'react';

export function NordLogo({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="NORDHQ Logo"
    >
      <defs>
        <linearGradient id="nordBg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4f46e5" />
          <stop offset="45%" stopColor="#1e1044" />
          <stop offset="100%" stopColor="#6d28d9" />
        </linearGradient>
        <linearGradient id="nordStroke" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#6366f1" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#c084fc" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="nordLetter" x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#d8b4fe" />
        </linearGradient>
        <linearGradient id="nordOrbit" x1="12" y1="46" x2="54" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e9d5ff" />
          <stop offset="50%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#c084fc" />
        </linearGradient>
      </defs>

      {/* Squircle Container */}
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="16"
        fill="url(#nordBg)"
        stroke="url(#nordStroke)"
        strokeWidth="1.75"
      />

      {/* NH Monogram */}
      <path
        d="M17 44V20H22.2L34.5 34.8V20H39.5V44H34.3L22 29.2V44H17Z"
        fill="url(#nordLetter)"
      />
      <path d="M41.5 20H46.5V44H41.5V20Z" fill="url(#nordLetter)" />
      <path d="M35 30H46.5V34.2H35V30Z" fill="url(#nordLetter)" />

      {/* Orbital Swoop */}
      <path
        d="M11 40.5C15.5 46.5 31 44.5 42.5 34.5C52 26.2 54.5 18.5 50 15.5C47.5 13.8 43 14.5 38.5 17"
        stroke="url(#nordOrbit)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NordWordmark({
  size = 'md',
  showSubtitle = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}) {
  const textClass =
    size === 'lg'
      ? 'text-3xl sm:text-4xl tracking-[0.14em]'
      : size === 'md'
      ? 'text-xl tracking-[0.14em]'
      : 'text-sm tracking-[0.14em]';

  return (
    <div className="flex flex-col items-center text-center">
      <span className={`font-extrabold leading-none ${textClass}`}>
        <span className="text-zinc-950 dark:text-white">NORD</span>
        <span className="text-violet-500">HQ</span>
      </span>
      {showSubtitle && (
        <div className="mt-2.5 flex items-center gap-3">
          <span className="h-px w-8 sm:w-12 bg-gradient-to-r from-transparent to-violet-500/80" />
          <span className="text-[11px] sm:text-xs font-medium tracking-[0.16em] text-zinc-400">
            Private Business Operating System
          </span>
          <span className="h-px w-8 sm:w-12 bg-gradient-to-l from-transparent to-violet-500/80" />
        </div>
      )}
    </div>
  );
}
