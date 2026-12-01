import { useState } from 'react';
import type { ChannelId, CurrencyCode } from '../types/analytics';
import { CHANNEL_META, CHANNEL_ORDER, formatCurrency, formatNumber } from '../lib/channelMeta';

export interface ChannelMixItem {
  channel: ChannelId;
  spendUsd: number;
  conversions: number;
  revenueUsd: number;
}

interface ChannelMixChartProps {
  items: ChannelMixItem[];
  currency: CurrencyCode;
  fxRates: Record<CurrencyCode, number>;
  selectedChannel: ChannelId | 'all';
  onSelectChannel: (channel: ChannelId | 'all') => void;
}

export function ChannelMixChart({
  items,
  currency,
  fxRates,
  selectedChannel,
  onSelectChannel,
}: ChannelMixChartProps) {
  const [metric, setMetric] = useState<'revenueUsd' | 'spendUsd' | 'conversions'>('revenueUsd');

  const ordered = CHANNEL_ORDER.map(
    (ch) => items.find((i) => i.channel === ch) ?? { channel: ch, spendUsd: 0, conversions: 0, revenueUsd: 0 }
  );
  const total = ordered.reduce((acc, item) => acc + item[metric], 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1120] p-0.5">
          {(
            [
              ['revenueUsd', 'Revenue'],
              ['spendUsd', 'Spend'],
              ['conversions', 'Conversions'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                metric === key ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {selectedChannel !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectChannel('all')}
            className="text-xs font-medium text-blue-400 hover:text-blue-300"
          >
            Clear channel filter
          </button>
        )}
      </div>

      {/* Stacked proportional horizontal bar */}
      <div className="flex h-3.5 w-full overflow-hidden rounded-md bg-slate-900">
        {ordered.map((item) => {
          const pct = total > 0 ? (item[metric] / total) * 100 : 0;
          if (pct <= 0.2) return null;
          const meta = CHANNEL_META[item.channel];
          return (
            <button
              key={item.channel}
              type="button"
              title={`${meta.label}: ${pct.toFixed(1)}%`}
              onClick={() =>
                onSelectChannel(selectedChannel === item.channel ? 'all' : item.channel)
              }
              style={{ width: `${pct}%`, backgroundColor: meta.color }}
              className="h-full transition-opacity hover:opacity-85 focus-visible:outline-none"
            />
          );
        })}
      </div>

      {/* Channel rows with fixed brand colors */}
      <div className="divide-y divide-slate-800/70">
        {ordered.map((item) => {
          const meta = CHANNEL_META[item.channel];
          const value = item[metric];
          const pct = total > 0 ? (value / total) * 100 : 0;
          const isActive = selectedChannel === item.channel;

          return (
            <button
              key={item.channel}
              type="button"
              onClick={() => onSelectChannel(isActive ? 'all' : item.channel)}
              className={`flex w-full items-center justify-between py-2.5 text-left text-xs transition-colors hover:bg-slate-800/30 ${
                isActive ? 'bg-slate-800/40' : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: meta.color }}
                />
                <span className="font-medium text-slate-200">{meta.label}</span>
              </div>
              <div className="flex items-center gap-4 font-mono tabular-nums">
                <span className="text-slate-300">
                  {metric === 'conversions'
                    ? formatNumber(value)
                    : formatCurrency(value, currency, fxRates, true)}
                </span>
                <span className="w-12 text-right text-slate-400">{pct.toFixed(1)}%</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
