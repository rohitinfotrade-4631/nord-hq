import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'violet' | 'zinc';
}

const ACCENT_CLASSES = {
  indigo: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  zinc: 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'indigo',
}: StatCardProps) {
  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-5 shadow-xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white truncate">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 truncate">{subtitle}</p>
          )}
        </div>
        <div className={`rounded-xl p-2.5 shrink-0 ${ACCENT_CLASSES[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
