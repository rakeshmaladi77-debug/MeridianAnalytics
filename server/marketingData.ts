import type {
  AlertRule,
  ChannelId,
  ConnectorIntegration,
  CreativeAsset,
  DailyMetricRow,
  EmailCampaign,
  OrganicLandingPage,
  RegionFilter,
  ScheduledReport,
  SearchKeyword,
  TriggeredAlert,
  UnmappedUtmRecord,
  WorkspacePayload,
} from '../src/types/analytics.ts';

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function formatDateIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface CampaignBlueprint {
  channel: ChannelId;
  campaignId: string;
  campaignName: string;
  adSetId: string;
  adSetName: string;
  creativeId: string;
  creativeName: string;
  region: Exclude<RegionFilter, 'all'>;
  device: 'Desktop' | 'Mobile' | 'Tablet';
  funnelStage: 'Awareness' | 'Consideration' | 'Conversion' | 'Retention';
  baseDailySpend: number; // stored in USD baseline, converted to INR via fxRate 84.5
  baseCpm: number;
  baseCtr: number;
  baseCvr: number;
  avgOrderValue: number;
  platformInflation: number;
}

const BLUEPRINTS: CampaignBlueprint[] = [
  // Meta Ads India
  {
    channel: 'meta_ads',
    campaignId: 'cmp_meta_retarget',
    campaignName: 'Meta India · Q4 High-Intent Retargeting',
    adSetId: 'as_meta_rt_1',
    adSetName: 'Pricing & UPI Checkout Visitors (14D)',
    creativeId: 'cr_b2b_workflow',
    creativeName: 'Workflow Automation Laptop Showcase',
    region: 'Metro Tier-1 (MUM/BLR/DEL)',
    device: 'Desktop',
    funnelStage: 'Conversion',
    baseDailySpend: 1620,
    baseCpm: 14.5,
    baseCtr: 0.0215,
    baseCvr: 0.049,
    avgOrderValue: 485,
    platformInflation: 1.18,
  },
  {
    channel: 'meta_ads',
    campaignId: 'cmp_meta_retarget',
    campaignName: 'Meta India · Q4 High-Intent Retargeting',
    adSetId: 'as_meta_rt_2',
    adSetName: 'Reels & Demo Viewers 75% (South India)',
    creativeId: 'cr_studio_demo',
    creativeName: 'Bengaluru Growth Team Walkthrough',
    region: 'South India',
    device: 'Mobile',
    funnelStage: 'Conversion',
    baseDailySpend: 890,
    baseCpm: 11.2,
    baseCtr: 0.0175,
    baseCvr: 0.038,
    avgOrderValue: 440,
    platformInflation: 1.22,
  },
  {
    channel: 'meta_ads',
    campaignId: 'cmp_meta_prospect',
    campaignName: 'Meta India · Lookalike 2% D2C & SaaS',
    adSetId: 'as_meta_pr_1',
    adSetName: 'Marketing Heads & Founders (Mumbai/Pune)',
    creativeId: 'cr_annual_benchmark',
    creativeName: '2026 India Growth Benchmark Flat-Lay',
    region: 'West India',
    device: 'Mobile',
    funnelStage: 'Awareness',
    baseDailySpend: 1180,
    baseCpm: 9.8,
    baseCtr: 0.0152,
    baseCvr: 0.026,
    avgOrderValue: 410,
    platformInflation: 1.15,
  },
  // Google Ads India
  {
    channel: 'google_ads',
    campaignId: 'cmp_goog_nonbrand',
    campaignName: 'Google India · Search Non-Brand Core',
    adSetId: 'as_goog_nb_1',
    adSetName: 'Marketing Attribution Software India',
    creativeId: 'cr_goog_rsa_1',
    creativeName: 'RSA · Single Source of Truth (INR)',
    region: 'Metro Tier-1 (MUM/BLR/DEL)',
    device: 'Desktop',
    funnelStage: 'Conversion',
    baseDailySpend: 2150,
    baseCpm: 24.0,
    baseCtr: 0.048,
    baseCvr: 0.064,
    avgOrderValue: 540,
    platformInflation: 1.05,
  },
  {
    channel: 'google_ads',
    campaignId: 'cmp_goog_brand',
    campaignName: 'Google India · Brand Defense Exact',
    adSetId: 'as_goog_br_1',
    adSetName: 'Meridian India Exact Match',
    creativeId: 'cr_goog_rsa_2',
    creativeName: 'RSA · Official Platform Demo',
    region: 'North & East India',
    device: 'Desktop',
    funnelStage: 'Retention',
    baseDailySpend: 760,
    baseCpm: 12.5,
    baseCtr: 0.115,
    baseCvr: 0.094,
    avgOrderValue: 510,
    platformInflation: 1.03,
  },
  {
    channel: 'google_ads',
    campaignId: 'cmp_goog_pmax',
    campaignName: 'Google India · PMax Tier-1 & Tier-2 Cities',
    adSetId: 'as_goog_pm_1',
    adSetName: 'Cross-Network Intent (BLR/HYD/CHN)',
    creativeId: 'cr_mobile_commerce',
    creativeName: 'Mobile Executive Telemetry Creative',
    region: 'South India',
    device: 'Mobile',
    funnelStage: 'Consideration',
    baseDailySpend: 1120,
    baseCpm: 11.4,
    baseCtr: 0.023,
    baseCvr: 0.041,
    avgOrderValue: 465,
    platformInflation: 1.11,
  },
  // LinkedIn Ads India
  {
    channel: 'linkedin_ads',
    campaignId: 'cmp_li_abm',
    campaignName: 'LinkedIn India · Enterprise ABM Tier-1',
    adSetId: 'as_li_abm_1',
    adSetName: 'CMO & VP Growth (NCR / BLR / MUM)',
    creativeId: 'cr_annual_benchmark',
    creativeName: '2026 India Growth Benchmark Flat-Lay',
    region: 'Metro Tier-1 (MUM/BLR/DEL)',
    device: 'Desktop',
    funnelStage: 'Consideration',
    baseDailySpend: 1340,
    baseCpm: 36.0,
    baseCtr: 0.0124,
    baseCvr: 0.054,
    avgOrderValue: 820,
    platformInflation: 1.09,
  },
  {
    channel: 'linkedin_ads',
    campaignId: 'cmp_li_retarget',
    campaignName: 'LinkedIn India · Pipeline Acceleration',
    adSetId: 'as_li_ret_1',
    adSetName: 'Open Zoho/HubSpot Opportunity Accounts',
    creativeId: 'cr_b2b_workflow',
    creativeName: 'Workflow Automation Laptop Showcase',
    region: 'West India',
    device: 'Tablet',
    funnelStage: 'Conversion',
    baseDailySpend: 680,
    baseCpm: 31.5,
    baseCtr: 0.0138,
    baseCvr: 0.059,
    avgOrderValue: 790,
    platformInflation: 1.07,
  },
  // ShareChat & Moj Ads (vernacular short-video reach across India)
  {
    channel: 'tiktok_ads',
    campaignId: 'cmp_moj_prospect',
    campaignName: 'ShareChat & Moj · Vernacular Founders Video',
    adSetId: 'as_moj_pr_1',
    adSetName: 'D2C Operators & Regional Agencies',
    creativeId: 'cr_moj_ugc_1',
    creativeName: '15s Hindi/English Attribution Walkthrough',
    region: 'North & East India',
    device: 'Mobile',
    funnelStage: 'Awareness',
    baseDailySpend: 610,
    baseCpm: 6.4,
    baseCtr: 0.0172,
    baseCvr: 0.022,
    avgOrderValue: 340,
    platformInflation: 1.24,
  },
  // Organic & Content India
  {
    channel: 'organic',
    campaignId: 'cmp_org_seo',
    campaignName: 'Organic India · Search & Content Hub',
    adSetId: 'as_org_seo_1',
    adSetName: 'GST, UPI & Attribution Pillar Guides',
    creativeId: 'cr_org_guide_1',
    creativeName: 'INR ROAS & Payback Calculator Pillar',
    region: 'Metro Tier-1 (MUM/BLR/DEL)',
    device: 'Desktop',
    funnelStage: 'Consideration',
    baseDailySpend: 0,
    baseCpm: 0,
    baseCtr: 0.056,
    baseCvr: 0.046,
    avgOrderValue: 520,
    platformInflation: 1.0,
  },
  {
    channel: 'organic',
    campaignId: 'cmp_org_email',
    campaignName: 'Organic India · Klaviyo & HubSpot Lifecycle',
    adSetId: 'as_org_em_1',
    adSetName: 'MQL Nurture Sequence (IST Morning)',
    creativeId: 'cr_org_email_1',
    creativeName: 'India Growth Weekly Digest Template',
    region: 'South India',
    device: 'Desktop',
    funnelStage: 'Retention',
    baseDailySpend: 0,
    baseCpm: 0,
    baseCtr: 0.041,
    baseCvr: 0.071,
    avgOrderValue: 575,
    platformInflation: 1.0,
  },
];

function generateDailyRows(): DailyMetricRow[] {
  const anchor = new Date(Date.UTC(2026, 11, 1));
  const rows: DailyMetricRow[] = [];

  for (let offset = 399; offset >= 0; offset--) {
    const dt = new Date(anchor.getTime() - offset * 86400000);
    const dateStr = formatDateIso(dt);
    const dayOfWeek = dt.getUTCDay();
    const weekendFactor = dayOfWeek === 0 || dayOfWeek === 6 ? 0.86 : 1.06;
    const yearGrowth = 0.82 + ((400 - offset) / 400) * 0.28;

    for (let bIdx = 0; bIdx < BLUEPRINTS.length; bIdx++) {
      const bp = BLUEPRINTS[bIdx];
      const seed = offset * 37 + bIdx * 13;
      const noiseA = 0.88 + seededNoise(seed) * 0.24;
      const noiseB = 0.9 + seededNoise(seed + 5) * 0.22;

      let spend = bp.baseDailySpend * weekendFactor * yearGrowth * noiseA;
      let ctr = bp.baseCtr * (0.92 + seededNoise(seed + 11) * 0.16);
      let cvr = bp.baseCvr * (0.9 + seededNoise(seed + 17) * 0.2);
      let anomalyNote: string | undefined;

      // 1. Last Tuesday (2026-11-24): Meta India Retargeting creative fatigue + auction CPA spike
      if (dateStr === '2026-11-24' && bp.campaignId === 'cmp_meta_retarget') {
        spend *= 1.32;
        ctr *= 0.68;
        cvr *= 0.62;
        anomalyNote =
          'CPA surged +41% on Meta India Retargeting due to frequency saturation (4.8x) and Year-End sale auction CPM inflation.';
      }
      // 2. 2026-11-28: Google Search India Non-Brand conversion lift
      if (dateStr === '2026-11-28' && bp.campaignId === 'cmp_goog_nonbrand') {
        cvr *= 1.38;
        anomalyNote = 'Higher exact-match impression share in Mumbai & Bengaluru drove a +34% lift in SQL conversions.';
      }
      // 3. 2026-11-30: ShareChat & Moj RBI e-mandate / billing hold caused 6-hour zero-spend pause (US-3)
      if (dateStr === '2026-11-30' && bp.campaignId === 'cmp_moj_prospect') {
        spend *= 0.48;
        anomalyNote = '6-hour zero-spend flight detected between 09:30–15:30 IST due to corporate card RBI e-mandate limit.';
      }

      const impressions =
        bp.channel === 'organic'
          ? Math.round((13500 + bIdx * 1900) * weekendFactor * yearGrowth * noiseA)
          : Math.max(1500, Math.round((spend / Math.max(1, bp.baseCpm)) * 1000));

      const clicks = Math.max(18, Math.round(impressions * ctr));
      const sessions = Math.round(clicks * (bp.channel === 'organic' ? 0.96 : 0.87 * noiseB));
      const mqls = Math.max(2, Math.round(sessions * (cvr * 2.15)));
      const sqls = Math.max(1, Math.round(mqls * 0.56));
      const conversions = Math.max(1, Math.round(clicks * cvr));
      const platformReportedConversions = Math.round(conversions * bp.platformInflation);
      const revenue = Math.round(conversions * bp.avgOrderValue * (0.94 + seededNoise(seed + 23) * 0.14));
      const newCustomers = Math.max(1, Math.round(conversions * 0.82));

      rows.push({
        date: dateStr,
        channel: bp.channel,
        campaignId: bp.campaignId,
        campaignName: bp.campaignName,
        adSetId: bp.adSetId,
        adSetName: bp.adSetName,
        creativeId: bp.creativeId,
        creativeName: bp.creativeName,
        region: bp.region,
        device: bp.device,
        funnelStage: bp.funnelStage,
        impressions,
        clicks,
        sessions,
        mqls,
        sqls,
        conversions,
        platformReportedConversions,
        spendUsd: Math.round(spend * 100) / 100,
        revenueUsd: revenue,
        newCustomers,
        ...(anomalyNote ? { anomalyNote } : {}),
      });
    }
  }

  return rows;
}

export function createInitialWorkspaceState(): WorkspacePayload {
  const dailyRows = generateDailyRows();

  const creatives: CreativeAsset[] = [
    {
      id: 'cr_b2b_workflow',
      name: 'Workflow Automation Laptop Showcase',
      channel: 'meta_ads',
      campaignName: 'Meta India · Q4 High-Intent Retargeting',
      adSetName: 'Pricing & UPI Checkout Visitors (14D)',
      format: 'Static Image',
      imageUrl: '/src/assets/images/creative_b2b_workflow_1796142835577.jpg',
      headline: 'Automate multi-channel ROAS reporting in INR — zero spreadsheets',
      primaryCta: 'Start Free Workspace',
      frequency: 4.8,
      fatigueStatus: 'Fatigued',
      fatigueReason: 'CTR declined -29% over 7 days while CPA rose +34% at 4.8x frequency across NCR & Mumbai.',
      ctrTrend7d: [2.21, 2.14, 1.98, 1.85, 1.62, 1.54, 1.51],
      cpaTrend7d: [98, 102, 109, 118, 134, 131, 132],
    },
    {
      id: 'cr_annual_benchmark',
      name: '2026 India Growth Benchmark Flat-Lay',
      channel: 'linkedin_ads',
      campaignName: 'LinkedIn India · Enterprise ABM Tier-1',
      adSetName: 'CMO & VP Growth (NCR / BLR / MUM)',
      format: 'Lead Form',
      imageUrl: '/src/assets/images/creative_annual_benchmark_1796142835858.jpg',
      headline: '2026 India SaaS & D2C Attribution Benchmark Study',
      primaryCta: 'Download Report',
      frequency: 2.1,
      fatigueStatus: 'Healthy',
      ctrTrend7d: [1.12, 1.15, 1.18, 1.21, 1.24, 1.22, 1.26],
      cpaTrend7d: [148, 144, 142, 139, 136, 138, 134],
    },
    {
      id: 'cr_studio_demo',
      name: 'Bengaluru Growth Team Walkthrough',
      channel: 'meta_ads',
      campaignName: 'Meta India · Q4 High-Intent Retargeting',
      adSetName: 'Reels & Demo Viewers 75% (South India)',
      format: 'Video 15s',
      imageUrl: '/src/assets/images/creative_studio_demo_1796142835490.jpg',
      headline: 'See how Indian RevOps teams cut MIS reporting from 8h to 20m',
      primaryCta: 'Book Live Demo',
      frequency: 3.4,
      fatigueStatus: 'Watch',
      fatigueReason: 'Frequency approaching 3.5x threshold; CPA +11% vs prior 7D baseline.',
      ctrTrend7d: [1.74, 1.7, 1.66, 1.61, 1.54, 1.52, 1.49],
      cpaTrend7d: [108, 110, 112, 115, 119, 118, 120],
    },
    {
      id: 'cr_mobile_commerce',
      name: 'Mobile Executive Telemetry Creative',
      channel: 'google_ads',
      campaignName: 'Google India · PMax Tier-1 & Tier-2 Cities',
      adSetName: 'Cross-Network Intent (BLR/HYD/CHN)',
      format: 'Carousel',
      imageUrl: '/src/assets/images/creative_mobile_commerce_1796142836653.jpg',
      headline: 'Hourly ad spend pacing & UPI/Razorpay attribution on every channel',
      primaryCta: 'Explore Connectors',
      frequency: 1.9,
      fatigueStatus: 'Healthy',
      ctrTrend7d: [2.05, 2.08, 2.14, 2.19, 2.24, 2.22, 2.28],
      cpaTrend7d: [96, 95, 92, 91, 89, 90, 88],
    },
    {
      id: 'cr_goog_rsa_1',
      name: 'RSA · Single Source of Truth (INR)',
      channel: 'google_ads',
      campaignName: 'Google India · Search Non-Brand Core',
      adSetName: 'Marketing Attribution Software India',
      format: 'Text + Link',
      headline: 'Multi-Channel Analytics India | Verified Razorpay & CRM Attribution',
      primaryCta: 'Compare Attribution',
      frequency: 1.4,
      fatigueStatus: 'Healthy',
      ctrTrend7d: [4.4, 4.5, 4.55, 4.62, 4.71, 4.68, 4.76],
      cpaTrend7d: [79, 78, 77, 75, 73, 74, 72],
    },
    {
      id: 'cr_moj_ugc_1',
      name: '15s Hindi/English Attribution Walkthrough',
      channel: 'tiktok_ads',
      campaignName: 'ShareChat & Moj · Vernacular Founders Video',
      adSetName: 'D2C Operators & Regional Agencies',
      format: 'Video 15s',
      headline: 'Why Ad Manager ROAS never matches your Razorpay settlements',
      primaryCta: 'Run Free Audit',
      frequency: 3.1,
      fatigueStatus: 'Watch',
      fatigueReason: '6-hour spend pause from RBI e-mandate limit affected pacing; monitor CPA recovery.',
      ctrTrend7d: [1.82, 1.79, 1.75, 1.69, 1.64, 1.58, 1.61],
      cpaTrend7d: [91, 93, 95, 97, 102, 106, 103],
    },
  ];

  const organicPages: OrganicLandingPage[] = [
    {
      id: 'op_1',
      path: '/guides/india-multi-touch-attribution-models',
      title: 'First-Touch vs. Linear vs. CRM-Verified Attribution for Indian D2C & SaaS',
      topic: 'Attribution',
      sessions: 21420,
      bounceRate: 33.4,
      engagementRate: 66.6,
      avgTimeOnPageSec: 268,
      mqls: 642,
      conversionRate: 3.45,
      pipelineUsd: 294000,
    },
    {
      id: 'op_2',
      path: '/tools/inr-blended-roas-cac-calculator',
      title: 'Interactive INR Blended ROAS, GST & Payback Calculator',
      topic: 'Unit Economics',
      sessions: 17850,
      bounceRate: 27.9,
      engagementRate: 72.1,
      avgTimeOnPageSec: 324,
      mqls: 618,
      conversionRate: 3.98,
      pipelineUsd: 312500,
    },
    {
      id: 'op_3',
      path: '/blog/utm-taxonomy-india-agencies-template',
      title: 'UTM Governance Blueprint for Indian Performance Agencies',
      topic: 'Marketing Ops',
      sessions: 12490,
      bounceRate: 38.6,
      engagementRate: 61.4,
      avgTimeOnPageSec: 218,
      mqls: 365,
      conversionRate: 3.12,
      pipelineUsd: 168200,
    },
    {
      id: 'op_4',
      path: '/integrations/ga4-razorpay-hubspot-revenue-sync',
      title: 'Connecting GA4 Sessions to Razorpay & HubSpot Closed-Won Revenue',
      topic: 'Integrations',
      sessions: 11240,
      bounceRate: 30.8,
      engagementRate: 69.2,
      avgTimeOnPageSec: 249,
      mqls: 438,
      conversionRate: 4.31,
      pipelineUsd: 245000,
    },
    {
      id: 'op_5',
      path: '/benchmarks/q4-india-festive-paid-cpa',
      title: 'Q4 India Festive & Year-End Paid Social & Search CPA Benchmarks',
      topic: 'Research',
      sessions: 9610,
      bounceRate: 40.9,
      engagementRate: 59.1,
      avgTimeOnPageSec: 198,
      mqls: 254,
      conversionRate: 2.86,
      pipelineUsd: 121800,
    },
  ];

  const searchKeywords: SearchKeyword[] = [
    {
      id: 'kw_1',
      keyword: 'marketing attribution dashboard india',
      position: 2.1,
      positionDelta: 1.4,
      impressions: 46800,
      clicks: 4120,
      ctr: 8.8,
      impressionShare: 66.2,
      conversions: 228,
    },
    {
      id: 'kw_2',
      keyword: 'cross channel roas reporting inr',
      position: 2.8,
      positionDelta: 0.9,
      impressions: 34200,
      clicks: 2690,
      ctr: 7.87,
      impressionShare: 60.4,
      conversions: 179,
    },
    {
      id: 'kw_3',
      keyword: 'razorpay ga4 conversion tracking sync',
      position: 1.6,
      positionDelta: 0.6,
      impressions: 22800,
      clicks: 2640,
      ctr: 11.58,
      impressionShare: 76.5,
      conversions: 210,
    },
    {
      id: 'kw_4',
      keyword: 'automated ad spend pacing alerts',
      position: 3.9,
      positionDelta: -0.3,
      impressions: 16400,
      clicks: 1040,
      ctr: 6.34,
      impressionShare: 48.2,
      conversions: 84,
    },
    {
      id: 'kw_5',
      keyword: 'blended cac formula d2c india',
      position: 2.5,
      positionDelta: 1.7,
      impressions: 29900,
      clicks: 2310,
      ctr: 7.73,
      impressionShare: 63.1,
      conversions: 146,
    },
  ];

  const emailCampaigns: EmailCampaign[] = [
    {
      id: 'em_1',
      name: 'Q4 India Attribution Benchmark Executive Digest',
      platform: 'HubSpot',
      sentDate: '2026-11-29',
      recipients: 21450,
      openRate: 45.6,
      clickRate: 7.1,
      unsubscribeRate: 0.13,
      attributedRevenueUsd: 48200,
    },
    {
      id: 'em_2',
      name: 'Trial Onboarding · Connect Meta + GA4 + Razorpay in 3 Mins',
      platform: 'Klaviyo',
      sentDate: '2026-11-27',
      recipients: 7420,
      openRate: 57.8,
      clickRate: 11.6,
      unsubscribeRate: 0.08,
      attributedRevenueUsd: 31900,
    },
    {
      id: 'em_3',
      name: 'Creative Fatigue Playbook for Bengaluru & Mumbai Teams',
      platform: 'HubSpot',
      sentDate: '2026-11-24',
      recipients: 22300,
      openRate: 40.2,
      clickRate: 5.6,
      unsubscribeRate: 0.17,
      attributedRevenueUsd: 26400,
    },
    {
      id: 'em_4',
      name: 'Year-End Annual GST-Invoice Upgrade Offer',
      platform: 'Klaviyo',
      sentDate: '2026-11-20',
      recipients: 4680,
      openRate: 49.4,
      clickRate: 9.2,
      unsubscribeRate: 0.19,
      attributedRevenueUsd: 39750,
    },
  ];

  const connectors: ConnectorIntegration[] = [
    {
      id: 'conn_google_ads',
      name: 'Google Ads India',
      category: 'Paid Media',
      status: 'Connected',
      cadence: 'Hourly',
      lastSyncedAt: '2026-12-01T08:15:00Z',
      rowsSynced24h: 14820,
      accountLabel: 'MCC 482-910-3341 (INR · IST)',
      apiVersion: 'Google Ads API v18',
      nativeTotalSpendUsd: 121420.5,
      dashboardTotalSpendUsd: 121310.0,
      nativeConversions: 2348,
      dashboardConversions: 2342,
    },
    {
      id: 'conn_meta_ads',
      name: 'Meta Ads India (FB & IG)',
      category: 'Paid Media',
      status: 'Connected',
      cadence: 'Hourly',
      lastSyncedAt: '2026-12-01T08:18:00Z',
      rowsSynced24h: 22410,
      accountLabel: 'act_89201445102 (INR)',
      apiVersion: 'Marketing API v21.0',
      nativeTotalSpendUsd: 110890.0,
      dashboardTotalSpendUsd: 110742.0,
      nativeConversions: 1624,
      dashboardConversions: 1619,
    },
    {
      id: 'conn_linkedin_ads',
      name: 'LinkedIn Ads India',
      category: 'Paid Media',
      status: 'Connected',
      cadence: 'Hourly',
      lastSyncedAt: '2026-12-01T08:12:00Z',
      rowsSynced24h: 4920,
      accountLabel: 'Meridian India Enterprise (INR)',
      apiVersion: 'LinkedIn Marketing 202609',
      nativeTotalSpendUsd: 60740.0,
      dashboardTotalSpendUsd: 60695.0,
      nativeConversions: 541,
      dashboardConversions: 540,
    },
    {
      id: 'conn_moj_ads',
      name: 'ShareChat & Moj Ads',
      category: 'Paid Media',
      status: 'Action Required',
      cadence: 'Hourly',
      lastSyncedAt: '2026-12-01T07:50:00Z',
      rowsSynced24h: 3180,
      accountLabel: 'adv_in_719044128 (INR)',
      apiVersion: 'ShareChat Ads v2.1',
      nativeTotalSpendUsd: 18410.0,
      dashboardTotalSpendUsd: 18365.0,
      nativeConversions: 214,
      dashboardConversions: 213,
    },
    {
      id: 'conn_ga4',
      name: 'Google Analytics 4',
      category: 'Web & App Analytics',
      status: 'Connected',
      cadence: 'Hourly',
      lastSyncedAt: '2026-12-01T08:20:00Z',
      rowsSynced24h: 64120,
      accountLabel: 'Property 384920114 (Mumbai Server-Side)',
      apiVersion: 'GA4 Data API v1beta',
    },
    {
      id: 'conn_gsc',
      name: 'Google Search Console',
      category: 'Web & App Analytics',
      status: 'Connected',
      cadence: 'Daily',
      lastSyncedAt: '2026-12-01T06:00:00Z',
      rowsSynced24h: 8940,
      accountLabel: 'sc-domain:meridian.in',
      apiVersion: 'Search Console v1',
    },
    {
      id: 'conn_hubspot',
      name: 'HubSpot & Zoho CRM',
      category: 'CRM & Email',
      status: 'Connected',
      cadence: 'Hourly',
      lastSyncedAt: '2026-12-01T08:22:00Z',
      rowsSynced24h: 7410,
      accountLabel: 'Portal IN-24910844',
      apiVersion: 'CRM v3 Deals & Contacts',
    },
    {
      id: 'conn_klaviyo',
      name: 'Klaviyo & WhatsApp Lifecycle',
      category: 'CRM & Email',
      status: 'Connected',
      cadence: 'Daily',
      lastSyncedAt: '2026-12-01T06:10:00Z',
      rowsSynced24h: 11200,
      accountLabel: 'kl_in_prod_91a82f',
      apiVersion: 'Klaviyo API 2026-07',
    },
    {
      id: 'conn_razorpay',
      name: 'Razorpay & Shopify India',
      category: 'E-Commerce',
      status: 'Connected',
      cadence: 'Hourly',
      lastSyncedAt: '2026-12-01T08:25:00Z',
      rowsSynced24h: 2890,
      accountLabel: 'rzp_live_MeridianIN (UPI / Cards)',
      apiVersion: 'Razorpay Orders v2',
    },
  ];

  const unmappedUtms: UnmappedUtmRecord[] = [
    {
      id: 'utm_1',
      utmSource: 'ig_reels_festive',
      utmMedium: 'paid-social-test',
      utmCampaign: 'q4_yearend_blr_v2',
      sessions: 1840,
      spendUsd: 1420,
      conversions: 24,
      suggestedChannel: 'meta_ads',
      resolved: false,
    },
    {
      id: 'utm_2',
      utmSource: 'li_inmail_ncr',
      utmMedium: 'abm_cxo',
      utmCampaign: 'bengaluru_cmo_summit',
      sessions: 920,
      spendUsd: 1890,
      conversions: 15,
      suggestedChannel: 'linkedin_ads',
      resolved: false,
    },
    {
      id: 'utm_3',
      utmSource: 'saasboomi_digest',
      utmMedium: 'referral_newsletter',
      utmCampaign: 'nov_revops_india',
      sessions: 1290,
      spendUsd: 0,
      conversions: 19,
      suggestedChannel: 'organic',
      resolved: false,
    },
  ];

  const alertRules: AlertRule[] = [
    {
      id: 'rule_1',
      name: 'Campaign CPA Day-over-Day Spike',
      metric: 'CPA',
      condition: 'increases_gt',
      thresholdValue: 30,
      thresholdUnit: '%',
      channelScope: 'all',
      delivery: 'Slack + Email',
      enabled: true,
      lastEvaluatedAt: '2026-12-01T08:15:00Z',
    },
    {
      id: 'rule_2',
      name: 'Daily Spend Pacing Overrun',
      metric: 'Daily Spend',
      condition: 'exceeds_pct',
      thresholdValue: 120,
      thresholdUnit: '%',
      channelScope: 'all',
      delivery: 'Slack #growth-alerts',
      enabled: true,
      lastEvaluatedAt: '2026-12-01T08:15:00Z',
    },
    {
      id: 'rule_3',
      name: 'Active Flight Zero-Spend Guardrail (RBI Mandate)',
      metric: 'Zero-Spend Flight',
      condition: 'zero_spend_hours',
      thresholdValue: 6,
      thresholdUnit: 'hours',
      channelScope: 'all',
      delivery: 'Slack + Email',
      enabled: true,
      lastEvaluatedAt: '2026-12-01T08:15:00Z',
    },
    {
      id: 'rule_4',
      name: 'Blended ROAS Floor Alert',
      metric: 'ROAS',
      condition: 'drops_below',
      thresholdValue: 3.2,
      thresholdUnit: 'x',
      channelScope: 'meta_ads',
      delivery: 'Email Leadership',
      enabled: true,
      lastEvaluatedAt: '2026-12-01T08:15:00Z',
    },
  ];

  const triggeredAlerts: TriggeredAlert[] = [
    {
      id: 'trig_1',
      ruleId: 'rule_1',
      ruleName: 'Campaign CPA Day-over-Day Spike',
      severity: 'critical',
      channel: 'meta_ads',
      campaignName: 'Meta India · Q4 High-Intent Retargeting',
      triggeredAt: '2026-11-24T14:30:00Z',
      summary: 'CPA rose +41% DoD (₹7,940 -> ₹11,150) while creative frequency hit 4.8x on Pricing & UPI Checkout Visitors.',
      metricDelta: '+41% CPA',
      acknowledged: false,
      deliveryChannel: 'Slack #growth-alerts + Email',
    },
    {
      id: 'trig_2',
      ruleId: 'rule_3',
      ruleName: 'Active Flight Zero-Spend Guardrail (RBI Mandate)',
      severity: 'critical',
      channel: 'tiktok_ads',
      campaignName: 'ShareChat & Moj · Vernacular Founders Video',
      triggeredAt: '2026-11-30T12:15:00Z',
      summary: '₹0 spend recorded for 6 consecutive hours during active flight (corporate card RBI e-mandate verification hold).',
      metricDelta: '6h ₹0 Spend',
      acknowledged: false,
      deliveryChannel: 'Slack #growth-alerts',
    },
    {
      id: 'trig_3',
      ruleId: 'rule_2',
      ruleName: 'Daily Spend Pacing Overrun',
      severity: 'warning',
      channel: 'google_ads',
      campaignName: 'Google India · Search Non-Brand Core',
      triggeredAt: '2026-11-28T19:00:00Z',
      summary: 'Daily spend reached 124% of daily target (₹2.25L vs ₹1.82L target) following CPC competition in Bengaluru & Mumbai.',
      metricDelta: '124% Pacing',
      acknowledged: true,
      deliveryChannel: 'Slack #growth-alerts',
    },
  ];

  const scheduledReports: ScheduledReport[] = [
    {
      id: 'rep_1',
      title: 'Monday India Growth & ROAS Executive Brief (IST)',
      cadence: 'Weekly (Mon 08:00)',
      recipients: 'cmo@meridian.in, finance@meridian.in, growth-leads@meridian.in',
      includedViews: ['Executive Overview', 'Funnel & Attribution'],
      format: 'PDF Snapshot',
      lastSentAt: '2026-11-30T02:30:00Z',
      enabled: true,
    },
    {
      id: 'rep_2',
      title: 'Monthly Paid Media & Creative Fatigue Audit (INR)',
      cadence: 'Monthly (1st 08:00)',
      recipients: 'perf-marketing@meridian.in, creative-studio@meridian.in',
      includedViews: ['Paid Acquisition', 'Organic & Content'],
      format: 'Interactive Link + CSV',
      lastSentAt: '2026-12-01T02:30:00Z',
      enabled: true,
    },
  ];

  return {
    workspaceName: 'Meridian India Pvt. Ltd.',
    monthlyBudgetUsd: 335000,
    channelBudgetsUsd: {
      meta_ads: 118000,
      google_ads: 128000,
      linkedin_ads: 64000,
      tiktok_ads: 25000,
      organic: 0,
    },
    fxRates: {
      USD: 1,
      EUR: 0.92,
      INR: 84.5,
    },
    dailyRows,
    creatives,
    organicPages,
    searchKeywords,
    emailCampaigns,
    connectors,
    unmappedUtms,
    alertRules,
    triggeredAlerts,
    scheduledReports,
  };
}
