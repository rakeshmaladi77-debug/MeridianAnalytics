import { Printer, X } from 'lucide-react';
import type {
  AttributionModel,
  CurrencyCode,
  DailyMetricRow,
} from '../types/analytics';
import { aggregateKpis } from '../lib/analyticsEngine';
import { CHANNEL_META, CHANNEL_ORDER, formatCurrency, formatNumber } from '../lib/channelMeta';

interface PrintReportModalProps {
  open: boolean;
  onClose: () => void;
  workspaceName: string;
  dateLabel: string;
  attributionModel: AttributionModel;
  currency: CurrencyCode;
  fxRates: Record<CurrencyCode, number>;
  filteredRows: DailyMetricRow[];
}

export function PrintReportModal({
  open,
  onClose,
  workspaceName,
  dateLabel,
  attributionModel,
  currency,
  fxRates,
  filteredRows,
}: PrintReportModalProps) {
  if (!open) return null;

  const kpi = aggregateKpis(filteredRows, attributionModel, '28d_1d');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Executive PDF Snapshot Preview"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-700 bg-white p-8 text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
          <span className="text-xs font-medium text-slate-500">
            Executive Brief Preview · Save as PDF via system print dialog
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Content */}
        <div className="space-y-6">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-semibold tracking-wide text-blue-700">
                MERIDIAN ANALYTICS · EXECUTIVE SNAPSHOT
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
                {workspaceName} — Marketing Performance Brief
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Window: {dateLabel} · Attribution: {attributionModel.replace('_', ' ').toUpperCase()} · Currency: {currency}
              </p>
            </div>
            <div className="text-right font-mono text-xs text-slate-500">
              Generated {new Date().toISOString().slice(0, 10)}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {[
              ['Total Ad Spend', formatCurrency(kpi.spendUsd, currency, fxRates)],
              ['Attributed Revenue', formatCurrency(kpi.revenueUsd, currency, fxRates)],
              ['Blended ROAS', `${kpi.roas.toFixed(2)}x`],
              ['Blended CAC', formatCurrency(kpi.cacUsd, currency, fxRates)],
              ['Total Conversions', formatNumber(kpi.conversions)],
              ['Conversion Rate', `${kpi.cvrPct.toFixed(2)}%`],
            ].map(([label, val]) => (
              <div key={label} className="rounded-lg border border-slate-200 p-3">
                <div className="text-[11px] font-medium text-slate-500">{label}</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                  {val}
                </div>
              </div>
            ))}
          </div>

          <div>
            <h2 className="mb-2 text-sm font-bold text-slate-900">Channel Breakdown</h2>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-slate-600">
                  <th className="py-2">Channel</th>
                  <th className="py-2 text-right">Spend</th>
                  <th className="py-2 text-right">Conversions</th>
                  <th className="py-2 text-right">CPA</th>
                  <th className="py-2 text-right">ROAS</th>
                  <th className="py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {CHANNEL_ORDER.map((ch) => {
                  const ck = aggregateKpis(
                    filteredRows.filter((r) => r.channel === ch),
                    attributionModel,
                    '28d_1d'
                  );
                  return (
                    <tr key={ch}>
                      <td className="py-2 font-sans font-medium text-slate-900">
                        {CHANNEL_META[ch].label}
                      </td>
                      <td className="py-2 text-right">
                        {ck.spendUsd > 0 ? formatCurrency(ck.spendUsd, currency, fxRates) : '—'}
                      </td>
                      <td className="py-2 text-right">{formatNumber(ck.conversions)}</td>
                      <td className="py-2 text-right">
                        {ck.spendUsd > 0 ? formatCurrency(ck.cpaUsd, currency, fxRates) : '—'}
                      </td>
                      <td className="py-2 text-right">
                        {ck.spendUsd > 0 ? `${ck.roas.toFixed(2)}x` : 'Organic'}
                      </td>
                      <td className="py-2 text-right font-semibold">
                        {formatCurrency(ck.revenueUsd, currency, fxRates)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
