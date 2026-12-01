import {
  AlertTriangle,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Download,
  Sparkles,
  X,
} from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import type {
  AttributionModel,
  AttributionWindow,
  CreativeAsset,
  CurrencyCode,
  DailyMetricRow,
} from '../types/analytics';
import { aggregateKpis, buildPaidHierarchy, type HierarchyNode } from '../lib/analyticsEngine';
import { CHANNEL_META, exportRowsToCsv, formatCurrency, formatNumber } from '../lib/channelMeta';
import { MetricTooltip } from './MetricTooltip';

interface PaidAcquisitionViewProps {
  filteredRows: DailyMetricRow[];
  creatives: CreativeAsset[];
  currency: CurrencyCode;
  fxRates: Record<CurrencyCode, number>;
  attributionModel: AttributionModel;
  attributionWindow: AttributionWindow;
  onAskAi: (question: string) => void;
}

type SortKey =
  | 'name'
  | 'impressions'
  | 'clicks'
  | 'ctrPct'
  | 'cpcUsd'
  | 'cpmUsd'
  | 'spendUsd'
  | 'conversions'
  | 'cpaUsd'
  | 'roas';

export function PaidAcquisitionView({
  filteredRows,
  creatives,
  currency,
  fxRates,
  attributionModel,
  attributionWindow,
  onAskAi,
}: PaidAcquisitionViewProps) {
  const paidRows = useMemo(
    () => filteredRows.filter((r) => r.channel !== 'organic'),
    [filteredRows]
  );

  const paidSummary = useMemo(
    () => aggregateKpis(paidRows, attributionModel, attributionWindow),
    [paidRows, attributionModel, attributionWindow]
  );

  const hierarchy = useMemo(
    () => buildPaidHierarchy(paidRows, attributionModel, attributionWindow),
    [paidRows, attributionModel, attributionWindow]
  );

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    hierarchy.slice(0, 2).forEach((ch) => {
      initial.add(ch.id);
      ch.children?.slice(0, 1).forEach((cmp) => initial.add(cmp.id));
    });
    return initial;
  });

  const [sortKey, setSortKey] = useState<SortKey>('spendUsd');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedCreative, setSelectedCreative] = useState<CreativeAsset | null>(null);
  const [fatigueFilter, setFatigueFilter] = useState<'all' | 'Fatigued' | 'Watch' | 'Healthy'>('all');

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sortNodes = (nodes: HierarchyNode[]): HierarchyNode[] => {
    return [...nodes].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
  };

  const sortedChannels = useMemo(() => sortNodes(hierarchy), [hierarchy, sortKey, sortDir]);

  const handleExportCsv = () => {
    const flatRows: Array<Array<string | number>> = [];
    const walk = (nodes: HierarchyNode[]) => {
      for (const n of sortNodes(nodes)) {
        flatRows.push([
          n.level,
          CHANNEL_META[n.channel].label,
          n.name,
          n.impressions,
          n.clicks,
          `${n.ctrPct.toFixed(2)}%`,
          Number((n.cpcUsd * fxRates[currency]).toFixed(2)),
          Number((n.cpmUsd * fxRates[currency]).toFixed(2)),
          Number((n.spendUsd * fxRates[currency]).toFixed(2)),
          n.conversions,
          Number((n.cpaUsd * fxRates[currency]).toFixed(2)),
          `${n.roas.toFixed(2)}x`,
        ]);
        if (n.children) walk(n.children);
      }
    };
    walk(sortedChannels);
    exportRowsToCsv(
      `meridian-paid-acquisition-${currency.toLowerCase()}.csv`,
      ['Level', 'Channel', 'Name', 'Impressions', 'Clicks', 'CTR', `CPC (${currency})`, `CPM (${currency})`, `Spend (${currency})`, 'Conversions', `CPA (${currency})`, 'ROAS'],
      flatRows
    );
  };

  const filteredCreatives = creatives.filter(
    (c) => fatigueFilter === 'all' || c.fatigueStatus === fatigueFilter
  );

  const renderNodeRows = (nodes: HierarchyNode[], depth: number) => {
    return sortNodes(nodes).map((node) => {
      const hasChildren = Boolean(node.children && node.children.length > 0);
      const isExpanded = expandedIds.has(node.id);
      const meta = CHANNEL_META[node.channel];
      const guidance =
        node.roas >= 3.8
          ? { label: 'Scale', tone: 'text-emerald-400' }
          : node.roas >= 2.6
            ? { label: 'Hold', tone: 'text-slate-300' }
            : { label: 'Optimize', tone: 'text-amber-400' };

      return (
        <Fragment key={node.id}>
          <tr
            className={`transition-colors hover:bg-slate-800/35 ${
              node.level === 'channel' ? 'bg-[#0F172A]/60 font-medium' : ''
            }`}
          >
            <td className="py-2.5 pr-4">
              <div
                className="flex items-center gap-2"
                style={{ paddingLeft: `${depth * 20}px` }}
              >
                {hasChildren ? (
                  <button
                    type="button"
                    aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
                    onClick={() => toggleExpand(node.id)}
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                ) : (
                  <span className="inline-block w-5 shrink-0" />
                )}
                <span
                  className="h-2 w-2 shrink-0 rounded-sm"
                  style={{ backgroundColor: meta.color }}
                />
                <span className="truncate text-slate-200">
                  {node.level === 'channel' ? meta.label : node.name}
                </span>
                <span className="text-[11px] text-slate-500">
                  · {node.level === 'channel' ? `Native "${meta.nativeSpendLabel}"` : node.level}
                </span>
              </div>
            </td>
            <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">
              {formatNumber(node.impressions, true)}
            </td>
            <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">
              {formatNumber(node.clicks, true)}
            </td>
            <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">
              {node.ctrPct.toFixed(2)}%
            </td>
            <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">
              {formatCurrency(node.cpcUsd, currency, fxRates)}
            </td>
            <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">
              {formatCurrency(node.cpmUsd, currency, fxRates)}
            </td>
            <td className="py-2.5 text-right font-mono tabular-nums font-medium text-slate-100">
              {formatCurrency(node.spendUsd, currency, fxRates, true)}
            </td>
            <td className="py-2.5 text-right font-mono tabular-nums text-slate-200">
              {formatNumber(node.conversions)}
            </td>
            <td className="py-2.5 text-right font-mono tabular-nums text-slate-200">
              {formatCurrency(node.cpaUsd, currency, fxRates)}
            </td>
            <td
              className={`py-2.5 text-right font-mono tabular-nums font-medium ${
                node.roas >= 3.8
                  ? 'text-emerald-400'
                  : node.roas >= 2.6
                    ? 'text-slate-200'
                    : 'text-amber-400'
              }`}
            >
              {node.roas.toFixed(2)}x
            </td>
            <td className={`py-2.5 pl-4 text-right font-medium ${guidance.tone}`}>
              {guidance.label}
            </td>
          </tr>
          {hasChildren && isExpanded && renderNodeRows(node.children!, depth + 1)}
        </Fragment>
      );
    });
  };

  return (
    <div className="space-y-6">
      {/* Paid-Only Unit Economics Summary Strip */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {[
          ['Paid Media Spend', formatCurrency(paidSummary.spendUsd, currency, fxRates, true)],
          ['Paid Attributed Revenue', formatCurrency(paidSummary.paidOnlyRevenueUsd, currency, fxRates, true)],
          ['Paid-Only ROAS', `${paidSummary.paidOnlyRoas.toFixed(2)}x`],
          ['Paid CPA', formatCurrency(paidSummary.paidOnlyCpaUsd, currency, fxRates)],
          ['Weighted Paid CTR', `${paidSummary.ctrPct.toFixed(2)}%`],
        ].map(([label, val]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-4"
          >
            <div className="text-xs text-slate-400">{label}</div>
            <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-50">
              {val}
            </div>
          </div>
        ))}
      </section>

      {/* Granular 4-Level Hierarchy Table */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Paid Acquisition Hierarchy (Channel &gt; Campaign &gt; Ad Set &gt; Creative)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Click chevrons to drill down · Click any column header to sort across channels
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const allIds = new Set<string>();
                hierarchy.forEach((ch) => {
                  allIds.add(ch.id);
                  ch.children?.forEach((cmp) => {
                    allIds.add(cmp.id);
                    cmp.children?.forEach((as) => allIds.add(as.id));
                  });
                });
                setExpandedIds(expandedIds.size > 4 ? new Set() : allIds);
              }}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              {expandedIds.size > 4 ? 'Collapse All' : 'Expand All'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {sortedChannels.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-8 text-center text-sm text-slate-400">
            No paid media campaigns match your current global filters. Adjust Channel or Campaign search above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  {(
                    [
                      ['name', 'Hierarchy Entity', 'left', undefined],
                      ['impressions', 'Impr.', 'right', undefined],
                      ['clicks', 'Clicks', 'right', undefined],
                      ['ctrPct', 'CTR', 'right', 'ctr'],
                      ['cpcUsd', 'CPC', 'right', 'cpc'],
                      ['cpmUsd', 'CPM', 'right', 'cpm'],
                      ['spendUsd', 'Spend', 'right', 'spend'],
                      ['conversions', 'Conv.', 'right', 'conversions'],
                      ['cpaUsd', 'CPA', 'right', 'cpa'],
                      ['roas', 'ROAS', 'right', 'roas'],
                    ] as const
                  ).map(([key, label, align, tip]) => (
                    <th
                      key={key}
                      className={`py-2.5 font-medium ${
                        align === 'right' ? 'text-right' : 'pr-4 text-left'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(key)}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>{label}</span>
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                      {tip && <MetricTooltip metricKey={tip} align="right" />}
                    </th>
                  ))}
                  <th className="py-2.5 pl-4 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">{renderNodeRows(sortedChannels, 0)}</tbody>
            </table>
          </div>
        )}
      </section>

      {/* Creative Performance Grid */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Creative Performance & Fatigue Grid
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Automated fatigue flags monitor 7-day CTR decay paired with rising CPA & frequency
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1120] p-0.5">
            {(['all', 'Fatigued', 'Watch', 'Healthy'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFatigueFilter(status)}
                className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  fatigueFilter === status
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {status === 'all' ? 'All Creatives' : status}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredCreatives.map((cr) => {
            const meta = CHANNEL_META[cr.channel];
            const latestCtr = cr.ctrTrend7d[cr.ctrTrend7d.length - 1] ?? 0;
            const latestCpa = cr.cpaTrend7d[cr.cpaTrend7d.length - 1] ?? 0;

            return (
              <div
                key={cr.id}
                onClick={() => setSelectedCreative(cr)}
                className="group cursor-pointer overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120] transition-colors hover:border-slate-600"
              >
                {/* Visual thumbnail preview or clean typographic card */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                  {cr.imageUrl ? (
                    <img
                      src={cr.imageUrl}
                      alt={cr.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#131C2E] to-[#0B1120] p-5">
                      <span className="font-mono text-xs text-slate-400">
                        {cr.format} · {meta.label}
                      </span>
                      <p className="font-display text-base font-semibold leading-snug text-slate-100">
                        “{cr.headline}”
                      </p>
                      <span className="text-xs font-medium text-blue-400">
                        CTA: {cr.primaryCta}
                      </span>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                  <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-100">{meta.label}</span>
                    <span className="font-mono text-slate-300">Freq {cr.frequency.toFixed(1)}x</span>
                  </div>
                </div>

                <div className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100 group-hover:text-blue-400">
                        {cr.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {cr.format} · {cr.campaignName}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-medium ${
                        cr.fatigueStatus === 'Fatigued'
                          ? 'text-rose-400'
                          : cr.fatigueStatus === 'Watch'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {cr.fatigueStatus !== 'Healthy' && <AlertTriangle className="h-3.5 w-3.5" />}
                      {cr.fatigueStatus === 'Fatigued'
                        ? 'Fatigued: Refresh Needed'
                        : cr.fatigueStatus === 'Watch'
                          ? 'Watch: Rising CPA'
                          : 'Healthy Delivery'}
                    </span>
                    <div className="flex items-center gap-3 font-mono tabular-nums text-slate-300">
                      <span>CTR {latestCtr.toFixed(2)}%</span>
                      <span>CPA {formatCurrency(latestCpa, currency, fxRates)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Creative Diagnostics Modal */}
      {selectedCreative && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Creative diagnostics for ${selectedCreative.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setSelectedCreative(null)}
        >
          <div
            className="w-full max-w-xl rounded-xl border border-slate-700 bg-[#131C2E] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400">
                  {CHANNEL_META[selectedCreative.channel].label} · {selectedCreative.format} ·{' '}
                  {selectedCreative.adSetName}
                </div>
                <h3 className="mt-1 font-display text-lg font-semibold text-slate-100">
                  {selectedCreative.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setSelectedCreative(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-slate-800 bg-[#0B1120] p-4">
              <div className="text-xs font-medium text-slate-400">Ad Copy & CTA</div>
              <p className="mt-1 text-sm text-slate-100">{selectedCreative.headline}</p>
              <div className="mt-2 text-xs text-blue-400">
                Primary CTA: {selectedCreative.primaryCta} · Frequency: {selectedCreative.frequency.toFixed(1)}x
              </div>
              {selectedCreative.fatigueReason && (
                <p className="mt-3 border-t border-slate-800 pt-2.5 text-xs text-amber-300">
                  Diagnostic Flag: {selectedCreative.fatigueReason}
                </p>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-3">
                <div className="text-xs text-slate-400">7-Day CTR Trend (%)</div>
                <div className="mt-2 flex items-end gap-1.5 h-16">
                  {selectedCreative.ctrTrend7d.map((val, idx) => {
                    const max = Math.max(...selectedCreative.ctrTrend7d);
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                        <div
                          className="w-full rounded-sm bg-blue-500/80"
                          style={{ height: `${Math.max(12, (val / max) * 100)}%` }}
                        />
                        <span className="font-mono text-[10px] text-slate-400">{val.toFixed(1)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-3">
                <div className="text-xs text-slate-400">7-Day CPA Trend ({currency})</div>
                <div className="mt-2 flex items-end gap-1.5 h-16">
                  {selectedCreative.cpaTrend7d.map((val, idx) => {
                    const max = Math.max(...selectedCreative.cpaTrend7d);
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                        <div
                          className="w-full rounded-sm bg-amber-500/80"
                          style={{ height: `${Math.max(12, (val / max) * 100)}%` }}
                        />
                        <span className="font-mono text-[10px] text-slate-400">
                          {Math.round(val * fxRates[currency])}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const name = selectedCreative.name;
                  setSelectedCreative(null);
                  onAskAi(
                    `Analyze creative fatigue for "${name}" and suggest concrete budget or creative rotation actions.`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask AI for Rotation Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
