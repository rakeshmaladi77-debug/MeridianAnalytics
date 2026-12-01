import { useMemo, useState } from 'react';
import type { CurrencyCode } from '../types/analytics';
import type { DailySeriesPoint } from '../lib/analyticsEngine';
import { formatCurrency } from '../lib/channelMeta';

interface DualAxisTrendChartProps {
  series: DailySeriesPoint[];
  currency: CurrencyCode;
  fxRates: Record<CurrencyCode, number>;
  pinnedDate: string | null;
  onSelectDate: (date: string | null) => void;
}

export function DualAxisTrendChart({
  series,
  currency,
  fxRates,
  pinnedDate,
  onSelectDate,
}: DualAxisTrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [chartMode, setChartMode] = useState<'spend_revenue' | 'cpa_roas'>('spend_revenue');

  const visibleSeries = useMemo(() => {
    if (series.length <= 45) return series;
    const step = Math.ceil(series.length / 40);
    return series.filter(
      (_, idx) => idx % step === 0 || idx === series.length - 1 || Boolean(series[idx].anomalyNote)
    );
  }, [series]);

  const firstAnomaly = useMemo(
    () => visibleSeries.find((d) => Boolean(d.anomalyNote)),
    [visibleSeries]
  );

  const width = 820;
  const height = 276;
  const pad = { top: 20, right: 62, bottom: 34, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { leftMax, rightMax, leftTicks, rightTicks } = useMemo(() => {
    if (visibleSeries.length === 0) {
      return { leftMax: 100, rightMax: 100, leftTicks: [0, 50, 100], rightTicks: [0, 50, 100] };
    }
    const lMaxRaw =
      chartMode === 'spend_revenue'
        ? Math.max(...visibleSeries.map((d) => d.spendUsd), 100)
        : Math.max(...visibleSeries.map((d) => d.cpaUsd), 20);
    const rMaxRaw =
      chartMode === 'spend_revenue'
        ? Math.max(...visibleSeries.map((d) => d.revenueUsd), 200)
        : Math.max(...visibleSeries.map((d) => d.roas), 2);

    const lMax = lMaxRaw * 1.18;
    const rMax = rMaxRaw * 1.15;
    return {
      leftMax: lMax,
      rightMax: rMax,
      leftTicks: [0, lMax * 0.5, lMax],
      rightTicks: [0, rMax * 0.5, rMax],
    };
  }, [visibleSeries, chartMode]);

  if (visibleSeries.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-slate-800/80 bg-[#0F172A] text-sm text-slate-400">
        No daily time-series data matches the current filters.
      </div>
    );
  }

  const xAt = (idx: number) => {
    if (visibleSeries.length === 1) return pad.left + plotW / 2;
    return pad.left + (idx / (visibleSeries.length - 1)) * plotW;
  };
  const yLeft = (val: number) => pad.top + plotH - (val / leftMax) * plotH;
  const yRight = (val: number) => pad.top + plotH - (val / rightMax) * plotH;

  const linePath = visibleSeries
    .map((d, i) => {
      const x = xAt(i);
      const y = yRight(chartMode === 'spend_revenue' ? d.revenueUsd : d.roas);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPath = `${linePath} L ${xAt(visibleSeries.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${xAt(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const barWidth = Math.max(4, Math.min(18, plotW / visibleSeries.length - 4));
  const activePoint =
    hoverIdx !== null
      ? visibleSeries[hoverIdx]
      : pinnedDate
        ? visibleSeries.find((p) => p.date === pinnedDate) ?? null
        : visibleSeries[visibleSeries.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
          {chartMode === 'spend_revenue' ? (
            <>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-500/80" />
                <span>Ad Spend (Bars)</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-emerald-400" />
                <span>Attributed Revenue (Line)</span>
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/80" />
                <span>Blended CPA (Bars)</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-teal-400" />
                <span>Blended ROAS (Line)</span>
              </span>
            </>
          )}
          {firstAnomaly && pinnedDate !== firstAnomaly.date && (
            <button
              type="button"
              onClick={() => onSelectDate(firstAnomaly.date)}
              className="text-xs font-medium text-amber-400 hover:text-amber-300 underline decoration-amber-500/40 underline-offset-4"
            >
              Inspect {firstAnomaly.date} spike
            </button>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1120] p-0.5">
          <button
            type="button"
            onClick={() => setChartMode('spend_revenue')}
            className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              chartMode === 'spend_revenue'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Spend vs. Revenue
          </button>
          <button
            type="button"
            onClick={() => setChartMode('cpa_roas')}
            className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              chartMode === 'cpa_roas'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            CPA vs. ROAS Diagnostics
          </button>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-64 w-full select-none overflow-visible sm:h-72"
          role="img"
          aria-label="Multi-channel daily performance trend chart"
        >
          <defs>
            <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={chartMode === 'spend_revenue' ? '#10B981' : '#14B8A6'}
                stopOpacity="0.22"
              />
              <stop
                offset="100%"
                stopColor={chartMode === 'spend_revenue' ? '#10B981' : '#14B8A6'}
                stopOpacity="0.0"
              />
            </linearGradient>
          </defs>

          {/* Horizontal gridlines */}
          {leftTicks.map((tick, idx) => {
            const y = yLeft(tick);
            const rightTick = rightTicks[idx];
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="#1E293B"
                  strokeDasharray={idx === 0 ? undefined : '3 3'}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {formatCurrency(tick, currency, fxRates, true)}
                </text>
                <text
                  x={width - pad.right + 8}
                  y={y + 4}
                  textAnchor="start"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {chartMode === 'spend_revenue'
                    ? formatCurrency(rightTick, currency, fxRates, true)
                    : `${rightTick.toFixed(1)}x`}
                </text>
              </g>
            );
          })}

          {/* Vertical hover guide line */}
          {hoverIdx !== null && (
            <line
              x1={xAt(hoverIdx)}
              y1={pad.top}
              x2={xAt(hoverIdx)}
              y2={pad.top + plotH}
              stroke="#475569"
              strokeDasharray="2 2"
            />
          )}

          {/* Area under line */}
          <path d={areaPath} fill="url(#revAreaGrad)" />

          {/* Bars */}
          {visibleSeries.map((d, i) => {
            const x = xAt(i) - barWidth / 2;
            const val = chartMode === 'spend_revenue' ? d.spendUsd : d.cpaUsd;
            const y = yLeft(val);
            const h = Math.max(2, pad.top + plotH - y);
            const isPinned = pinnedDate === d.date;
            const isHovered = hoverIdx === i;
            const isAnomaly = Boolean(d.anomalyNote);

            return (
              <rect
                key={d.date}
                x={x}
                y={y}
                width={barWidth}
                height={h}
                rx={2}
                fill={
                  isPinned
                    ? '#F59E0B'
                    : isAnomaly
                      ? '#EF4444'
                      : chartMode === 'spend_revenue'
                        ? '#3B82F6'
                        : '#F59E0B'
                }
                opacity={isHovered || isPinned ? 0.95 : isAnomaly ? 0.85 : 0.45}
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => onSelectDate(isPinned ? null : d.date)}
              />
            );
          })}

          {/* Primary line */}
          <path
            d={linePath}
            fill="none"
            stroke={chartMode === 'spend_revenue' ? '#10B981' : '#14B8A6'}
            strokeWidth={2.25}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Interactive nodes + anomaly markers */}
          {visibleSeries.map((d, i) => {
            const cx = xAt(i);
            const cy = yRight(chartMode === 'spend_revenue' ? d.revenueUsd : d.roas);
            const isPinned = pinnedDate === d.date;
            const isHovered = hoverIdx === i;
            const isAnomaly = Boolean(d.anomalyNote);

            return (
              <g
                key={`pt-${d.date}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => onSelectDate(isPinned ? null : d.date)}
              >
                <circle cx={cx} cy={cy} r={10} fill="transparent" />
                {(isHovered || isPinned || isAnomaly) && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isPinned ? 5.5 : isAnomaly ? 4.5 : 4}
                    fill={isPinned ? '#F59E0B' : isAnomaly ? '#EF4444' : '#10B981'}
                    stroke="#0F172A"
                    strokeWidth={1.5}
                  />
                )}
              </g>
            );
          })}

          {/* X-axis labels */}
          {visibleSeries.map((d, i) => {
            const labelEvery = Math.max(1, Math.floor(visibleSeries.length / 6));
            if (i % labelEvery !== 0 && i !== visibleSeries.length - 1) return null;
            return (
              <text
                key={`lbl-${d.date}`}
                x={xAt(i)}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {d.date.slice(5)}
              </text>
            );
          })}
        </svg>

        {/* Persistent summary / hover readout strip so numbers are always visible */}
        {activePoint && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono font-semibold text-slate-100">
                {hoverIdx !== null ? activePoint.date : pinnedDate ? `Pinned ${activePoint.date}` : `Latest (${activePoint.date})`}
              </span>
              {activePoint.anomalyNote && (
                <span className="text-amber-400">· {activePoint.anomalyNote}</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-300">
              <span>Spend: {formatCurrency(activePoint.spendUsd, currency, fxRates, true)}</span>
              <span>Rev: {formatCurrency(activePoint.revenueUsd, currency, fxRates, true)}</span>
              <span>CPA: {formatCurrency(activePoint.cpaUsd, currency, fxRates)}</span>
              <span>ROAS: {activePoint.roas.toFixed(2)}x</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
