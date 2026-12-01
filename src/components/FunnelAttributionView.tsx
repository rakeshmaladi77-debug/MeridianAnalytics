import type {
  AttributionModel,
  AttributionWindow,
  CurrencyCode,
  DailyMetricRow,
} from '../types/analytics';
import { aggregateKpis } from '../lib/analyticsEngine';
import { CHANNEL_META, CHANNEL_ORDER, formatCurrency, formatNumber } from '../lib/channelMeta';

interface FunnelAttributionViewProps {
  filteredRows: DailyMetricRow[];
  currency: CurrencyCode;
  fxRates: Record<CurrencyCode, number>;
  attributionModel: AttributionModel;
  onChangeAttributionModel: (model: AttributionModel) => void;
  attributionWindow: AttributionWindow;
  onChangeAttributionWindow: (win: AttributionWindow) => void;
}

const MODEL_OPTIONS: Array<{ id: AttributionModel; label: string; desc: string }> = [
  { id: 'crm_verified', label: 'CRM-Verified (HubSpot/Zoho)', desc: 'Deduplicated closed-won & Razorpay source of truth' },
  { id: 'platform_reported', label: 'Platform-Reported', desc: 'Native ad manager self-reported conversions' },
  { id: 'last_touch', label: 'Last-Touch', desc: '100% credit to final converting interaction' },
  { id: 'first_touch', label: 'First-Touch', desc: '100% credit to initial discovery touchpoint' },
  { id: 'linear', label: 'Linear Multi-Touch', desc: 'Equal credit across all customer touchpoints' },
];

export function FunnelAttributionView({
  filteredRows,
  currency,
  fxRates,
  attributionModel,
  onChangeAttributionModel,
  attributionWindow,
  onChangeAttributionWindow,
}: FunnelAttributionViewProps) {
  const kpi = aggregateKpis(filteredRows, attributionModel, attributionWindow);

  const stages = [
    { label: 'Impressions', count: kpi.impressions, color: '#3B82F6' },
    { label: 'Clicks', count: kpi.clicks, color: '#6366F1' },
    { label: 'Site Sessions', count: kpi.sessions, color: '#14B8A6' },
    { label: 'MQL / Lead', count: kpi.mqls, color: '#10B981' },
    { label: 'SQL / Opportunity', count: kpi.sqls, color: '#F59E0B' },
    { label: 'Closed-Won / Purchase', count: kpi.conversions, color: '#22C55E' },
  ];

  const maxCount = Math.max(1, stages[0].count);

  const channelComparison = CHANNEL_ORDER.map((ch) => {
    const chRows = filteredRows.filter((r) => r.channel === ch);
    const activeKpi = aggregateKpis(chRows, attributionModel, attributionWindow);
    const crmKpi = aggregateKpis(chRows, 'crm_verified', attributionWindow);
    const platformKpi = aggregateKpis(chRows, 'platform_reported', attributionWindow);
    const variancePct =
      crmKpi.conversions > 0
        ? ((platformKpi.conversions - crmKpi.conversions) / crmKpi.conversions) * 100
        : 0;

    return {
      channel: ch,
      activeKpi,
      crmConversions: crmKpi.conversions,
      platformConversions: platformKpi.conversions,
      variancePct,
    };
  });

  return (
    <div className="space-y-6">
      {/* Attribution Controls */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Attribution Model & Conversion Window
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Compare native platform reporting against deduplicated CRM-verified revenue
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1120] p-0.5">
            {(
              [
                ['7d_click', '7D Click'],
                ['28d_1d', '28D Click / 1D View'],
                ['90d_b2b', '90D B2B Cycle'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeAttributionWindow(id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  attributionWindow === id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {MODEL_OPTIONS.map((m) => {
            const active = attributionModel === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeAttributionModel(m.id)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  active
                    ? 'border-blue-500/70 bg-blue-500/10'
                    : 'border-slate-800 bg-[#0B1120] hover:border-slate-700'
                }`}
              >
                <div className={`text-xs font-semibold ${active ? 'text-blue-300' : 'text-slate-200'}`}>
                  {m.label}
                </div>
                <div className="mt-1 text-[11px] leading-snug text-slate-400">{m.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Full 6-Stage Funnel Visualization */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Full-Funnel Conversion Progression
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Impressions to Closed-Won pipeline conversion rates and stage costs
            </p>
          </div>
          <div className="font-mono text-xs text-slate-300 tabular-nums">
            End-to-End Click-to-Win:{' '}
            <span className="font-semibold text-emerald-400">{kpi.cvrPct.toFixed(2)}%</span>
          </div>
        </div>

        <div className="space-y-3">
          {stages.map((stage, idx) => {
            const prevCount = idx === 0 ? stage.count : stages[idx - 1].count;
            const stepRate = prevCount > 0 ? (stage.count / prevCount) * 100 : 0;
            // Log-scaled width so lower-funnel stages remain readable next to millions of impressions
            const logWidth = Math.max(
              6,
              (Math.log10(Math.max(10, stage.count)) / Math.log10(Math.max(100, maxCount))) * 100
            );
            const costPerUnit = stage.count > 0 ? kpi.spendUsd / stage.count : 0;

            return (
              <div
                key={stage.label}
                className="grid grid-cols-1 items-center gap-3 rounded-lg border border-slate-800/80 bg-[#0B1120] p-3.5 md:grid-cols-12"
              >
                <div className="md:col-span-3">
                  <div className="text-xs font-semibold text-slate-200">
                    0{idx + 1}. {stage.label}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                    {idx === 0 ? 'Top of funnel' : `${stepRate.toFixed(1)}% from previous stage`}
                  </div>
                </div>

                <div className="md:col-span-6">
                  <div className="h-5 w-full overflow-hidden rounded bg-slate-900">
                    <div
                      className="h-full rounded transition-all duration-300"
                      style={{ width: `${logWidth}%`, backgroundColor: stage.color }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 font-mono text-xs tabular-nums md:col-span-3 md:justify-end">
                  <div className="text-right">
                    <div className="font-semibold text-slate-100">{formatNumber(stage.count)}</div>
                    <div className="text-[11px] text-slate-500">
                      {idx === 0
                        ? `CPM ${formatCurrency(kpi.cpmUsd, currency, fxRates)}`
                        : `${formatCurrency(costPerUnit, currency, fxRates)} / unit`}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Platform-Reported vs CRM-Verified Comparison */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Platform-Reported vs. CRM-Verified Attribution Delta
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Identifies cross-channel double-counting between ad networks and HubSpot/Zoho &amp; Razorpay closed-won records
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Channel</th>
                <th className="py-2.5 text-right font-medium">Platform-Reported Conv.</th>
                <th className="py-2.5 text-right font-medium">CRM-Verified Conv.</th>
                <th className="py-2.5 text-right font-medium">Reporting Variance</th>
                <th className="py-2.5 text-right font-medium">Active Model Conv.</th>
                <th className="py-2.5 text-right font-medium">Active Model ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
              {channelComparison.map((row) => {
                const meta = CHANNEL_META[row.channel];
                return (
                  <tr key={row.channel} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3 font-sans">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="font-medium text-slate-200">{meta.label}</span>
                      </div>
                    </td>
                    <td className="py-3 text-right text-slate-300">
                      {formatNumber(row.platformConversions)}
                    </td>
                    <td className="py-3 text-right text-slate-100 font-medium">
                      {formatNumber(row.crmConversions)}
                    </td>
                    <td
                      className={`py-3 text-right ${
                        row.variancePct > 15 ? 'text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      {row.variancePct > 0 ? `+${row.variancePct.toFixed(1)}%` : '0.0%'}
                    </td>
                    <td className="py-3 text-right text-slate-200">
                      {formatNumber(row.activeKpi.conversions)}
                    </td>
                    <td className="py-3 text-right text-emerald-400">
                      {row.activeKpi.spendUsd > 0 ? `${row.activeKpi.roas.toFixed(2)}x` : 'Organic'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
