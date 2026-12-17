import React from 'react';
import { FlaskConical, Radio } from 'lucide-react';

export const DataSourceBadge: React.FC<{ isDemo: boolean; compact?: boolean }> = ({
  isDemo,
  compact = false,
}) => {
  if (isDemo) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300">
        <FlaskConical className="h-3 w-3" />
        {compact ? 'DEMO' : 'DEMO DATA'}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-teal-800 dark:border-teal-700/60 dark:bg-teal-950/60 dark:text-teal-300">
      <Radio className="h-3 w-3" />
      {compact ? 'ESP32' : 'LIVE HARDWARE'}
    </span>
  );
};
