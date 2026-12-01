export type ChannelId =
  | 'meta_ads'
  | 'google_ads'
  | 'linkedin_ads'
  | 'tiktok_ads'
  | 'organic';

export type CurrencyCode = 'USD' | 'EUR' | 'INR';

export type DatePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'mtd'
  | 'qtd'
  | 'ytd'
  | 'custom';

export type CompareMode = 'off' | 'previous_period' | 'last_year';

export type RegionFilter =
  | 'all'
  | 'Metro Tier-1 (MUM/BLR/DEL)'
  | 'South India'
  | 'West India'
  | 'North & East India';
export type DeviceFilter = 'all' | 'Desktop' | 'Mobile' | 'Tablet';
export type FunnelStageFilter =
  | 'all'
  | 'Awareness'
  | 'Consideration'
  | 'Conversion'
  | 'Retention';

export type AttributionModel =
  | 'last_touch'
  | 'first_touch'
  | 'linear'
  | 'platform_reported'
  | 'crm_verified';

export type AttributionWindow = '7d_click' | '28d_1d' | '90d_b2b';

export type WorkspaceRole = 'Admin' | 'Editor' | 'Viewer';

export type DashboardView =
  | 'executive'
  | 'paid'
  | 'funnel'
  | 'organic'
  | 'connectors'
  | 'alerts';

export interface DailyMetricRow {
  date: string; // YYYY-MM-DD
  channel: ChannelId;
  campaignId: string;
  campaignName: string;
  adSetId: string;
  adSetName: string;
  creativeId: string;
  creativeName: string;
  region: Exclude<RegionFilter, 'all'>;
  device: Exclude<DeviceFilter, 'all'>;
  funnelStage: Exclude<FunnelStageFilter, 'all'>;
  impressions: number;
  clicks: number;
  sessions: number;
  mqls: number;
  sqls: number;
  conversions: number; // closed-won / purchases (CRM-verified baseline)
  platformReportedConversions: number;
  spendUsd: number;
  revenueUsd: number;
  newCustomers: number;
  anomalyNote?: string;
}

export interface CreativeAsset {
  id: string;
  name: string;
  channel: ChannelId;
  campaignName: string;
  adSetName: string;
  format: 'Static Image' | 'Carousel' | 'Video 15s' | 'Lead Form' | 'Text + Link';
  imageUrl?: string;
  headline: string;
  primaryCta: string;
  frequency: number;
  fatigueStatus: 'Healthy' | 'Watch' | 'Fatigued';
  fatigueReason?: string;
  ctrTrend7d: number[]; // 7-day CTR %
  cpaTrend7d: number[]; // 7-day CPA USD
}

export interface OrganicLandingPage {
  id: string;
  path: string;
  title: string;
  topic: string;
  sessions: number;
  bounceRate: number;
  engagementRate: number;
  avgTimeOnPageSec: number;
  mqls: number;
  conversionRate: number;
  pipelineUsd: number;
}

export interface SearchKeyword {
  id: string;
  keyword: string;
  position: number;
  positionDelta: number;
  impressions: number;
  clicks: number;
  ctr: number;
  impressionShare: number;
  conversions: number;
}

export interface EmailCampaign {
  id: string;
  name: string;
  platform: 'Klaviyo' | 'HubSpot';
  sentDate: string;
  recipients: number;
  openRate: number;
  clickRate: number;
  unsubscribeRate: number;
  attributedRevenueUsd: number;
}

export interface ConnectorIntegration {
  id: string;
  name: string;
  category: 'Paid Media' | 'Web & App Analytics' | 'CRM & Email' | 'E-Commerce';
  status: 'Connected' | 'Syncing' | 'Action Required';
  cadence: 'Hourly' | 'Daily';
  lastSyncedAt: string;
  rowsSynced24h: number;
  accountLabel: string;
  apiVersion: string;
  nativeTotalSpendUsd?: number;
  dashboardTotalSpendUsd?: number;
  nativeConversions?: number;
  dashboardConversions?: number;
}

export interface UnmappedUtmRecord {
  id: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  sessions: number;
  spendUsd: number;
  conversions: number;
  suggestedChannel: ChannelId;
  resolved: boolean;
}

export interface AlertRule {
  id: string;
  name: string;
  metric: 'CPA' | 'Daily Spend' | 'ROAS' | 'Zero-Spend Flight' | 'CTR';
  condition: 'increases_gt' | 'exceeds_pct' | 'drops_below' | 'zero_spend_hours';
  thresholdValue: number;
  thresholdUnit: '%' | 'USD' | 'x' | 'hours';
  channelScope: ChannelId | 'all';
  delivery: 'Slack #growth-alerts' | 'Email Leadership' | 'Slack + Email';
  enabled: boolean;
  lastEvaluatedAt: string;
}

export interface TriggeredAlert {
  id: string;
  ruleId: string;
  ruleName: string;
  severity: 'critical' | 'warning';
  channel: ChannelId;
  campaignName: string;
  triggeredAt: string;
  summary: string;
  metricDelta: string;
  acknowledged: boolean;
  deliveryChannel: string;
}

export interface ScheduledReport {
  id: string;
  title: string;
  cadence: 'Weekly (Mon 08:00)' | 'Monthly (1st 08:00)';
  recipients: string;
  includedViews: string[];
  format: 'PDF Snapshot' | 'Interactive Link + CSV';
  lastSentAt: string;
  enabled: boolean;
}

export interface GlobalFilterState {
  datePreset: DatePreset;
  customStart: string;
  customEnd: string;
  compareMode: CompareMode;
  channel: ChannelId | 'all';
  campaignQuery: string;
  region: RegionFilter;
  device: DeviceFilter;
  funnelStage: FunnelStageFilter;
  currency: CurrencyCode;
  timezone: string;
  pinnedDate: string | null;
}

export interface WorkspacePayload {
  workspaceName: string;
  monthlyBudgetUsd: number;
  channelBudgetsUsd: Record<ChannelId, number>;
  fxRates: Record<CurrencyCode, number>;
  dailyRows: DailyMetricRow[];
  creatives: CreativeAsset[];
  organicPages: OrganicLandingPage[];
  searchKeywords: SearchKeyword[];
  emailCampaigns: EmailCampaign[];
  connectors: ConnectorIntegration[];
  unmappedUtms: UnmappedUtmRecord[];
  alertRules: AlertRule[];
  triggeredAlerts: TriggeredAlert[];
  scheduledReports: ScheduledReport[];
}

export interface AiQueryResponse {
  answerSummary: string;
  keyDrivers: Array<{
    metric: string;
    observation: string;
    impact: string;
  }>;
  recommendedActions: string[];
  referencedCampaigns: string[];
  confidenceNote: string;
}
