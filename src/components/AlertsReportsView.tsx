import { BellRing, Check, Plus, Shield, Sparkles, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  AlertRule,
  ChannelId,
  ScheduledReport,
  TriggeredAlert,
  WorkspaceRole,
} from '../types/analytics';
import { CHANNEL_META } from '../lib/channelMeta';

interface AlertsReportsViewProps {
  alertRules: AlertRule[];
  triggeredAlerts: TriggeredAlert[];
  scheduledReports: ScheduledReport[];
  role: WorkspaceRole;
  onChangeRole: (role: WorkspaceRole) => void;
  onCreateAlertRule: (payload: Omit<AlertRule, 'id' | 'enabled' | 'lastEvaluatedAt'>) => Promise<void>;
  onToggleAlertRule: (id: string, enabled: boolean) => Promise<void>;
  onDeleteAlertRule: (id: string) => Promise<void>;
  onAckTriggeredAlert: (id: string) => Promise<void>;
  onCreateScheduledReport: (payload: Omit<ScheduledReport, 'id' | 'lastSentAt' | 'enabled'>) => Promise<void>;
  onAskAi: (question: string) => void;
  onOpenPrintReport: () => void;
}

export function AlertsReportsView({
  alertRules,
  triggeredAlerts,
  scheduledReports,
  role,
  onChangeRole,
  onCreateAlertRule,
  onToggleAlertRule,
  onDeleteAlertRule,
  onAckTriggeredAlert,
  onCreateScheduledReport,
  onAskAi,
  onOpenPrintReport,
}: AlertsReportsViewProps) {
  const canEdit = role === 'Admin' || role === 'Editor';
  const isAdmin = role === 'Admin';

  const [ruleName, setRuleName] = useState('');
  const [metric, setMetric] = useState<AlertRule['metric']>('CPA');
  const [condition, setCondition] = useState<AlertRule['condition']>('increases_gt');
  const [thresholdValue, setThresholdValue] = useState('25');
  const [channelScope, setChannelScope] = useState<ChannelId | 'all'>('all');
  const [delivery, setDelivery] = useState<AlertRule['delivery']>('Slack #growth-alerts');
  const [reportTitle, setReportTitle] = useState('');
  const [reportRecipients, setReportRecipients] = useState('');
  const [reportCadence, setReportCadence] =
    useState<ScheduledReport['cadence']>('Weekly (Mon 08:00)');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleRuleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const num = Number(thresholdValue);
    const unit: AlertRule['thresholdUnit'] =
      metric === 'ROAS'
        ? 'x'
        : metric === 'Zero-Spend Flight'
          ? 'hours'
          : '%';

    try {
      await onCreateAlertRule({
        name: ruleName,
        metric,
        condition,
        thresholdValue: num,
        thresholdUnit: unit,
        channelScope,
        delivery,
      });
      setRuleName('');
      setFeedback({ type: 'ok', text: 'Automated alert rule created and armed.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to create alert rule.',
      });
    }
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await onCreateScheduledReport({
        title: reportTitle,
        cadence: reportCadence,
        recipients: reportRecipients,
        includedViews: ['Executive Overview', 'Paid Acquisition', 'Funnel & Attribution'],
        format: 'PDF Snapshot',
      });
      setReportTitle('');
      setReportRecipients('');
      setFeedback({ type: 'ok', text: 'Scheduled executive snapshot added.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to schedule report.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* RBAC Role Switcher (Section 7) */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 text-blue-400" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Workspace Role-Based Access Control (RBAC)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Admin manages connectors & rule deletion · Editor creates alerts & reports · Viewer is read-only
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1120] p-0.5">
            {(['Admin', 'Editor', 'Viewer'] as WorkspaceRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChangeRole(r)}
                className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  role === r
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Triggered Anomaly Alerts Log */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Recent Anomaly Alerts
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Evaluated on hourly spend & pacing syncs · Dispatched within 15 minutes
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {triggeredAlerts.map((alert) => {
            const meta = CHANNEL_META[alert.channel];
            return (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0B1120] p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        alert.severity === 'critical' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    >
                      {alert.severity === 'critical' ? 'Critical Alert' : 'Pacing Warning'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span style={{ color: meta.color }} className="font-medium">
                      {meta.label}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono text-slate-300">{alert.metricDelta}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400">{alert.deliveryChannel}</span>
                  </div>
                  <div className="text-sm font-medium text-slate-100">{alert.campaignName}</div>
                  <p className="text-xs text-slate-400">{alert.summary}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onAskAi(
                        `Diagnose this alert: "${alert.campaignName}" triggered "${alert.ruleName}" (${alert.summary}). What immediate action should we take?`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Explain with AI
                  </button>

                  {alert.acknowledged ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-emerald-400">
                      <Check className="h-3.5 w-3.5" />
                      Acknowledged
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onAckTriggeredAlert(alert.id)}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Alert Rules Builder + Active Rules */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5 xl:col-span-5">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Create Threshold Alert Rule
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-slate-400">
            Notify Slack or leadership email automatically when KPIs breach guardrails
          </p>

          <form onSubmit={handleRuleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block text-slate-300">Rule Name</label>
              <input
                type="text"
                required
                disabled={!canEdit}
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="e.g., LinkedIn India ABM CPA Spike > 25%"
                className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-50"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-slate-300">Metric</label>
                <select
                  value={metric}
                  disabled={!canEdit}
                  onChange={(e) => setMetric(e.target.value as AlertRule['metric'])}
                  className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                >
                  <option value="CPA">Campaign CPA</option>
                  <option value="Daily Spend">Daily Spend Target</option>
                  <option value="ROAS">Blended ROAS</option>
                  <option value="Zero-Spend Flight">Zero-Spend Flight</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Condition</label>
                <select
                  value={condition}
                  disabled={!canEdit}
                  onChange={(e) => setCondition(e.target.value as AlertRule['condition'])}
                  className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                >
                  <option value="increases_gt">Increases &gt; % DoD</option>
                  <option value="exceeds_pct">Exceeds % Target</option>
                  <option value="drops_below">Drops Below</option>
                  <option value="zero_spend_hours">Spends ₹0 for Hours</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-slate-300">Threshold Value</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  disabled={!canEdit}
                  value={thresholdValue}
                  onChange={(e) => setThresholdValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 font-mono text-slate-100 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Channel Scope</label>
                <select
                  value={channelScope}
                  disabled={!canEdit}
                  onChange={(e) => setChannelScope(e.target.value as ChannelId | 'all')}
                  className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                >
                  <option value="all">All Channels</option>
                  <option value="meta_ads">Meta Ads India</option>
                  <option value="google_ads">Google Ads India</option>
                  <option value="linkedin_ads">LinkedIn Ads India</option>
                  <option value="tiktok_ads">ShareChat &amp; Moj Ads</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-300">Notification Destination</label>
              <select
                value={delivery}
                disabled={!canEdit}
                onChange={(e) => setDelivery(e.target.value as AlertRule['delivery'])}
                className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none disabled:opacity-50"
              >
                <option value="Slack #growth-alerts">Slack #growth-alerts</option>
                <option value="Email Leadership">Email Leadership</option>
                <option value="Slack + Email">Slack + Email</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={!canEdit}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Alert Rule
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5 xl:col-span-7">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Active Monitoring Rules ({alertRules.length})
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-slate-400">
            Toggle rule enforcement or remove obsolete triggers (Admin only for deletion)
          </p>

          <div className="divide-y divide-slate-800/70">
            {alertRules.map((rule) => (
              <div key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <div className="flex items-center gap-2 font-medium text-slate-100">
                    <BellRing className="h-3.5 w-3.5 text-blue-400" />
                    <span>{rule.name}</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {rule.metric} ({rule.thresholdValue}
                    {rule.thresholdUnit}) ·{' '}
                    {rule.channelScope === 'all'
                      ? 'All Channels'
                      : CHANNEL_META[rule.channelScope].label}{' '}
                    · {rule.delivery}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => onToggleAlertRule(rule.id, !rule.enabled)}
                    className={`rounded-md border px-2.5 py-1 font-medium transition-colors disabled:opacity-50 ${
                      rule.enabled
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin}
                    title={!isAdmin ? 'Admin role required to delete rules' : 'Delete rule'}
                    onClick={() => onDeleteAlertRule(rule.id)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Scheduled Executive Reports */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Scheduled Executive Reports & PDF Snapshots
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Automated weekly & monthly briefings plus instant print-ready PDF export
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPrintReport}
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-500"
          >
            Generate PDF Snapshot Now
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleReportSubmit} className="space-y-3 text-xs lg:col-span-5">
            <input
              type="text"
              required
              disabled={!canEdit}
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="Schedule title (e.g., Weekly CMO Brief)"
              className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-50"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                disabled={!canEdit}
                value={reportRecipients}
                onChange={(e) => setReportRecipients(e.target.value)}
                placeholder="Recipients (emails)"
                className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-50"
              />
              <select
                value={reportCadence}
                disabled={!canEdit}
                onChange={(e) => setReportCadence(e.target.value as ScheduledReport['cadence'])}
                className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none disabled:opacity-50"
              >
                <option value="Weekly (Mon 08:00)">Weekly (Mon 08:00)</option>
                <option value="Monthly (1st 08:00)">Monthly (1st 08:00)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={!canEdit}
              className="rounded-lg border border-slate-700 bg-[#0B1120] px-4 py-2 font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              Add Report Schedule
            </button>
          </form>

          <div className="divide-y divide-slate-800/70 lg:col-span-7">
            {scheduledReports.map((rep) => (
              <div key={rep.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <div className="font-medium text-slate-100">{rep.title}</div>
                  <div className="mt-0.5 text-slate-400">
                    {rep.cadence} · {rep.format} · {rep.recipients}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-emerald-400">Active</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
