import React from 'react';
import { NordLogo, NordWordmark } from '@/components/NordLogo';

export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#06070a] text-zinc-50 px-4 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,#000_50%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-80 w-80 rounded-full bg-violet-600/20 blur-3xl animate-pulse"
      />

      <div className="relative flex flex-col items-center space-y-5">
        <div className="drop-shadow-[0_0_30px_rgba(139,92,246,0.45)] animate-pulse">
          <NordLogo size={76} />
        </div>
        <NordWordmark size="lg" showSubtitle />
      </div>
    </div>
  );
}
