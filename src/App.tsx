import {
  Activity,
  BarChart3,
  Bell,
  Cable,
  Download,
  FileText,
  Filter,
  GitBranch,
  Globe,
  Menu,
  RotateCcw,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AlertRule,
  AttributionModel,
  AttributionWindow,
  ChannelId,
  CompareMode,
  CurrencyCode,
  DashboardView,
  DatePreset,
  DeviceFilter,
  FunnelStageFilter,
  GlobalFilterState,
  RegionFilter,
  ScheduledReport,
  WorkspacePayload,
  WorkspaceRole,
} from './types/analytics';
import {
  aggregateKpis,
  filterMetricRows,
  resolveComparisonRange,
  resolveDateRange,
} from './lib/analyticsEngine';
import { CHANNEL_META, CHANNEL_ORDER, exportRowsToCsv } from './lib/channelMeta';
import { ExecutiveOverview } from './components/ExecutiveOverview';
import { PaidAcquisitionView } from './components/PaidAcquisitionView';
import { FunnelAttributionView } from './components/FunnelAttributionView';
import { OrganicContentView } from './components/OrganicContentView';
import { ConnectorsView } from './components/ConnectorsView';
import { AlertsReportsView } from './components/AlertsReportsView';
import { AiAnalystDrawer } from './components/AiAnalystDrawer';
import { PrintReportModal } from './components/PrintReportModal';

const DEFAULT_FILTERS: GlobalFilterState = {
  datePreset: '30d',
  customStart: '2026-11-02',
  customEnd: '2026-12-01',
  compareMode: 'previous_period',
  channel: 'all',
  campaignQuery: '',
  region: 'all',
  device: 'all',
  funnelStage: 'all',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  pinnedDate: null,
};

const NAV_ITEMS: Array<{ id: DashboardView; label: string; icon: typeof BarChart3 }> = [
  { id: 'executive', label: 'Executive Overview', icon: BarChart3 },
  { id: 'paid', label: 'Paid Acquisition', icon: TrendingUp },
  { id: 'funnel', label: 'Funnel & Attribution', icon: GitBranch },
  { id: 'organic', label: 'Organic & Content', icon: Globe },
  { id: 'connectors', label: 'Data Connectors', icon: Cable },
  { id: 'alerts', label: 'Alerts & Reports', icon: Bell },
];

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<DashboardView>('executive');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filters, setFilters] = useState<GlobalFilterState>(DEFAULT_FILTERS);
  const [attributionModel, setAttributionModel] = useState<AttributionModel>('crm_verified');
  const [attributionWindow, setAttributionWindow] = useState<AttributionWindow>('28d_1d');
  const [role, setRole] = useState<WorkspaceRole>('Admin');

  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const fetchWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/workspace');
      if (!res.ok) {
        throw new Error(`Failed to load workspace telemetry (${res.status})`);
      }
      const data = (await res.json()) as WorkspacePayload;
      setWorkspace(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to analytics API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchWorkspace();
  }, [fetchWorkspace]);

  const dateRange = useMemo(
    () => resolveDateRange(filters.datePreset, filters.customStart, filters.customEnd),
    [filters.datePreset, filters.customStart, filters.customEnd]
  );

  const compRange = useMemo(
    () => resolveComparisonRange(dateRange.start, dateRange.end, filters.compareMode),
    [dateRange.start, dateRange.end, filters.compareMode]
  );

  const filteredRows = useMemo(() => {
    if (!workspace) return [];
    return filterMetricRows(
      workspace.dailyRows,
      dateRange.start,
      dateRange.end,
      filters,
      filters.pinnedDate
    );
  }, [workspace, dateRange.start, dateRange.end, filters]);

  const comparisonRows = useMemo(() => {
    if (!workspace || !compRange || filters.pinnedDate) return null;
    return filterMetricRows(workspace.dailyRows, compRange.start, compRange.end, filters, null);
  }, [workspace, compRange, filters]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.channel !== 'all') count++;
    if (filters.campaignQuery.trim()) count++;
    if (filters.region !== 'all') count++;
    if (filters.device !== 'all') count++;
    if (filters.funnelStage !== 'all') count++;
    if (filters.pinnedDate) count++;
    return count;
  }, [filters]);

  const openAiWithPrompt = (promptText?: string) => {
    setAiInitialPrompt(promptText ?? null);
    setAiOpen(true);
  };

  // Context snapshot sent to Gemini for grounded NL querying
  const aiContextSnapshot = useMemo(() => {
    if (!workspace) return {};
    const overall = aggregateKpis(filteredRows, attributionModel, attributionWindow);
    const byChannel = CHANNEL_ORDER.map((ch) => {
      const k = aggregateKpis(
        filteredRows.filter((r) => r.channel === ch),
        attributionModel,
        attributionWindow
      );
      return {
        channel: CHANNEL_META[ch].label,
        spendUsd: Math.round(k.spendUsd),
        revenueUsd: Math.round(k.revenueUsd),
        spendInr: Math.round(k.spendUsd * workspace.fxRates.INR),
        revenueInr: Math.round(k.revenueUsd * workspace.fxRates.INR),
        roas: Number(k.roas.toFixed(2)),
        cpaUsd: Math.round(k.cpaUsd),
        conversions: k.conversions,
        ctrPct: Number(k.ctrPct.toFixed(2)),
      };
    });
    const anomalies = filteredRows
      .filter((r) => Boolean(r.anomalyNote))
      .map((r) => ({
        date: r.date,
        channel: CHANNEL_META[r.channel].label,
        campaign: r.campaignName,
        spendUsd: r.spendUsd,
        conversions: r.conversions,
        note: r.anomalyNote,
      }));

    return {
      dateWindow: filters.pinnedDate ? `Pinned ${filters.pinnedDate}` : dateRange.label,
      currency: filters.currency,
      attributionModel,
      attributionWindow,
      overallKpis: {
        spendUsd: Math.round(overall.spendUsd),
        revenueUsd: Math.round(overall.revenueUsd),
        roas: Number(overall.roas.toFixed(2)),
        cacUsd: Math.round(overall.cacUsd),
        conversions: overall.conversions,
        cvrPct: Number(overall.cvrPct.toFixed(2)),
      },
      channelBreakdown: byChannel,
      detectedAnomalies: anomalies,
      creativeFatigue: workspace.creatives.map((c) => ({
        name: c.name,
        channel: CHANNEL_META[c.channel].label,
        status: c.fatigueStatus,
        frequency: c.frequency,
        reason: c.fatigueReason ?? 'Nominal',
      })),
      recentAlerts: workspace.triggeredAlerts.map((a) => ({
        campaign: a.campaignName,
        delta: a.metricDelta,
        summary: a.summary,
      })),
    };
  }, [workspace, filteredRows, attributionModel, attributionWindow, dateRange.label, filters.currency, filters.pinnedDate]);

  // Backend mutation handlers
  const handleSyncConnector = async (id: string) => {
    const res = await fetch(`/api/connectors/${id}/sync`, {
      method: 'POST',
      headers: { 'x-workspace-role': role },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to sync connector');
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            connectors: prev.connectors.map((c) => (c.id === id ? data.connector : c)),
          }
        : prev
    );
  };

  const handleResolveUtm = async (id: string, channel: ChannelId) => {
    const res = await fetch(`/api/utm/${id}/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-role': role,
      },
      body: JSON.stringify({ channel }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to resolve UTM mapping');
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            unmappedUtms: prev.unmappedUtms.map((u) => (u.id === id ? data.utm : u)),
          }
        : prev
    );
  };

  const handleCreateAlertRule = async (
    payload: Omit<AlertRule, 'id' | 'enabled' | 'lastEvaluatedAt'>
  ) => {
    const res = await fetch('/api/alerts/rules', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-role': role,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to create alert rule');
    setWorkspace((prev) =>
      prev ? { ...prev, alertRules: [data.rule, ...prev.alertRules] } : prev
    );
  };

  const handleToggleAlertRule = async (id: string, enabled: boolean) => {
    const res = await fetch(`/api/alerts/rules/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-role': role,
      },
      body: JSON.stringify({ enabled }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update rule');
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            alertRules: prev.alertRules.map((r) => (r.id === id ? data.rule : r)),
          }
        : prev
    );
  };

  const handleDeleteAlertRule = async (id: string) => {
    const res = await fetch(`/api/alerts/rules/${id}`, {
      method: 'DELETE',
      headers: { 'x-workspace-role': role },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to delete rule');
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            alertRules: prev.alertRules.filter((r) => r.id !== id),
          }
        : prev
    );
  };

  const handleAckTriggeredAlert = async (id: string) => {
    const res = await fetch(`/api/alerts/triggered/${id}/ack`, {
      method: 'PATCH',
      headers: { 'x-workspace-role': role },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to acknowledge alert');
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            triggeredAlerts: prev.triggeredAlerts.map((t) =>
              t.id === id ? data.triggeredAlert : t
            ),
          }
        : prev
    );
  };

  const handleCreateScheduledReport = async (
    payload: Omit<ScheduledReport, 'id' | 'lastSentAt' | 'enabled'>
  ) => {
    const res = await fetch('/api/reports/schedule', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-workspace-role': role,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to create scheduled report');
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            scheduledReports: [data.report, ...prev.scheduledReports],
          }
        : prev
    );
  };

  const handleQuickCsvExport = () => {
    if (!workspace) return;
    const rate = workspace.fxRates[filters.currency] ?? 1;
    exportRowsToCsv(
      `meridian-telemetry-${dateRange.start}-to-${dateRange.end}.csv`,
      [
        'Date',
        'Channel',
        'Campaign',
        'Ad Set',
        'Region',
        'Device',
        'Funnel Stage',
        'Impressions',
        'Clicks',
        `Spend (${filters.currency})`,
        'Conversions',
        `Revenue (${filters.currency})`,
      ],
      filteredRows.map((r) => [
        r.date,
        CHANNEL_META[r.channel].label,
        r.campaignName,
        r.adSetName,
        r.region,
        r.device,
        r.funnelStage,
        r.impressions,
        r.clicks,
        Number((r.spendUsd * rate).toFixed(2)),
        r.conversions,
        Number((r.revenueUsd * rate).toFixed(2)),
      ])
    );
  };

  const activeViewLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label ?? 'Overview';
  const unackCount = workspace?.triggeredAlerts.filter((a) => !a.acknowledged).length ?? 0;

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 lg:flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation (252px width) */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-[252px] shrink-0 flex-col justify-between border-r border-slate-800/90 bg-[#0F172A] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveView('executive');
              }}
              className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
            >
              <Activity className="h-5 w-5 text-blue-500" />
              <span>Meridian Analytics</span>
            </a>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav aria-label="Primary sections" className="space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-600/15 text-blue-300'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'alerts' && unackCount > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-rose-400">
                      {unackCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Profile & Role Summary */}
        <div className="border-t border-slate-800/80 p-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
              {!avatarError ? (
                <img
                  src="/src/assets/images/avatar_marketing_exec_1796142834926.jpg"
                  alt="Elena Vance, VP of Marketing"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-slate-200">
                  EV
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-100">Ananya Deshmukh</div>
              <div className="truncate text-[11px] text-slate-400">
                VP Growth · {role}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header Bar */}
        <header className="no-print flex h-16 items-center justify-between gap-6 border-b border-slate-800/90 bg-[#0F172A]/85 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm">
                <span className="hidden text-slate-400 sm:inline">
                  {workspace?.workspaceName ?? 'Meridian India Pvt. Ltd.'}
                </span>
                <span className="hidden text-slate-600 sm:inline">/</span>
                <h1 className="truncate font-display font-semibold text-slate-100">
                  {activeViewLabel}
                </h1>
              </div>
              <div className="hidden items-center gap-2 text-[11px] text-slate-500 sm:flex">
                <span>Last synced Dec 1, 13:55 IST ({filters.timezone})</span>
                <span aria-hidden="true">·</span>
                <span>Reconciliation variance 0.14%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131C2E] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 sm:inline-flex"
            >
              <FileText className="h-3.5 w-3.5" />
              PDF Snapshot
            </button>
            <button
              type="button"
              onClick={() => openAiWithPrompt()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask AI Analyst
            </button>
          </div>
        </header>

        {/* Global Controls & Filtering Bar (PRD Section 5.3) */}
        <div className="no-print border-b border-slate-800/80 bg-[#0B1120] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Date Range Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap rounded-lg border border-slate-800 bg-[#0F172A] p-0.5">
                {(
                  [
                    ['today', 'Today'],
                    ['yesterday', 'Yesterday'],
                    ['7d', '7D'],
                    ['30d', '30D'],
                    ['mtd', 'MTD'],
                    ['qtd', 'QTD'],
                    ['ytd', 'YTD'],
                    ['custom', 'Custom'],
                  ] as Array<[DatePreset, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        datePreset: id,
                        pinnedDate: null,
                      }))
                    }
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      filters.datePreset === id
                        ? 'bg-slate-800 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {filters.datePreset === 'custom' && (
                <div className="flex items-center gap-1.5 text-xs">
                  <input
                    type="date"
                    aria-label="Custom start date"
                    value={filters.customStart}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, customStart: e.target.value, pinnedDate: null }))
                    }
                    className="rounded border border-slate-800 bg-[#0F172A] px-2 py-1 font-mono text-xs text-slate-200"
                  />
                  <span className="text-slate-500">to</span>
                  <input
                    type="date"
                    aria-label="Custom end date"
                    value={filters.customEnd}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, customEnd: e.target.value, pinnedDate: null }))
                    }
                    className="rounded border border-slate-800 bg-[#0F172A] px-2 py-1 font-mono text-xs text-slate-200"
                  />
                </div>
              )}

              <select
                aria-label="Comparison period"
                value={filters.compareMode}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, compareMode: e.target.value as CompareMode }))
                }
                className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-300 focus:border-blue-500 focus:outline-none"
              >
                <option value="previous_period">vs. Previous Period</option>
                <option value="last_year">vs. Last Year</option>
                <option value="off">No Comparison</option>
              </select>
            </div>

            {/* Quick Primary Controls: Channel, Currency, More Filters, CSV */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by channel"
                value={filters.channel}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, channel: e.target.value as ChannelId | 'all' }))
                }
                className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Channels</option>
                <option value="google_ads">Google Ads India</option>
                <option value="meta_ads">Meta Ads India</option>
                <option value="linkedin_ads">LinkedIn Ads India</option>
                <option value="tiktok_ads">ShareChat &amp; Moj Ads</option>
                <option value="organic">Organic &amp; Content</option>
              </select>

              <select
                aria-label="Reporting currency"
                value={filters.currency}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, currency: e.target.value as CurrencyCode }))
                }
                className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>

              <button
                type="button"
                onClick={() => setShowAdvancedFilters((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  showAdvancedFilters || activeFilterCount > 0
                    ? 'border-blue-500/50 bg-blue-500/10 text-blue-300'
                    : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                <span>More Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>

              <button
                type="button"
                onClick={handleQuickCsvExport}
                disabled={!workspace || filteredRows.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>
          </div>

          {/* Progressive Disclosure Secondary Filters Row */}
          {(showAdvancedFilters || activeFilterCount > 0) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-2.5 text-xs">
              <input
                type="search"
                aria-label="Filter by campaign name"
                value={filters.campaignQuery}
                onChange={(e) => setFilters((p) => ({ ...p, campaignQuery: e.target.value }))}
                placeholder="Search campaign or ad set..."
                className="w-48 rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1 text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />

              <select
                aria-label="Filter by region"
                value={filters.region}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, region: e.target.value as RegionFilter }))
                }
                className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1 text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Indian Regions</option>
                <option value="Metro Tier-1 (MUM/BLR/DEL)">Metro Tier-1 (MUM/BLR/DEL)</option>
                <option value="South India">South India</option>
                <option value="West India">West India</option>
                <option value="North & East India">North &amp; East India</option>
              </select>

              <select
                aria-label="Filter by device"
                value={filters.device}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, device: e.target.value as DeviceFilter }))
                }
                className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1 text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Devices</option>
                <option value="Desktop">Desktop</option>
                <option value="Mobile">Mobile</option>
                <option value="Tablet">Tablet</option>
              </select>

              <select
                aria-label="Filter by funnel stage"
                value={filters.funnelStage}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, funnelStage: e.target.value as FunnelStageFilter }))
                }
                className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1 text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Funnel Stages</option>
                <option value="Awareness">Awareness</option>
                <option value="Consideration">Consideration</option>
                <option value="Conversion">Conversion</option>
                <option value="Retention">Retention</option>
              </select>

              <select
                aria-label="Reporting timezone"
                value={filters.timezone}
                onChange={(e) => setFilters((p) => ({ ...p, timezone: e.target.value }))}
                className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1 text-slate-300 focus:border-blue-500 focus:outline-none"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/Los_Angeles">America/Los_Angeles</option>
                <option value="Europe/London">Europe/London</option>
              </select>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setFilters((p) => ({
                      ...DEFAULT_FILTERS,
                      currency: p.currency,
                      timezone: p.timezone,
                      datePreset: p.datePreset,
                      compareMode: p.compareMode,
                    }))
                  }
                  className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset ({activeFilterCount})
                </button>
              )}
            </div>
          )}
        </div>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {loading ? (
            <div className="space-y-6" aria-label="Loading dashboard">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-xl border border-slate-800 bg-[#131C2E]"
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="h-80 animate-pulse rounded-xl border border-slate-800 bg-[#131C2E] xl:col-span-8" />
                <div className="h-80 animate-pulse rounded-xl border border-slate-800 bg-[#131C2E] xl:col-span-4" />
              </div>
            </div>
          ) : error || !workspace ? (
            <div className="rounded-xl border border-rose-500/30 bg-[#131C2E] p-8 text-center">
              <h2 className="font-display text-base font-semibold text-rose-300">
                Telemetry Connection Error
              </h2>
              <p className="mt-1 text-xs text-slate-400">{error}</p>
              <button
                type="button"
                onClick={() => void fetchWorkspace()}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {activeView === 'executive' && (
                <ExecutiveOverview
                  filteredRows={filteredRows}
                  comparisonRows={comparisonRows}
                  allRows={workspace.dailyRows}
                  creatives={workspace.creatives}
                  triggeredAlerts={workspace.triggeredAlerts}
                  monthlyBudgetUsd={workspace.monthlyBudgetUsd}
                  channelBudgetsUsd={workspace.channelBudgetsUsd}
                  currency={filters.currency}
                  fxRates={workspace.fxRates}
                  attributionModel={attributionModel}
                  attributionWindow={attributionWindow}
                  selectedChannel={filters.channel}
                  onSelectChannel={(ch) => setFilters((p) => ({ ...p, channel: ch }))}
                  pinnedDate={filters.pinnedDate}
                  onSelectPinnedDate={(d) => setFilters((p) => ({ ...p, pinnedDate: d }))}
                  onNavigateView={setActiveView}
                  onAskAi={(q) => openAiWithPrompt(q)}
                />
              )}

              {activeView === 'paid' && (
                <PaidAcquisitionView
                  filteredRows={filteredRows}
                  creatives={workspace.creatives}
                  currency={filters.currency}
                  fxRates={workspace.fxRates}
                  attributionModel={attributionModel}
                  attributionWindow={attributionWindow}
                  onAskAi={(q) => openAiWithPrompt(q)}
                />
              )}

              {activeView === 'funnel' && (
                <FunnelAttributionView
                  filteredRows={filteredRows}
                  currency={filters.currency}
                  fxRates={workspace.fxRates}
                  attributionModel={attributionModel}
                  onChangeAttributionModel={setAttributionModel}
                  attributionWindow={attributionWindow}
                  onChangeAttributionWindow={setAttributionWindow}
                />
              )}

              {activeView === 'organic' && (
                <OrganicContentView
                  organicPages={workspace.organicPages}
                  searchKeywords={workspace.searchKeywords}
                  emailCampaigns={workspace.emailCampaigns}
                  currency={filters.currency}
                  fxRates={workspace.fxRates}
                />
              )}

              {activeView === 'connectors' && (
                <ConnectorsView
                  connectors={workspace.connectors}
                  unmappedUtms={workspace.unmappedUtms}
                  currency={filters.currency}
                  fxRates={workspace.fxRates}
                  role={role}
                  onSyncConnector={handleSyncConnector}
                  onResolveUtm={handleResolveUtm}
                />
              )}

              {activeView === 'alerts' && (
                <AlertsReportsView
                  alertRules={workspace.alertRules}
                  triggeredAlerts={workspace.triggeredAlerts}
                  scheduledReports={workspace.scheduledReports}
                  role={role}
                  onChangeRole={setRole}
                  onCreateAlertRule={handleCreateAlertRule}
                  onToggleAlertRule={handleToggleAlertRule}
                  onDeleteAlertRule={handleDeleteAlertRule}
                  onAckTriggeredAlert={handleAckTriggeredAlert}
                  onCreateScheduledReport={handleCreateScheduledReport}
                  onAskAi={(q) => openAiWithPrompt(q)}
                  onOpenPrintReport={() => setPrintOpen(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Gemini AI Natural Language Query Drawer */}
      <AiAnalystDrawer
        open={aiOpen}
        initialPrompt={aiInitialPrompt}
        contextSnapshot={aiContextSnapshot}
        onClose={() => {
          setAiOpen(false);
          setAiInitialPrompt(null);
        }}
      />

      {/* Print / PDF Executive Snapshot Modal */}
      {workspace && (
        <PrintReportModal
          open={printOpen}
          onClose={() => setPrintOpen(false)}
          workspaceName={workspace.workspaceName}
          dateLabel={dateRange.label}
          attributionModel={attributionModel}
          currency={filters.currency}
          fxRates={workspace.fxRates}
          filteredRows={filteredRows}
        />
      )}
    </div>
  );
}
