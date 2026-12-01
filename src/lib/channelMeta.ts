import type { ChannelId, CurrencyCode } from '../types/analytics';

export interface ChannelMetaInfo {
  id: ChannelId;
  label: string;
  shortLabel: string;
  color: string;
  textColorClass: string;
  bgBarClass: string;
  dotColor: string;
  nativeSpendLabel: string;
}

// Fixed brand colors per PRD Section 8
export const CHANNEL_META: Record<ChannelId, ChannelMetaInfo> = {
  meta_ads: {
    id: 'meta_ads',
    label: 'Meta Ads',
    shortLabel: 'Meta',
    color: '#3B82F6',
    textColorClass: 'text-blue-400',
    bgBarClass: 'bg-blue-500',
    dotColor: '#3B82F6',
    nativeSpendLabel: 'Amount Spent',
  },
  google_ads: {
    id: 'google_ads',
    label: 'Google Ads',
    shortLabel: 'Google',
    color: '#10B981',
    textColorClass: 'text-emerald-400',
    bgBarClass: 'bg-emerald-500',
    dotColor: '#10B981',
    nativeSpendLabel: 'Cost',
  },
  linkedin_ads: {
    id: 'linkedin_ads',
    label: 'LinkedIn Ads',
    shortLabel: 'LinkedIn',
    color: '#6366F1',
    textColorClass: 'text-indigo-400',
    bgBarClass: 'bg-indigo-500',
    dotColor: '#6366F1',
    nativeSpendLabel: 'Total Spent',
  },
  tiktok_ads: {
    id: 'tiktok_ads',
    label: 'ShareChat & Moj Ads',
    shortLabel: 'Moj',
    color: '#F59E0B',
    textColorClass: 'text-amber-400',
    bgBarClass: 'bg-amber-500',
    dotColor: '#F59E0B',
    nativeSpendLabel: 'Cost',
  },
  organic: {
    id: 'organic',
    label: 'Organic & Content',
    shortLabel: 'Organic',
    color: '#14B8A6',
    textColorClass: 'text-teal-400',
    bgBarClass: 'bg-teal-500',
    dotColor: '#14B8A6',
    nativeSpendLabel: 'Non-Paid',
  },
};

export const CHANNEL_ORDER: ChannelId[] = [
  'google_ads',
  'meta_ads',
  'linkedin_ads',
  'tiktok_ads',
  'organic',
];

export const METRIC_DEFINITIONS: Record<string, { label: string; formula: string }> = {
  spend: {
    label: 'Total Ad Spend',
    formula: 'Normalized media cost across Meta ("Amount Spent"), Google ("Cost"), LinkedIn, and ShareChat/Moj in workspace currency.',
  },
  revenue: {
    label: 'Attributed Revenue',
    formula: 'CRM-verified closed-won & Razorpay/Shopify revenue attributed to marketing touchpoints within the active model.',
  },
  roas: {
    label: 'Blended ROAS',
    formula: 'Blended ROAS = Total Attributed Revenue / Total Ad Spend (includes organic revenue lift in blended total).',
  },
  cac: {
    label: 'Blended CAC',
    formula: 'Blended CAC = Total Ad Spend / Total New Customers Acquired.',
  },
  conversions: {
    label: 'Total Conversions',
    formula: 'Deduplicated qualified purchases and closed-won deals verified against HubSpot/Zoho & Razorpay.',
  },
  cvr: {
    label: 'Conversion Rate',
    formula: 'Conversion Rate = (Total Conversions / Total Ad & Organic Clicks) × 100.',
  },
  ctr: {
    label: 'Click-Through Rate (CTR)',
    formula: 'CTR = (Total Clicks / Total Impressions) × 100.',
  },
  cpc: {
    label: 'Cost Per Click (CPC)',
    formula: 'CPC = Total Ad Spend / Total Clicks.',
  },
  cpm: {
    label: 'Cost Per Mille (CPM)',
    formula: 'CPM = (Total Ad Spend / Total Impressions) × 1,000.',
  },
  cpa: {
    label: 'Cost Per Acquisition (CPA)',
    formula: 'CPA = Total Ad Spend / Attributed Conversions.',
  },
};

export function formatCurrency(
  amountUsd: number,
  currency: CurrencyCode,
  fxRates: Record<CurrencyCode, number>,
  compact = false
): string {
  const rate = fxRates[currency] ?? 1;
  const converted = amountUsd * rate;
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';

  if (compact) {
    const abs = Math.abs(converted);
    if (currency === 'INR') {
      if (abs >= 10_000_000) {
        return `₹${(converted / 10_000_000).toFixed(2)}Cr`;
      }
      if (abs >= 100_000) {
        return `₹${(converted / 100_000).toFixed(2)}L`;
      }
      if (abs >= 1_000) {
        return `₹${(converted / 1_000).toFixed(1)}k`;
      }
    } else {
      if (abs >= 1_000_000) {
        return `${symbol}${(converted / 1_000_000).toFixed(2)}M`;
      }
      if (abs >= 10_000) {
        return `${symbol}${(converted / 1_000).toFixed(1)}k`;
      }
    }
  }

  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: converted >= 1000 ? 0 : 2,
  }).format(converted);
}

export function formatNumber(n: number, compact = false): string {
  if (compact) {
    const abs = Math.abs(n);
    if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n);
}

export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
