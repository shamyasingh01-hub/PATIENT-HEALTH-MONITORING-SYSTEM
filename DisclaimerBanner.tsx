import React from 'react';
import { ShieldAlert } from 'lucide-react';

export const DisclaimerBanner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200 ${className}`}
  >
    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
    <p>
      <span className="font-semibold">Informational Monitoring Notice:</span>{' '}
      Sensor readings, trends, and threshold alerts shown in PulseCare IoT are
      informational only and do not constitute a medical diagnosis or clinical
      advice. Always consult a qualified healthcare professional for medical
      decisions.
    </p>
  </div>
);
