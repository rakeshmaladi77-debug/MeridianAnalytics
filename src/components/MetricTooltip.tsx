import { Info } from 'lucide-react';
import { useState } from 'react';
import { METRIC_DEFINITIONS } from '../lib/channelMeta';

interface MetricTooltipProps {
  metricKey: keyof typeof METRIC_DEFINITIONS | string;
  customLabel?: string;
  customFormula?: string;
  align?: 'left' | 'right';
}

export function MetricTooltip({
  metricKey,
  customLabel,
  customFormula,
  align = 'left',
}: MetricTooltipProps) {
  const [open, setOpen] = useState(false);
  const def = METRIC_DEFINITIONS[metricKey];
  const label = customLabel ?? def?.label ?? metricKey;
  const formula = customFormula ?? def?.formula ?? '';

  if (!formula) return null;

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`Metric definition: ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="ml-1.5 inline-flex h-4 w-4 items-center justify-center rounded text-slate-500 transition-colors hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute top-full z-40 mt-2 w-64 rounded-lg border border-slate-700 bg-[#0F172A] p-3 text-left text-xs font-normal normal-case tracking-normal text-slate-200 shadow-xl ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <span className="block font-semibold text-slate-100">{label}</span>
          <span className="mt-1 block leading-relaxed text-slate-400">{formula}</span>
        </span>
      )}
    </span>
  );
}
