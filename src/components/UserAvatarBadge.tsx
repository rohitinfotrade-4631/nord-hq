'use client';

import React from 'react';

const PALETTE = [
  'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
  'bg-violet-500/20 text-violet-400 border-violet-500/30',
  'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  'bg-amber-500/20 text-amber-400 border-amber-500/30',
  'bg-sky-500/20 text-sky-400 border-sky-500/30',
  'bg-rose-500/20 text-rose-400 border-rose-500/30',
];

function getColorClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function UserAvatarBadge({
  name,
  labelPrefix,
}: {
  name?: string | null;
  labelPrefix?: string;
}) {
  if (!name) return null;
  const color = getColorClass(name);
  const initials = getInitials(name);

  return (
    <span
      title={labelPrefix ? `${labelPrefix}: ${name}` : name}
      className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-300"
    >
      <span
        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold ${color}`}
      >
        {initials}
      </span>
      <span className="truncate max-w-[110px] font-medium">{name}</span>
    </span>
  );
}
