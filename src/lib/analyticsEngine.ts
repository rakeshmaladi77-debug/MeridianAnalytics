import type {
  AttributionModel,
  AttributionWindow,
  ChannelId,
  CompareMode,
  DailyMetricRow,
  DatePreset,
  GlobalFilterState,
} from '../types/analytics';

const ANCHOR_DATE = '2026-12-01';

function parseUtcDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftDays(iso: string, deltaDays: number): string {
  const dt = parseUtcDate(iso);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return toIsoDate(dt);
}

export function resolveDateRange(
  preset: DatePreset,
  customStart: string,
  customEnd: string
): { start: string; end: string; label: string } {
  switch (preset) {
    case 'today':
      return { start: ANCHOR_DATE, end: ANCHOR_DATE, label: 'Today (Dec 1, 2026)' };
    case 'yesterday': {
      const y = shiftDays(ANCHOR_DATE, -1);
      return { start: y, end: y, label: 'Yesterday (Nov 30, 2026)' };
    }
    case '7d':
      return { start: shiftDays(ANCHOR_DATE, -6), end: ANCHOR_DATE, label: 'Last 7 Days' };
    case '30d':
      return { start: shiftDays(ANCHOR_DATE, -29), end: ANCHOR_DATE, label: 'Last 30 Days' };
    case 'mtd':
      return { start: '2026-11-01', end: '2026-11-30', label: 'Nov MTD Snapshot' };
    case 'qtd':
      return { start: '2026-10-01', end: ANCHOR_DATE, label: 'Q4 2026 QTD' };
    case 'ytd':
      return { start: '2026-01-01', end: ANCHOR_DATE, label: '2026 YTD' };
    case 'custom': {
      const s = customStart || shiftDays(ANCHOR_DATE, -29);
      const e = customEnd || ANCHOR_DATE;
      return s <= e
        ? { start: s, end: e, label: `${s} to ${e}` }
        : { start: e, end: s, label: `${e} to ${s}` };
    }
  }
}

export function resolveComparisonRange(
  start: string,
  end: string,
  compareMode: CompareMode
): { start: string; end: string } | null {
  if (compareMode === 'off') return null;
  if (compareMode === 'last_year') {
    return {
      start: shiftDays(start, -365),
      end: shiftDays(end, -365),
    };
  }
  const startDt = parseUtcDate(start);
  const endDt = parseUtcDate(end);
  const spanDays = Math.max(1, Math.round((endDt.getTime() - startDt.getTime()) / 86400000) + 1);
  return {
    start: shiftDays(start, -spanDays),
    end: shiftDays(start, -1),
  };
}

export function getAttributionMultiplier(
  channel: ChannelId,
  model: AttributionModel,
  window: AttributionWindow
): number {
  const windowFactor = window === '7d_click' ? 0.91 : window === '28d_1d' ? 1.0 : 1.09;

  const modelWeights: Record<AttributionModel, Record<ChannelId, number>> = {
    crm_verified: {
      meta_ads: 1.0,
      google_ads: 1.0,
      linkedin_ads: 1.0,
      tiktok_ads: 1.0,
      organic: 1.0,
    },
    platform_reported: {
      meta_ads: 1.18,
      google_ads: 1.06,
      linkedin_ads: 1.09,
      tiktok_ads: 1.24,
      organic: 1.0,
    },
    last_touch: {
      meta_ads: 0.92,
      google_ads: 1.16,
      linkedin_ads: 0.88,
      tiktok_ads: 0.78,
      organic: 1.14,
    },
    first_touch: {
      meta_ads: 1.15,
      google_ads: 0.84,
      linkedin_ads: 1.22,
      tiktok_ads: 1.32,
      organic: 1.05,
    },
    linear: {
      meta_ads: 1.04,
      google_ads: 0.99,
      linkedin_ads: 1.08,
      tiktok_ads: 1.06,
      organic: 1.07,
    },
  };

  return modelWeights[model][channel] * windowFactor;
}

export interface KpiSummary {
  spendUsd: number;
  revenueUsd: number;
  roas: number;
  paidOnlyRoas: number;
  paidOnlyRevenueUsd: number;
  paidOnlyCpaUsd: number;
  organicRevenueSharePct: number;
  cacUsd: number;
  conversions: number;
  cvrPct: number;
  impressions: number;
  clicks: number;
  ctrPct: number;
  cpcUsd: number;
  cpmUsd: number;
  cpaUsd: number;
  sessions: number;
  mqls: number;
  sqls: number;
  newCustomers: number;
}

export function filterMetricRows(
  rows: DailyMetricRow[],
  start: string,
  end: string,
  filters: Pick<GlobalFilterState, 'channel' | 'campaignQuery' | 'region' | 'device' | 'funnelStage'>,
  pinnedDate?: string | null
): DailyMetricRow[] {
  const q = filters.campaignQuery.trim().toLowerCase();
  return rows.filter((r) => {
    if (pinnedDate) {
      if (r.date !== pinnedDate) return false;
    } else if (r.date < start || r.date > end) {
      return false;
    }
    if (filters.channel !== 'all' && r.channel !== filters.channel) return false;
    if (filters.region !== 'all' && r.region !== filters.region) return false;
    if (filters.device !== 'all' && r.device !== filters.device) return false;
    if (filters.funnelStage !== 'all' && r.funnelStage !== filters.funnelStage) return false;
    if (
      q &&
      !r.campaignName.toLowerCase().includes(q) &&
      !r.adSetName.toLowerCase().includes(q) &&
      !r.creativeName.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
}

export function aggregateKpis(
  rows: DailyMetricRow[],
  attributionModel: AttributionModel = 'crm_verified',
  attributionWindow: AttributionWindow = '28d_1d'
): KpiSummary {
  let spendUsd = 0;
  let revenueUsd = 0;
  let paidOnlyRevenueUsd = 0;
  let paidOnlyConversions = 0;
  let conversions = 0;
  let impressions = 0;
  let clicks = 0;
  let sessions = 0;
  let mqls = 0;
  let sqls = 0;
  let newCustomers = 0;

  for (const r of rows) {
    const mult = getAttributionMultiplier(r.channel, attributionModel, attributionWindow);
    const conv =
      attributionModel === 'platform_reported'
        ? r.platformReportedConversions * (attributionWindow === '7d_click' ? 0.93 : attributionWindow === '90d_b2b' ? 1.07 : 1)
        : r.conversions * mult;
    const rev = r.revenueUsd * mult;

    spendUsd += r.spendUsd;
    revenueUsd += rev;
    if (r.channel !== 'organic') {
      paidOnlyRevenueUsd += rev;
      paidOnlyConversions += conv;
    }
    conversions += conv;
    impressions += r.impressions;
    clicks += r.clicks;
    sessions += r.sessions;
    mqls += r.mqls;
    sqls += r.sqls;
    newCustomers += r.newCustomers * mult;
  }

  const roas = spendUsd > 0 ? revenueUsd / spendUsd : 0;
  const paidOnlyRoas = spendUsd > 0 ? paidOnlyRevenueUsd / spendUsd : 0;
  const paidOnlyCpaUsd = paidOnlyConversions > 0 ? spendUsd / paidOnlyConversions : 0;
  const organicRevenueSharePct =
    revenueUsd > 0 ? ((revenueUsd - paidOnlyRevenueUsd) / revenueUsd) * 100 : 0;
  const cacUsd = newCustomers > 0 ? spendUsd / newCustomers : 0;
  const cvrPct = clicks > 0 ? (conversions / clicks) * 100 : 0;
  const ctrPct = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const cpcUsd = clicks > 0 ? spendUsd / clicks : 0;
  const cpmUsd = impressions > 0 ? (spendUsd / impressions) * 1000 : 0;
  const cpaUsd = conversions > 0 ? spendUsd / conversions : 0;

  return {
    spendUsd,
    revenueUsd,
    roas,
    paidOnlyRoas,
    paidOnlyRevenueUsd,
    paidOnlyCpaUsd,
    organicRevenueSharePct,
    cacUsd,
    conversions: Math.round(conversions),
    cvrPct,
    impressions,
    clicks,
    ctrPct,
    cpcUsd,
    cpmUsd,
    cpaUsd,
    sessions,
    mqls,
    sqls,
    newCustomers: Math.round(newCustomers),
  };
}

export interface DailySeriesPoint {
  date: string;
  spendUsd: number;
  revenueUsd: number;
  conversions: number;
  cpaUsd: number;
  roas: number;
  anomalyNote?: string;
}

export function buildDailySeries(
  rows: DailyMetricRow[],
  attributionModel: AttributionModel = 'crm_verified',
  attributionWindow: AttributionWindow = '28d_1d'
): DailySeriesPoint[] {
  const byDate = new Map<
    string,
    { spend: number; revenue: number; conversions: number; notes: string[] }
  >();

  for (const r of rows) {
    const mult = getAttributionMultiplier(r.channel, attributionModel, attributionWindow);
    const conv =
      attributionModel === 'platform_reported'
        ? r.platformReportedConversions
        : r.conversions * mult;
    const rev = r.revenueUsd * mult;

    const existing = byDate.get(r.date) ?? {
      spend: 0,
      revenue: 0,
      conversions: 0,
      notes: [],
    };
    existing.spend += r.spendUsd;
    existing.revenue += rev;
    existing.conversions += conv;
    if (r.anomalyNote && !existing.notes.includes(r.anomalyNote)) {
      existing.notes.push(r.anomalyNote);
    }
    byDate.set(r.date, existing);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({
      date,
      spendUsd: Math.round(v.spend),
      revenueUsd: Math.round(v.revenue),
      conversions: Math.round(v.conversions),
      cpaUsd: v.conversions > 0 ? v.spend / v.conversions : 0,
      roas: v.spend > 0 ? v.revenue / v.spend : 0,
      anomalyNote: v.notes[0],
    }));
}

export interface HierarchyNode {
  id: string;
  level: 'channel' | 'campaign' | 'adSet' | 'creative';
  name: string;
  channel: ChannelId;
  nativeSpendLabel?: string;
  impressions: number;
  clicks: number;
  ctrPct: number;
  cpcUsd: number;
  cpmUsd: number;
  spendUsd: number;
  conversions: number;
  cpaUsd: number;
  roas: number;
  revenueUsd: number;
  children?: HierarchyNode[];
}

export function buildPaidHierarchy(
  rows: DailyMetricRow[],
  attributionModel: AttributionModel,
  attributionWindow: AttributionWindow
): HierarchyNode[] {
  type Bucket = {
    name: string;
    channel: ChannelId;
    impressions: number;
    clicks: number;
    spendUsd: number;
    conversions: number;
    revenueUsd: number;
  };

  const addTo = (map: Map<string, Bucket>, key: string, name: string, channel: ChannelId, r: DailyMetricRow) => {
    const mult = getAttributionMultiplier(r.channel, attributionModel, attributionWindow);
    const conv =
      attributionModel === 'platform_reported'
        ? r.platformReportedConversions
        : r.conversions * mult;
    const rev = r.revenueUsd * mult;

    const b = map.get(key) ?? {
      name,
      channel,
      impressions: 0,
      clicks: 0,
      spendUsd: 0,
      conversions: 0,
      revenueUsd: 0,
    };
    b.impressions += r.impressions;
    b.clicks += r.clicks;
    b.spendUsd += r.spendUsd;
    b.conversions += conv;
    b.revenueUsd += rev;
    map.set(key, b);
  };

  const finalize = (
    id: string,
    level: HierarchyNode['level'],
    b: Bucket,
    children?: HierarchyNode[]
  ): HierarchyNode => ({
    id,
    level,
    name: b.name,
    channel: b.channel,
    impressions: b.impressions,
    clicks: b.clicks,
    ctrPct: b.impressions > 0 ? (b.clicks / b.impressions) * 100 : 0,
    cpcUsd: b.clicks > 0 ? b.spendUsd / b.clicks : 0,
    cpmUsd: b.impressions > 0 ? (b.spendUsd / b.impressions) * 1000 : 0,
    spendUsd: b.spendUsd,
    conversions: Math.round(b.conversions),
    cpaUsd: b.conversions > 0 ? b.spendUsd / b.conversions : 0,
    roas: b.spendUsd > 0 ? b.revenueUsd / b.spendUsd : 0,
    revenueUsd: b.revenueUsd,
    children,
  });

  const channelMap = new Map<string, Bucket>();
  const campaignMap = new Map<string, Bucket>();
  const adSetMap = new Map<string, Bucket>();
  const creativeMap = new Map<string, Bucket>();

  for (const r of rows) {
    addTo(channelMap, r.channel, r.channel, r.channel, r);
    addTo(campaignMap, `${r.channel}::${r.campaignId}`, r.campaignName, r.channel, r);
    addTo(adSetMap, `${r.channel}::${r.campaignId}::${r.adSetId}`, r.adSetName, r.channel, r);
    addTo(
      creativeMap,
      `${r.channel}::${r.campaignId}::${r.adSetId}::${r.creativeId}`,
      r.creativeName,
      r.channel,
      r
    );
  }

  return Array.from(channelMap.entries()).map(([chKey, chBucket]) => {
    const chCampaigns = Array.from(campaignMap.entries())
      .filter(([k]) => k.startsWith(`${chKey}::`))
      .map(([cmpKey, cmpBucket]) => {
        const cmpAdSets = Array.from(adSetMap.entries())
          .filter(([k]) => k.startsWith(`${cmpKey}::`))
          .map(([asKey, asBucket]) => {
            const asCreatives = Array.from(creativeMap.entries())
              .filter(([k]) => k.startsWith(`${asKey}::`))
              .map(([crKey, crBucket]) => finalize(crKey, 'creative', crBucket));
            return finalize(asKey, 'adSet', asBucket, asCreatives);
          });
        return finalize(cmpKey, 'campaign', cmpBucket, cmpAdSets);
      });
    return finalize(chKey, 'channel', chBucket, chCampaigns);
  });
}

export function calcPctDelta(current: number, previous: number | null): number | null {
  if (previous === null || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
