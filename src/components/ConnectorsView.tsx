import { CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import type {
  ChannelId,
  ConnectorIntegration,
  CurrencyCode,
  UnmappedUtmRecord,
  WorkspaceRole,
} from '../types/analytics';
import { CHANNEL_META, formatCurrency, formatNumber } from '../lib/channelMeta';

interface ConnectorsViewProps {
  connectors: ConnectorIntegration[];
  unmappedUtms: UnmappedUtmRecord[];
  currency: CurrencyCode;
  fxRates: Record<CurrencyCode, number>;
  role: WorkspaceRole;
  onSyncConnector: (id: string) => Promise<void>;
  onResolveUtm: (id: string, channel: ChannelId) => Promise<void>;
}

export function ConnectorsView({
  connectors,
  unmappedUtms,
  currency,
  fxRates,
  role,
  onSyncConnector,
  onResolveUtm,
}: ConnectorsViewProps) {
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [utmSelections, setUtmSelections] = useState<Record<string, ChannelId>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const canMutate = role === 'Admin' || role === 'Editor';

  const handleSync = async (c: ConnectorIntegration) => {
    setSyncingId(c.id);
    setStatusMessage(null);
    try {
      await onSyncConnector(c.id);
      setStatusMessage(`${c.name} sync completed successfully.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncingId(null);
    }
  };

  const handleResolve = async (u: UnmappedUtmRecord) => {
    const target = utmSelections[u.id] ?? u.suggestedChannel;
    setResolvingId(u.id);
    setStatusMessage(null);
    try {
      await onResolveUtm(u.id, target);
      setStatusMessage(
        `Mapped utm_source="${u.utmSource}" to ${CHANNEL_META[target].label}.`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'UTM mapping failed.');
    } finally {
      setResolvingId(null);
    }
  };

  const paidReconciliation = connectors.filter(
    (c) => typeof c.nativeTotalSpendUsd === 'number' && typeof c.dashboardTotalSpendUsd === 'number'
  );

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-xs text-blue-200">
          {statusMessage}
        </div>
      )}

      {/* Sandbox Telemetry Transparency Notice */}
      <div className="rounded-xl border border-slate-800 bg-[#131C2E] p-4 text-xs text-slate-300">
        <span className="font-semibold text-slate-100">Connector Environment Notice:</span>{' '}
        Connector metrics below reflect normalized Indian workspace schemas matching Google Ads India, Meta Marketing API, LinkedIn, ShareChat &amp; Moj, GA4 Server-Side, Search Console, HubSpot &amp; Zoho CRM, Klaviyo, and Razorpay / Shopify India. Triggering Sync Now updates live session timestamps via the Express API; direct third-party OAuth provisioning is sandboxed for evaluation.
      </div>

      {/* Connector Integrations Grid */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Connected Data Pipelines
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Hourly ad spend & CRM ingestion · Daily organic & lifecycle syncs
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400">
            Active Role: <span className="text-slate-200">{role}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {connectors.map((c) => {
            const isSyncing = syncingId === c.id;
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">{c.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {c.category} · {c.cadence} Sync
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        c.status === 'Connected'
                          ? 'text-emerald-400'
                          : c.status === 'Action Required'
                            ? 'text-amber-400'
                            : 'text-blue-400'
                      }`}
                    >
                      {c.status === 'Connected' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      )}
                      {c.status}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 border-t border-slate-800/80 pt-3 font-mono text-[11px] text-slate-400">
                    <div>Account: {c.accountLabel}</div>
                    <div>Schema: {c.apiVersion}</div>
                    <div>
                      Last Sync: {new Date(c.lastSyncedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · {formatNumber(c.rowsSynced24h)} rows
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                  <button
                    type="button"
                    disabled={!canMutate || isSyncing}
                    onClick={() => handleSync(c)}
                    title={!canMutate ? 'Viewer role is read-only' : 'Trigger manual pipeline sync'}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131C2E] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    {isSyncing ? 'Syncing...' : 'Sync Now'}
                  </button>
                  {c.status === 'Action Required' && (
                    <span className="text-[11px] text-amber-400">Billing hold resolved on sync</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Automated Reconciliation Audit (<0.5% tolerance SLA) */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Daily API Reconciliation Audit (SLA &lt; 0.5% Variance)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Compares dashboard totals against native ad network API totals to guarantee data integrity
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Connector</th>
                <th className="py-2.5 text-right font-medium">Native API Spend</th>
                <th className="py-2.5 text-right font-medium">Dashboard Spend</th>
                <th className="py-2.5 text-right font-medium">Spend Variance</th>
                <th className="py-2.5 text-right font-medium">Native Conv.</th>
                <th className="py-2.5 text-right font-medium">Dashboard Conv.</th>
                <th className="py-2.5 text-right font-medium">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
              {paidReconciliation.map((c) => {
                const nat = c.nativeTotalSpendUsd ?? 0;
                const dash = c.dashboardTotalSpendUsd ?? 0;
                const diffPct = nat > 0 ? Math.abs((dash - nat) / nat) * 100 : 0;
                const withinSla = diffPct < 0.5;
                return (
                  <tr key={c.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 font-sans font-medium text-slate-200">{c.name}</td>
                    <td className="py-2.5 text-right text-slate-300">
                      {formatCurrency(nat, currency, fxRates)}
                    </td>
                    <td className="py-2.5 text-right text-slate-200">
                      {formatCurrency(dash, currency, fxRates)}
                    </td>
                    <td className="py-2.5 text-right text-emerald-400">{diffPct.toFixed(2)}%</td>
                    <td className="py-2.5 text-right text-slate-300">
                      {formatNumber(c.nativeConversions ?? 0)}
                    </td>
                    <td className="py-2.5 text-right text-slate-200">
                      {formatNumber(c.dashboardConversions ?? 0)}
                    </td>
                    <td className="py-2.5 text-right font-sans">
                      <span className={withinSla ? 'text-emerald-400' : 'text-amber-400'}>
                        {withinSla ? 'Pass (<0.5% SLA)' : 'Investigate'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unmapped UTM Governance */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-slate-100">
            UTM Hygiene & Unattributed Bucket Governance
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Non-standard UTM parameters flagged during ingestion · Map to canonical channels
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-medium">utm_source / utm_medium</th>
                <th className="py-2.5 pr-3 font-medium">utm_campaign</th>
                <th className="py-2.5 text-right font-medium">Sessions</th>
                <th className="py-2.5 text-right font-medium">Conv.</th>
                <th className="py-2.5 pl-4 font-medium">Target Channel</th>
                <th className="py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {unmappedUtms.map((u) => {
                const chosen = utmSelections[u.id] ?? u.suggestedChannel;
                return (
                  <tr key={u.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3 font-mono text-slate-200">
                      {u.utmSource} <span className="text-slate-500">/</span> {u.utmMedium}
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-300">{u.utmCampaign}</td>
                    <td className="py-3 text-right font-mono tabular-nums text-slate-300">
                      {formatNumber(u.sessions)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                      {u.conversions}
                    </td>
                    <td className="py-3 pl-4">
                      {u.resolved ? (
                        <span className="font-medium text-emerald-400">
                          Mapped to {CHANNEL_META[u.suggestedChannel].label}
                        </span>
                      ) : (
                        <select
                          aria-label={`Select channel for ${u.utmCampaign}`}
                          value={chosen}
                          disabled={!canMutate}
                          onChange={(e) =>
                            setUtmSelections((prev) => ({
                              ...prev,
                              [u.id]: e.target.value as ChannelId,
                            }))
                          }
                          className="rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1 text-xs text-slate-200 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                        >
                          <option value="meta_ads">Meta Ads India</option>
                          <option value="google_ads">Google Ads India</option>
                          <option value="linkedin_ads">LinkedIn Ads India</option>
                          <option value="tiktok_ads">ShareChat &amp; Moj Ads</option>
                          <option value="organic">Organic &amp; Content</option>
                        </select>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {u.resolved ? (
                        <span className="text-slate-500">Applied</span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canMutate || resolvingId === u.id}
                          onClick={() => handleResolve(u)}
                          className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {resolvingId === u.id ? 'Mapping...' : 'Apply Rule'}
                        </button>
                      )}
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
