import { ArrowDownRight, ArrowUpRight, Download } from 'lucide-react';
import { useState } from 'react';
import type {
  CurrencyCode,
  EmailCampaign,
  OrganicLandingPage,
  SearchKeyword,
} from '../types/analytics';
import { exportRowsToCsv, formatCurrency, formatNumber } from '../lib/channelMeta';

interface OrganicContentViewProps {
  organicPages: OrganicLandingPage[];
  searchKeywords: SearchKeyword[];
  emailCampaigns: EmailCampaign[];
  currency: CurrencyCode;
  fxRates: Record<CurrencyCode, number>;
}

export function OrganicContentView({
  organicPages,
  searchKeywords,
  emailCampaigns,
  currency,
  fxRates,
}: OrganicContentViewProps) {
  const [pageQuery, setPageQuery] = useState('');

  const totalSessions = organicPages.reduce((s, p) => s + p.sessions, 0);
  const avgEngagement =
    organicPages.reduce((s, p) => s + p.engagementRate, 0) / Math.max(1, organicPages.length);
  const totalMqls = organicPages.reduce((s, p) => s + p.mqls, 0);
  const avgImpressionShare =
    searchKeywords.reduce((s, k) => s + k.impressionShare, 0) / Math.max(1, searchKeywords.length);
  const avgOpenRate =
    emailCampaigns.reduce((s, e) => s + e.openRate, 0) / Math.max(1, emailCampaigns.length);
  const avgUnsubRate =
    emailCampaigns.reduce((s, e) => s + e.unsubscribeRate, 0) / Math.max(1, emailCampaigns.length);

  const visiblePages = organicPages.filter(
    (p) =>
      p.path.toLowerCase().includes(pageQuery.toLowerCase()) ||
      p.title.toLowerCase().includes(pageQuery.toLowerCase()) ||
      p.topic.toLowerCase().includes(pageQuery.toLowerCase())
  );

  const handleExportPages = () => {
    exportRowsToCsv(
      'meridian-organic-landing-pages.csv',
      ['Path', 'Title', 'Topic', 'Sessions', 'Bounce Rate %', 'Engagement Rate %', 'MQLs', 'CVR %', `Pipeline (${currency})`],
      visiblePages.map((p) => [
        p.path,
        p.title,
        p.topic,
        p.sessions,
        p.bounceRate,
        p.engagementRate,
        p.mqls,
        p.conversionRate,
        Math.round(p.pipelineUsd * fxRates[currency]),
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Organic & Lifecycle Summary KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Organic Sessions', value: formatNumber(totalSessions), sub: 'GA4 Top Pages' },
          { label: 'Avg Engagement Rate', value: `${avgEngagement.toFixed(1)}%`, sub: `Bounce ${(100 - avgEngagement).toFixed(1)}%` },
          { label: 'Organic MQLs', value: formatNumber(totalMqls), sub: 'HubSpot Verified' },
          { label: 'Search Impr. Share', value: `${avgImpressionShare.toFixed(1)}%`, sub: 'Non-brand core' },
          { label: 'Email Open Rate', value: `${avgOpenRate.toFixed(1)}%`, sub: 'Klaviyo + HubSpot' },
          { label: 'Email Unsubscribe', value: `${avgUnsubRate.toFixed(2)}%`, sub: 'Healthy < 0.30%' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-4"
          >
            <div className="text-xs font-medium text-slate-400">{item.label}</div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
              {item.value}
            </div>
            <div className="mt-1.5 text-xs text-slate-500">{item.sub}</div>
          </div>
        ))}
      </section>

      {/* Top Converting Landing Pages */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Top Converting Organic Landing Pages
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              GA4 engagement combined with HubSpot MQL & closed-won pipeline attribution
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="search"
              value={pageQuery}
              onChange={(e) => setPageQuery(e.target.value)}
              placeholder="Filter page URL or topic..."
              className="rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleExportPages}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Landing Page & Topic</th>
                <th className="py-2.5 text-right font-medium">Sessions</th>
                <th className="py-2.5 text-right font-medium">Bounce Rate</th>
                <th className="py-2.5 text-right font-medium">Engagement</th>
                <th className="py-2.5 text-right font-medium">MQLs</th>
                <th className="py-2.5 text-right font-medium">Lead CVR</th>
                <th className="py-2.5 text-right font-medium">Pipeline Generated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {visiblePages.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/30">
                  <td className="py-3 pr-4">
                    <div className="font-medium text-slate-100">{p.title}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-teal-400">
                      {p.path} <span className="text-slate-500">· {p.topic}</span>
                    </div>
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                    {formatNumber(p.sessions)}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-300">
                    {p.bounceRate.toFixed(1)}%
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-emerald-400">
                    {p.engagementRate.toFixed(1)}%
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                    {formatNumber(p.mqls)}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                    {p.conversionRate.toFixed(2)}%
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums font-medium text-slate-100">
                    {formatCurrency(p.pipelineUsd, currency, fxRates)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Search Console Keywords + Email Lifecycle */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5 xl:col-span-6">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Search Console Keyword Rankings
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-slate-400">
            High-intent non-brand organic keywords and impression share
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Keyword</th>
                  <th className="py-2 text-right font-medium">Avg Pos.</th>
                  <th className="py-2 text-right font-medium">Clicks</th>
                  <th className="py-2 text-right font-medium">CTR</th>
                  <th className="py-2 text-right font-medium">Impr. Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {searchKeywords.map((kw) => {
                  const up = kw.positionDelta >= 0;
                  return (
                    <tr key={kw.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 font-sans font-medium text-slate-200">
                        {kw.keyword}
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="text-slate-100">{kw.position.toFixed(1)}</span>
                        <span
                          className={`ml-1.5 inline-flex items-center text-[11px] ${
                            up ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {up ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3" />
                          )}
                          {Math.abs(kw.positionDelta).toFixed(1)}
                        </span>
                      </td>
                      <td className="py-2.5 text-right text-slate-300">{formatNumber(kw.clicks)}</td>
                      <td className="py-2.5 text-right text-slate-300">{kw.ctr.toFixed(2)}%</td>
                      <td className="py-2.5 text-right text-teal-400">
                        {kw.impressionShare.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#131C2E] p-5 xl:col-span-6">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Email &amp; Lifecycle Campaigns (Klaviyo / HubSpot)
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-slate-400">
            Open, click, unsubscribe rates and direct INR pipeline revenue
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Campaign</th>
                  <th className="py-2 text-right font-medium">Open %</th>
                  <th className="py-2 text-right font-medium">Click %</th>
                  <th className="py-2 text-right font-medium">Unsub %</th>
                  <th className="py-2 text-right font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {emailCampaigns.map((em) => (
                  <tr key={em.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 font-sans">
                      <div className="font-medium text-slate-200">{em.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {em.platform} · Sent {em.sentDate} · {formatNumber(em.recipients)} recipients
                      </div>
                    </td>
                    <td className="py-2.5 text-right text-slate-200">{em.openRate.toFixed(1)}%</td>
                    <td className="py-2.5 text-right text-emerald-400">{em.clickRate.toFixed(1)}%</td>
                    <td className="py-2.5 text-right text-slate-400">
                      {em.unsubscribeRate.toFixed(2)}%
                    </td>
                    <td className="py-2.5 text-right font-medium text-slate-100">
                      {formatCurrency(em.attributedRevenueUsd, currency, fxRates)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
