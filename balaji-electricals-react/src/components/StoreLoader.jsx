import React, { useEffect, useState } from 'react';
import BalajiLogo from './BalajiLogo';

/**
 * Full-screen branded loader displayed on first page load while the catalogue
 * and store status load (gracefully handles cloud server cold starts).
 */
export function FullScreenLoader() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  let statusText = 'Preparing live catalogue & store availability…';
  if (elapsed >= 15) {
    statusText = 'Waking up cloud server (first visit can take up to 50s). Almost ready!';
  } else if (elapsed >= 4) {
    statusText = 'Connecting to Balaji Electricals server…';
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[80] bg-slate-950 flex flex-col items-center justify-center p-6 text-center print:hidden"
    >
      {/* Subtle radial spotlight behind emblem */}
      <div className="relative flex items-center justify-center mb-7">
        <div className="absolute w-36 h-36 rounded-full bg-red-600/20 blur-2xl pointer-events-none" />
        <div className="w-24 h-24 rounded-full border-[3px] border-slate-800/90 border-t-red-500 border-r-red-500/40 animate-spin" />
        <div className="absolute flex items-center justify-center">
          <BalajiLogo
            size="xl"
            shape="circle"
            className="!bg-white !border-white/80 shadow-[0_0_24px_rgba(220,38,38,0.25)]"
          />
        </div>
      </div>

      {/* Brand Identity */}
      <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
        Balaji Electricals
      </h2>
      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-red-400/90 mt-1.5">
        Kalangani • Namakkal
      </p>

      {/* Sleek indeterminate progress track */}
      <div className="w-48 h-1 bg-slate-800/90 rounded-full overflow-hidden mt-6 mb-3">
        <div className="h-full w-1/2 bg-gradient-to-r from-red-600 via-amber-400 to-red-600 animate-balaji-progress rounded-full" />
      </div>

      <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
        {statusText}
      </p>

      {elapsed >= 4 && (
        <div className="mt-4 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-[11px] font-mono text-slate-400">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
          <span>{elapsed}s</span>
        </div>
      )}
    </div>
  );
}

/**
 * Slim indeterminate progress bar pinned to the top edge of the viewport
 * whenever background API calls (filter, quote, checkout, admin) are active.
 */
export function TopProgressBar({ active }) {
  if (!active) return null;
  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[90] h-1 bg-red-100/40 overflow-hidden print:hidden"
    >
      <div className="h-full w-1/2 bg-gradient-to-r from-red-600 via-amber-500 to-red-600 animate-balaji-progress rounded-full" />
    </div>
  );
}

/**
 * Animated skeleton grid shown in place of product cards while searching or filtering.
 */
export function ProductGridSkeleton({ count = 12 }) {
  return (
    <div
      role="status"
      aria-label="Loading products"
      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between animate-pulse"
        >
          <div>
            <div className="h-48 bg-slate-200" />
            <div className="p-4 space-y-2.5">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-4 w-full bg-slate-200 rounded" />
              <div className="h-4 w-3/4 bg-slate-200 rounded" />
              <div className="h-3 w-1/2 bg-slate-100 rounded" />
            </div>
          </div>
          <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-2">
            <div className="h-5 w-28 bg-slate-200 rounded" />
            <div className="h-9 w-full bg-slate-200 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
