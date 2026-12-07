'use client';

import React, { useState } from 'react';
import { formatINR } from '@/lib/format';

export interface MonthlyPoint {
  label: string;
  income: number;
  expenses: number;
}

export function MonthlyChart({ data, height = 220 }: { data: MonthlyPoint[]; height?: number }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(1000, ...data.flatMap((d) => [d.income, d.expenses]));

  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-end gap-4 mb-3 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
          Revenue
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-zinc-400 dark:bg-zinc-600" />
          Expenses
        </span>
      </div>

      <div
        className="relative flex items-end gap-2 sm:gap-3 pt-6 pb-2 border-b border-zinc-200 dark:border-zinc-800"
        style={{ height }}
      >
        {data.map((point, idx) => {
          const incPct = Math.max(3, (point.income / maxVal) * 100);
          const expPct = Math.max(3, (point.expenses / maxVal) * 100);
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={point.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="relative flex-1 h-full flex flex-col justify-end items-center group"
            >
              {isHovered && (
                <div className="absolute -top-2 z-20 whitespace-nowrap rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-[11px] shadow-lg">
                  <p className="font-semibold text-zinc-900 dark:text-white">{point.label}</p>
                  <p className="text-indigo-600 dark:text-indigo-400">
                    Rev: {formatINR(point.income)}
                  </p>
                  <p className="text-zinc-500 dark:text-zinc-400">
                    Exp: {formatINR(point.expenses)}
                  </p>
                </div>
              )}

              <div className="w-full h-full flex items-end justify-center gap-1 px-0.5">
                <div
                  style={{ height: `${incPct}%` }}
                  className="w-full max-w-[18px] rounded-t-md bg-gradient-to-t from-indigo-600 to-violet-500 transition-all duration-300 group-hover:brightness-110"
                />
                <div
                  style={{ height: `${expPct}%` }}
                  className="w-full max-w-[18px] rounded-t-md bg-zinc-300 dark:bg-zinc-700 transition-all duration-300 group-hover:bg-zinc-400 dark:group-hover:bg-zinc-600"
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 pt-2">
        {data.map((point) => (
          <div
            key={point.label}
            className="flex-1 text-center text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate"
          >
            {point.label}
          </div>
        ))}
      </div>
    </div>
  );
}
