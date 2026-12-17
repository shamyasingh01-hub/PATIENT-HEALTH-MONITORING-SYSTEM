import React from 'react';

export const CardSkeleton: React.FC = () => (
  <div className="glass-card animate-pulse p-5">
    <div className="flex items-center justify-between">
      <div className="h-4 w-28 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-8 w-8 rounded-xl bg-slate-200 dark:bg-slate-800" />
    </div>
    <div className="mt-4 h-9 w-24 rounded bg-slate-200 dark:bg-slate-800" />
    <div className="mt-4 h-24 w-full rounded-xl bg-slate-100 dark:bg-slate-800/60" />
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="glass-card animate-pulse overflow-hidden p-5">
    <div className="mb-4 h-6 w-48 rounded bg-slate-200 dark:bg-slate-800" />
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-12 w-full rounded-xl bg-slate-100 dark:bg-slate-800/70" />
      ))}
    </div>
  </div>
);
