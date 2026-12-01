import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  AttributionModel,
  AttributionWindow,
  ChannelId,
  CreativeAsset,
  CurrencyCode,
  DailyMetricRow,
  DashboardView,
  TriggeredAlert,
} from '../types/analytics';
import {
  aggregateKpis,
  buildDailySeries,
  calcPctDelta,
  type KpiSummary,
} from '../lib/analyticsEngine';
import { CHANNEL_META, CHANNEL_ORDER, formatCurrency, formatNumber } from '../lib/channelMeta';
import { MetricTooltip } from './MetricTooltip';
import { DualAxisTrendChart } from './DualAxisTrendChart';
import { ChannelMixChart } from './ChannelMixChart';

interface ExecutiveOverviewProps {
  filteredRows: DailyMetricRow[];
  comparisonRows: DailyMetricRow[] | null;
  allRows: DailyMetricRow[];
  creatives: CreativeAsset[];
  triggeredAlerts: TriggeredAlert[];
  monthlyBudgetUsd: number;
  channelBudgetsUsd: Record<ChannelId, number>;
  currency: CurrencyCode;
  fxRates: Record<CurrencyCode, number>;
  attributionModel: AttributionModel;
  attributionWindow: AttributionWindow;
  selectedChannel: ChannelId | 'all';
  onSelectChannel: (ch: ChannelId | 'all') => void;
  pinnedDate: string | null;
  onSelectPinnedDate: (date: string | null) => void;
  onNavigateView: (view: DashboardView) => void;
  onAskAi: (question: string) => void;
}

export function ExecutiveOverview({
  filteredRows,
  comparisonRows,
  allRows,
  creatives,
  triggeredAlerts,
  monthlyBudgetUsd,
  channelBudgetsUsd,
  currency,
  fxRates,
  attributionModel,
  attributionWindow,
  selectedChannel,
  onSelectChannel,
  pinnedDate,
  onSelectPinnedDate,
  onNavigateView,
  onAskAi,
}: ExecutiveOverviewProps) {
  const kpi: KpiSummary = aggregateKpis(filteredRows, attributionModel, attributionWindow);
  const prevKpi = comparisonRows
    ? aggregateKpis(comparisonRows, attributionModel, attributionWindow)
    : null;

  const series = buildDailySeries(filteredRows, attributionModel, attributionWindow);

  // Budget Pacing for November 2026
  const novRows = allRows.filter((r) => r.date >= '2026-11-01' && r.date <= '2026-11-30');
  const novSpendTotal = novRows.reduce((s, r) => s + r.spendUsd, 0);
  const pacingPct = monthlyBudgetUsd > 0 ? (novSpendTotal / monthlyBudgetUsd) * 100 : 0;
  const daysElapsed = 28;
  const projectedEom = (novSpendTotal / daysElapsed) * 30;
  const projectedVariancePct =
    monthlyBudgetUsd > 0 ? ((projectedEom - monthlyBudgetUsd) / monthlyBudgetUsd) * 100 : 0;

  // Channel mix aggregation
  const channelMix = CHANNEL_ORDER.map((ch) => {
    const chRows = filteredRows.filter((r) => r.channel === ch);
    const chKpi = aggregateKpis(chRows, attributionModel, attributionWindow);
    return {
      channel: ch,
      ...chKpi,
    };
  });

  const paidChannels = channelMix.filter((c) => c.channel !== 'organic' && c.spendUsd > 0);
  const topPaidWinner = [...paidChannels].sort((a, b) => b.roas - a.roas)[0];
  const fatiguedCount = creatives.filter((c) => c.fatigueStatus === 'Fatigued').length;
  const openAlertCount = triggeredAlerts.filter((a) => !a.acknowledged).length;

  // Pinned date diagnostic rows (US-2)
  const pinnedDayRows = pinnedDate
    ? allRows
        .filter((r) => r.date === pinnedDate)
        .sort((a, b) => b.spendUsd - a.spendUsd)
    : [];
  const pinnedAnomalyNote = pinnedDayRows.find((r) => r.anomalyNote)?.anomalyNote;

  // Target benchmarks for Marketing Head clarity
  const kpiCards = [
    {
      key: 'spend',
      label: 'Total Ad Spend',
      value: formatCurrency(kpi.spendUsd, currency, fxRates, true),
      delta: calcPctDelta(kpi.spendUsd, prevKpi?.spendUsd ?? null),
      invertColor: true,
      targetLabel: `Budget pace ${pacingPct.toFixed(0)}%`,
      onTrack: Math.abs(projectedVariancePct) <= 6,
    },
    {
      key: 'revenue',
      label: 'Attributed Revenue',
      value: formatCurrency(kpi.revenueUsd, currency, fxRates, true),
      delta: calcPctDelta(kpi.revenueUsd, prevKpi?.revenueUsd ?? null),
      invertColor: false,
      targetLabel: `${formatNumber(kpi.newCustomers)} new customers`,
      onTrack: true,
    },
    {
      key: 'roas',
      label: 'Blended MER / ROAS',
      value: `${kpi.roas.toFixed(2)}x`,
      delta: calcPctDelta(kpi.roas, prevKpi?.roas ?? null),
      invertColor: false,
      targetLabel: `Paid-only ${kpi.paidOnlyRoas.toFixed(2)}x · Target ≥ 3.5x`,
      onTrack: kpi.roas >= 3.5,
    },
    {
      key: 'cac',
      label: 'Blended CAC',
      value: formatCurrency(kpi.cacUsd, currency, fxRates),
      delta: calcPctDelta(kpi.cacUsd, prevKpi?.cacUsd ?? null),
      invertColor: true,
      targetLabel: `Target ≤ ${formatCurrency(140, currency, fxRates)}`,
      onTrack: kpi.cacUsd <= 140,
    },
    {
      key: 'conversions',
      label: 'Closed-Won Conv.',
      value: formatNumber(kpi.conversions),
      delta: calcPctDelta(kpi.conversions, prevKpi?.conversions ?? null),
      invertColor: false,
      targetLabel: `${formatNumber(kpi.sqls)} qualified SQLs`,
      onTrack: true,
    },
    {
      key: 'cvr',
      label: 'Click-to-Win CVR',
      value: `${kpi.cvrPct.toFixed(2)}%`,
      delta: calcPctDelta(kpi.cvrPct, prevKpi?.cvrPct ?? null),
      invertColor: false,
      targetLabel: `Target ≥ 3.50% · CTR ${kpi.ctrPct.toFixed(2)}%`,
      onTrack: kpi.cvrPct >= 3.5,
    },
  ];

  const getChannelGuidance = (ch: ChannelId, roas: number) => {
    if (ch === 'organic') return { label: 'Compound SEO', tone: 'text-teal-400' };
    if (roas >= 3.8) return { label: 'Scale Budget +15%', tone: 'text-emerald-400' };
    if (roas >= 2.8) return { label: 'Maintain Spend', tone: 'text-slate-300' };
    return { label: 'Audit CPA / Creative', tone: 'text-amber-400' };
  };

  return (
    <div className="space-y-6">
      {/* 6 Headline KPI Scorecards with Target Benchmarks */}
      <section
        aria-label="Executive KPIs"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        {kpiCards.map((card) => {
          const isPositive = card.delta !== null && card.delta >= 0;
          const isGood = card.delta === null ? true : card.invertColor ? !isPositive : isPositive;

          return (
            <div
              key={card.key}
              className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-4 transition-colors hover:border-slate-700/90"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span className="truncate">{card.label}</span>
                <MetricTooltip metricKey={card.key} />
              </div>

              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-50">
                  {card.value}
                </span>
                {card.delta !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums ${
                      isGood ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {isPositive ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    )}
                    {isPositive ? '+' : ''}
                    {card.delta.toFixed(1)}%
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
                <span
                  className={card.onTrack ? 'text-emerald-400' : 'text-amber-400'}
                  aria-hidden="true"
                >
                  {card.onTrack ? '●' : '▲'}
                </span>
                <span className="truncate">{card.targetLabel}</span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Executive Decision Brief: 3 Clear Takeaways for the Marketing Head */}
      <section
        aria-label="Executive Growth Takeaways"
        className="grid grid-cols-1 gap-4 lg:grid-cols-3"
      >
        <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#131C2E] p-4">
          <div className="flex items-start gap-3">
            <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <div className="text-xs font-semibold text-slate-200">
                Top Scaling Opportunity
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {topPaidWinner ? (
                  <>
                    <span className="font-medium text-slate-100">
                      {CHANNEL_META[topPaidWinner.channel].label}
                    </span>{' '}
                    leads paid efficiency at{' '}
                    <span className="font-mono text-emerald-400">
                      {topPaidWinner.roas.toFixed(2)}x ROAS
                    </span>{' '}
                    and{' '}
                    <span className="font-mono text-slate-200">
                      {formatCurrency(topPaidWinner.cpaUsd, currency, fxRates)} CPA
                    </span>
                    . Shift incremental budget from lower-ROAS prospecting ad sets.
                  </>
                ) : (
                  'Select paid channels to evaluate top efficiency opportunities.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateView('paid')}
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
          >
            Inspect Paid Campaigns
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#131C2E] p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <div className="text-xs font-semibold text-slate-200">
                Immediate Attention ({openAlertCount} Alerts · {fatiguedCount} Fatigued)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Meta India Retargeting frequency hit 4.8x (+34% CPA) and ShareChat &amp; Moj experienced a 6h RBI e-mandate spend pause.
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigateView('alerts')}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300"
            >
              Review Alerts
              <ArrowRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() =>
                onAskAi(
                  'Summarize the top budget risks across Meta India creative fatigue and ShareChat/Moj zero-spend, with concrete reallocation steps.'
                )
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              <Sparkles className="h-3 w-3" />
              Ask AI Plan
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#131C2E] p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
            <div>
              <div className="text-xs font-semibold text-slate-200">
                Organic Flywheel &amp; Paid Separation
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Organic &amp; Lifecycle channels drive{' '}
                <span className="font-mono text-teal-400">
                  {kpi.organicRevenueSharePct.toFixed(1)}%
                </span>{' '}
                of attributed revenue at ₹0 media cost, lifting Paid-Only ROAS (
                <span className="font-mono text-slate-200">
                  {kpi.paidOnlyRoas.toFixed(2)}x
                </span>
                ) to Blended MER ({kpi.roas.toFixed(2)}x).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateView('funnel')}
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300"
          >
            Compare Attribution Models
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </section>

      {/* Main Focal Anchor: Dual-Axis Trend Chart + Budget Pacing */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5 xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Daily Spend vs. CRM-Verified Revenue
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Click any bar or red anomaly marker to isolate the campaigns behind daily shifts
              </p>
            </div>
            {pinnedDate && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono text-amber-400">Pinned: {pinnedDate}</span>
                <button
                  type="button"
                  onClick={() => onSelectPinnedDate(null)}
                  className="rounded border border-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-800"
                >
                  Clear pin
                </button>
              </div>
            )}
          </div>

          <DualAxisTrendChart
            series={series}
            currency={currency}
            fxRates={fxRates}
            pinnedDate={pinnedDate}
            onSelectDate={onSelectPinnedDate}
          />

          {/* US-2: Inline Drill-Down Diagnostics when a date/spike is clicked */}
          {pinnedDate && (
            <div className="mt-4 rounded-lg border border-amber-500/30 bg-[#0B1120] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-amber-400">
                    Spike &amp; Day Diagnostics · {pinnedDate}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {pinnedAnomalyNote ??
                      'Showing underlying campaign and ad-set breakdown for the selected date.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onAskAi(
                        `Explain the campaign drivers and CPA/ROAS changes on ${pinnedDate}.`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Ask AI Why
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('paid')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    Open in Paid Table
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-medium">Campaign</th>
                      <th className="py-2 pr-3 font-medium">Ad Set</th>
                      <th className="py-2 text-right font-medium">Spend</th>
                      <th className="py-2 text-right font-medium">Conv.</th>
                      <th className="py-2 text-right font-medium">CPA</th>
                      <th className="py-2 text-right font-medium">ROAS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {pinnedDayRows.slice(0, 5).map((r) => {
                      const cpa = r.conversions > 0 ? r.spendUsd / r.conversions : 0;
                      const roas = r.spendUsd > 0 ? r.revenueUsd / r.spendUsd : 0;
                      return (
                        <tr key={`${r.adSetId}-${r.device}`} className="text-slate-300">
                          <td className="py-2 pr-3 font-sans font-medium text-slate-200">
                            {r.campaignName}
                          </td>
                          <td className="py-2 pr-3 font-sans text-slate-400">{r.adSetName}</td>
                          <td className="py-2 text-right">
                            {formatCurrency(r.spendUsd, currency, fxRates)}
                          </td>
                          <td className="py-2 text-right">{r.conversions}</td>
                          <td className="py-2 text-right">
                            {r.spendUsd > 0 ? formatCurrency(cpa, currency, fxRates) : '—'}
                          </td>
                          <td className="py-2 text-right">
                            {r.spendUsd > 0 ? `${roas.toFixed(2)}x` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Budget Pacing Widget */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#131C2E] p-5 xl:col-span-4">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Monthly Budget Pacing
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Spend vs. planned cap · White tick shows target pace
                </p>
              </div>
              <span
                className={`font-mono text-xs font-medium ${
                  Math.abs(projectedVariancePct) <= 5
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              >
                {projectedVariancePct >= 0 ? '+' : ''}
                {projectedVariancePct.toFixed(1)}% EOM
              </span>
            </div>

            <div className="mt-5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-2xl font-semibold tabular-nums text-slate-50">
                  {formatCurrency(novSpendTotal, currency, fxRates, true)}
                </span>
                <span className="font-mono text-xs text-slate-400">
                  of {formatCurrency(monthlyBudgetUsd, currency, fxRates, true)} cap
                </span>
              </div>

              <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all"
                  style={{ width: `${Math.min(100, pacingPct)}%` }}
                />
                <div
                  title="Target linear pace (Day 28/30)"
                  className="absolute top-0 bottom-0 w-0.5 bg-slate-200"
                  style={{ left: '93.3%' }}
                />
              </div>

              <div className="flex items-center justify-between font-mono text-xs tabular-nums text-slate-400">
                <span>Paced: {pacingPct.toFixed(1)}%</span>
                <span>Projected: {formatCurrency(projectedEom, currency, fxRates, true)}</span>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-slate-800/80 pt-4">
              <div className="text-xs font-medium text-slate-300">Channel Budget Utilization</div>
              {(['google_ads', 'meta_ads', 'linkedin_ads', 'tiktok_ads'] as ChannelId[]).map(
                (ch) => {
                  const spent = novRows
                    .filter((r) => r.channel === ch)
                    .reduce((s, r) => s + r.spendUsd, 0);
                  const cap = channelBudgetsUsd[ch] || 1;
                  const pct = (spent / cap) * 100;
                  const meta = CHANNEL_META[ch];
                  return (
                    <div key={ch} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{meta.label}</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {formatCurrency(spent, currency, fxRates, true)} /{' '}
                          {formatCurrency(cap, currency, fxRates, true)} ({pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, pct)}%`,
                            backgroundColor: meta.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateView('alerts')}
            className="mt-5 flex w-full items-center justify-between rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100"
          >
            <span>Configure pacing &amp; CPA threshold alerts</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Channel Mix + Cross-Channel Decision Table (US-1) */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5 xl:col-span-5">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Channel Mix Breakdown
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-slate-400">
            Click a channel row to isolate metrics across the dashboard
          </p>
          <ChannelMixChart
            items={channelMix}
            currency={currency}
            fxRates={fxRates}
            selectedChannel={selectedChannel}
            onSelectChannel={onSelectChannel}
          />
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Channel Efficiency &amp; Budget Action Matrix
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Side-by-side normalized Spend, CPA, ROAS, and recommended budget action
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('paid')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Drill into campaigns
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Channel</th>
                  <th className="py-2.5 text-right font-medium">
                    Spend
                    <MetricTooltip metricKey="spend" align="right" />
                  </th>
                  <th className="py-2.5 text-right font-medium">
                    Conv.
                    <MetricTooltip metricKey="conversions" align="right" />
                  </th>
                  <th className="py-2.5 text-right font-medium">
                    CPA
                    <MetricTooltip metricKey="cpa" align="right" />
                  </th>
                  <th className="py-2.5 text-right font-medium">
                    ROAS
                    <MetricTooltip metricKey="roas" align="right" />
                  </th>
                  <th className="py-2.5 text-right font-medium">Revenue</th>
                  <th className="py-2.5 pl-4 text-right font-medium">Guidance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {channelMix.map((row) => {
                  const meta = CHANNEL_META[row.channel];
                  const guidance = getChannelGuidance(row.channel, row.roas);
                  return (
                    <tr
                      key={row.channel}
                      onClick={() =>
                        onSelectChannel(selectedChannel === row.channel ? 'all' : row.channel)
                      }
                      className="cursor-pointer transition-colors hover:bg-slate-800/35"
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-sm"
                            style={{ backgroundColor: meta.color }}
                          />
                          <div>
                            <div className="font-medium text-slate-100">{meta.label}</div>
                            <div className="text-[10px] text-slate-500">
                              Native: {meta.nativeSpendLabel}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                        {row.spendUsd > 0
                          ? formatCurrency(row.spendUsd, currency, fxRates, true)
                          : '—'}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(row.conversions)}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                        {row.spendUsd > 0
                          ? formatCurrency(row.cpaUsd, currency, fxRates)
                          : '—'}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                        {row.spendUsd > 0 ? `${row.roas.toFixed(2)}x` : 'Organic'}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums font-medium text-slate-100">
                        {formatCurrency(row.revenueUsd, currency, fxRates, true)}
                      </td>
                      <td className={`py-3 pl-4 text-right font-medium ${guidance.tone}`}>
                        {guidance.label}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
