'use client';

import { useEffect } from 'react';

export function ShimmerClickFeedback() {
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled) return;

      btn.classList.remove('is-shimmering');
      // Force reflow so rapid consecutive taps re-trigger the shimmer
      void btn.offsetWidth;
      btn.classList.add('is-shimmering');
      window.setTimeout(() => {
        btn.classList.remove('is-shimmering');
      }, 650);
    };

    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, []);

  return null;
}
