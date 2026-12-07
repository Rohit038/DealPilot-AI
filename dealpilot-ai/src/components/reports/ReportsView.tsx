import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import { SALES_REPS } from '../../data/seedData.ts';
import { convertCurrencyValue, formatCurrency, getTodayIso } from '../../utils/formatters.ts';
import { downloadCsv } from '../../utils/csv.ts';

type ReportTab =
  | 'lead_generation'
  | 'lead_conversion'
  | 'sales_performance'
  | 'revenue'
  | 'account_performance'
  | 'win_loss'
  | 'rep_performance';

type DateRangeKey = 'all' | '30d' | '90d' | 'q4_2026' | 'year_2026';

const REPORT_TABS: { id: ReportTab; label: string }[] = [
  { id: 'lead_generation', label: 'Lead Generation' },
  { id: 'lead_conversion', label: 'Lead Conversion' },
  { id: 'sales_performance', label: 'Sales Performance' },
  { id: 'revenue', label: 'Revenue Report' },
  { id: 'account_performance', label: 'Account Performance' },
  { id: 'win_loss', label: 'Deal Win / Loss' },
  { id: 'rep_performance', label: 'Sales Rep Performance' },
];

export function ReportsView() {
  const { state, addToast } = useCRM();
  const currency = state.settings.currency;
  const isDark = state.settings.theme === 'dark';

  const [activeTab, setActiveTab] = useState<ReportTab>('lead_generation');
  const [dateRange, setDateRange] = useState<DateRangeKey>('all');

  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
  };

  const inDateRange = (iso: string): boolean => {
    if (dateRange === 'all' || !iso) return true;
    const now = new Date();
    if (dateRange === '30d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
      return iso >= d.toISOString().slice(0, 10);
    }
    if (dateRange === '90d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 90);
      return iso >= d.toISOString().slice(0, 10);
    }
    if (dateRange === 'q4_2026') {
      return iso >= '2026-10-01' && iso <= '2026-12-31';
    }
    return iso.startsWith('2026');
  };

  const scopedLeads = useMemo(
    () => state.leads.filter((l) => inDateRange(l.createdAt)),
    [state.leads, dateRange]
  );

  const scopedOpps = useMemo(
    () => state.opportunities.filter((o) => inDateRange(o.createdAt)),
    [state.opportunities, dateRange]
  );

  // 1. Lead Generation by Source
  const leadGenRows = useMemo(() => {
    const map = new Map<string, { source: string; count: number; estValue: number; avgScore: number }>();
    scopedLeads.forEach((l) => {
      const cur = map.get(l.leadSource) || { source: l.leadSource, count: 0, estValue: 0, avgScore: 0 };
      cur.count += 1;
      cur.estValue += l.estimatedDealValue;
      cur.avgScore += l.leadScore;
      map.set(l.leadSource, cur);
    });
    return Array.from(map.values())
      .map((r) => ({ ...r, avgScore: Math.round(r.avgScore / Math.max(1, r.count)) }))
      .sort((a, b) => b.count - a.count);
  }, [scopedLeads]);

  // 2. Lead Conversion Funnel
  const conversionRows = useMemo(() => {
    const statuses = ['New', 'Contacted', 'Qualified', 'Converted', 'Unqualified'] as const;
    return statuses.map((st) => {
      const matching = scopedLeads.filter((l) => l.status === st);
      const pct = scopedLeads.length > 0 ? Math.round((matching.length / scopedLeads.length) * 100) : 0;
      return {
        status: st,
        count: matching.length,
        sharePct: pct,
        estValue: matching.reduce((s, l) => s + l.estimatedDealValue, 0),
      };
    });
  }, [scopedLeads]);

  // 3. Sales Performance by Stage
  const stagePerfRows = useMemo(() => {
    const stages = [
      'New Lead',
      'Qualified',
      'Discovery Meeting',
      'Proposal Sent',
      'Negotiation',
      'Closed Won',
      'Closed Lost',
    ];
    return stages.map((st) => {
      const matching = scopedOpps.filter((o) => o.stage === st);
      const totalValue = matching.reduce((s, o) => s + o.dealValue, 0);
      const weighted = matching.reduce((s, o) => s + (o.dealValue * o.winProbability) / 100, 0);
      return {
        stage: st,
        deals: matching.length,
        totalValue,
        weighted,
        displayTotal: convertCurrencyValue(totalValue, currency),
      };
    });
  }, [scopedOpps, currency]);

  // 4. Revenue Report by Month
  const revenueRows = useMemo(() => {
    const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'];
    return months.map((m) => {
      const won = scopedOpps
        .filter((o) => o.stage === 'Closed Won' && (o.closedAt || o.expectedCloseDate).startsWith(m))
        .reduce((s, o) => s + o.dealValue, 0);
      const openWeighted = scopedOpps
        .filter(
          (o) =>
            o.stage !== 'Closed Won' &&
            o.stage !== 'Closed Lost' &&
            o.expectedCloseDate.startsWith(m)
        )
        .reduce((s, o) => s + (o.dealValue * o.winProbability) / 100, 0);
      return {
        month: m,
        won,
        openWeighted,
        totalExpected: won + openWeighted,
        displayWon: convertCurrencyValue(won, currency),
        displayWeighted: convertCurrencyValue(openWeighted, currency),
      };
    });
  }, [scopedOpps, currency]);

  // 5. Account Performance
  const accountRows = useMemo(() => {
    return state.accounts
      .map((acc) => {
        const opps = scopedOpps.filter(
          (o) =>
            o.accountId === acc.id ||
            o.companyName.toLowerCase() === acc.companyName.toLowerCase()
        );
        const wonVal = opps
          .filter((o) => o.stage === 'Closed Won')
          .reduce((s, o) => s + o.dealValue, 0);
        const openVal = opps
          .filter((o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost')
          .reduce((s, o) => s + o.dealValue, 0);
        return {
          companyName: acc.companyName,
          industry: acc.industry,
          owner: acc.accountOwner,
          health: acc.relationshipHealth,
          dealsCount: opps.length,
          wonVal,
          openVal,
          totalVal: wonVal + openVal,
        };
      })
      .sort((a, b) => b.totalVal - a.totalVal);
  }, [state.accounts, scopedOpps]);

  // 6. Deal Win / Loss Analysis
  const winLossSummary = useMemo(() => {
    const won = scopedOpps.filter((o) => o.stage === 'Closed Won');
    const lost = scopedOpps.filter((o) => o.stage === 'Closed Lost');
    const open = scopedOpps.filter((o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost');
    const wonValue = won.reduce((s, o) => s + o.dealValue, 0);
    const lostValue = lost.reduce((s, o) => s + o.dealValue, 0);
    const closedTotal = won.length + lost.length;
    const winRate = closedTotal > 0 ? Math.round((won.length / closedTotal) * 100) : 0;
    return {
      wonCount: won.length,
      lostCount: lost.length,
      openCount: open.length,
      wonValue,
      lostValue,
      avgWonSize: won.length > 0 ? Math.round(wonValue / won.length) : 0,
      winRate,
      chart: [
        { outcome: 'Closed Won', deals: won.length, value: convertCurrencyValue(wonValue, currency) },
        { outcome: 'Closed Lost', deals: lost.length, value: convertCurrencyValue(lostValue, currency) },
        {
          outcome: 'Active Open',
          deals: open.length,
          value: convertCurrencyValue(open.reduce((s, o) => s + o.dealValue, 0), currency),
        },
      ],
    };
  }, [scopedOpps, currency]);

  // 7. Sales Rep Performance
  const repRows = useMemo(() => {
    return SALES_REPS.map((rep) => {
      const repLeads = scopedLeads.filter((l) => l.assignedRep === rep);
      const repOpps = scopedOpps.filter((o) => o.owner === rep);
      const won = repOpps.filter((o) => o.stage === 'Closed Won');
      const lost = repOpps.filter((o) => o.stage === 'Closed Lost');
      const open = repOpps.filter((o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost');
      const closedWonVal = won.reduce((s, o) => s + o.dealValue, 0);
      const activePipelineVal = open.reduce((s, o) => s + o.dealValue, 0);
      const winRate =
        won.length + lost.length > 0
          ? Math.round((won.length / (won.length + lost.length)) * 100)
          : 0;
      return {
        rep,
        leadsCount: repLeads.length,
        activeDeals: open.length,
        wonDeals: won.length,
        closedWonVal,
        activePipelineVal,
        winRate,
        displayWon: convertCurrencyValue(closedWonVal, currency),
      };
    }).sort((a, b) => b.closedWonVal - a.closedWonVal);
  }, [scopedLeads, scopedOpps, currency]);

  const handleExportCurrentReport = () => {
    const dateTag = getTodayIso();
    switch (activeTab) {
      case 'lead_generation':
        downloadCsv(
          `dealpilot-lead-generation-${dateTag}.csv`,
          ['Lead Source', 'Lead Count', 'Avg Lead Score', 'Est. Pipeline Value (INR)'],
          leadGenRows.map((r) => [r.source, r.count, r.avgScore, r.estValue])
        );
        break;
      case 'lead_conversion':
        downloadCsv(
          `dealpilot-lead-conversion-${dateTag}.csv`,
          ['Status', 'Lead Count', 'Share (%)', 'Estimated Value (INR)'],
          conversionRows.map((r) => [r.status, r.count, r.sharePct, r.estValue])
        );
        break;
      case 'sales_performance':
        downloadCsv(
          `dealpilot-sales-performance-${dateTag}.csv`,
          ['Pipeline Stage', 'Deals', 'Total Value (INR)', 'Weighted Value (INR)'],
          stagePerfRows.map((r) => [r.stage, r.deals, r.totalValue, Math.round(r.weighted)])
        );
        break;
      case 'revenue':
        downloadCsv(
          `dealpilot-revenue-report-${dateTag}.csv`,
          ['Month', 'Closed Won (INR)', 'Weighted Open (INR)', 'Total Expected (INR)'],
          revenueRows.map((r) => [r.month, r.won, Math.round(r.openWeighted), Math.round(r.totalExpected)])
        );
        break;
      case 'account_performance':
        downloadCsv(
          `dealpilot-account-performance-${dateTag}.csv`,
          ['Company', 'Industry', 'Owner', 'Health', 'Deals', 'Closed Won (INR)', 'Open Pipeline (INR)'],
          accountRows.map((r) => [r.companyName, r.industry, r.owner, r.health, r.dealsCount, r.wonVal, r.openVal])
        );
        break;
      case 'win_loss':
        downloadCsv(
          `dealpilot-win-loss-${dateTag}.csv`,
          ['Outcome', 'Deal Count', `Value (${currency})`],
          winLossSummary.chart.map((r) => [r.outcome, r.deals, r.value])
        );
        break;
      case 'rep_performance':
        downloadCsv(
          `dealpilot-rep-performance-${dateTag}.csv`,
          ['Representative', 'Leads', 'Active Deals', 'Won Deals', 'Win Rate (%)', 'Closed Won (INR)', 'Active Pipeline (INR)'],
          repRows.map((r) => [r.rep, r.leadsCount, r.activeDeals, r.wonDeals, r.winRate, r.closedWonVal, r.activePipelineVal])
        );
        break;
    }
    addToast('success', 'Report exported', 'CSV downloaded from live CRM data.');
  };

  return (
    <div className="space-y-5">
      {/* Report Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200/90 bg-white p-1.5 dark:border-slate-800 dark:bg-[#111C30]">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <select
            aria-label="Report date range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-[#111C30] dark:text-slate-200"
          >
            <option value="all">All Time</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="q4_2026">Q4 2026 (Oct–Dec)</option>
            <option value="year_2026">Full Year 2026</option>
          </select>
          <button
            type="button"
            onClick={handleExportCurrentReport}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Report Body */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111C30]">
        {activeTab === 'lead_generation' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Lead Generation Report ({scopedLeads.length} leads)
              </h2>
              <p className="text-xs text-slate-500">Volume, average qualification score, and estimated value by channel</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={leadGenRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="source" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Leads Generated" fill="#2563EB" radius={[4, 4, 0, 0]} barSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Acquisition Source</th>
                    <th className="py-2.5 pr-4 text-right">Leads</th>
                    <th className="py-2.5 pr-4 text-right">Avg Score</th>
                    <th className="py-2.5 text-right">Estimated Pipeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {leadGenRows.map((r) => (
                    <tr key={r.source}>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{r.source}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.count}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.avgScore}/100</td>
                      <td className="py-3 text-right font-mono font-medium tabular-nums">
                        {formatCurrency(r.estValue, currency, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'lead_conversion' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Lead Conversion Funnel Report
              </h2>
              <p className="text-xs text-slate-500">Progression from new inquiries to converted opportunities</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={conversionRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="status" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Leads" fill="#1D4ED8" radius={[4, 4, 0, 0]} barSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 pr-4">Lead Status</th>
                  <th className="py-2.5 pr-4 text-right">Count</th>
                  <th className="py-2.5 pr-4 text-right">Share</th>
                  <th className="py-2.5 text-right">Estimated Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {conversionRows.map((r) => (
                  <tr key={r.status}>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{r.status}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.count}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.sharePct}%</td>
                    <td className="py-3 text-right font-mono tabular-nums">
                      {formatCurrency(r.estValue, currency, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'sales_performance' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Sales Pipeline Stage Performance
              </h2>
              <p className="text-xs text-slate-500">Deal count, unweighted value, and weighted forecast per stage</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stagePerfRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="stage" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={70} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="displayTotal" name={`Total Value (${currency})`} fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 pr-4">Stage</th>
                  <th className="py-2.5 pr-4 text-right">Deals</th>
                  <th className="py-2.5 pr-4 text-right">Total Value</th>
                  <th className="py-2.5 text-right">Weighted Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stagePerfRows.map((r) => (
                  <tr key={r.stage}>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{r.stage}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.deals}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {formatCurrency(r.totalValue, currency, true)}
                    </td>
                    <td className="py-3 text-right font-mono font-medium text-[#2563EB] tabular-nums dark:text-blue-400">
                      {formatCurrency(r.weighted, currency, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'revenue' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Monthly Revenue Report ({currency})
              </h2>
              <p className="text-xs text-slate-500">Booked closed-won deals plus weighted open pipeline by closing month</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={72} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="displayWon" name="Closed Won" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="displayWeighted" name="Weighted Open" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 pr-4">Month</th>
                  <th className="py-2.5 pr-4 text-right">Closed Won</th>
                  <th className="py-2.5 pr-4 text-right">Weighted Pipeline</th>
                  <th className="py-2.5 text-right">Combined Expected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {revenueRows.map((r) => (
                  <tr key={r.month}>
                    <td className="py-3 pr-4 font-mono font-medium text-slate-900 dark:text-white">{r.month}</td>
                    <td className="py-3 pr-4 text-right font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatCurrency(r.won, currency, true)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {formatCurrency(r.openWeighted, currency, true)}
                    </td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums">
                      {formatCurrency(r.totalExpected, currency, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'account_performance' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Enterprise Account Performance Report
              </h2>
              <p className="text-xs text-slate-500">Ranked by combined closed-won and active pipeline value</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Account</th>
                    <th className="py-2.5 pr-4">Industry</th>
                    <th className="py-2.5 pr-4">Owner</th>
                    <th className="py-2.5 pr-4">Health</th>
                    <th className="py-2.5 pr-4 text-right">Closed Won</th>
                    <th className="py-2.5 text-right">Open Pipeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {accountRows.map((r) => (
                    <tr key={r.companyName}>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{r.companyName}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">{r.industry}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">{r.owner}</td>
                      <td className="py-3 pr-4 text-xs font-medium">{r.health}</td>
                      <td className="py-3 pr-4 text-right font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                        {formatCurrency(r.wonVal, currency, true)}
                      </td>
                      <td className="py-3 text-right font-mono font-medium tabular-nums">
                        {formatCurrency(r.openVal, currency, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'win_loss' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Deal Win / Loss Analysis
              </h2>
              <p className="text-xs text-slate-500">Closed deal efficiency and average winning contract size</p>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                <p className="text-xs text-slate-500">Win Rate</p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {winLossSummary.winRate}%
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                <p className="text-xs text-slate-500">Deals Won</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                  {winLossSummary.wonCount}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                <p className="text-xs text-slate-500">Deals Lost</p>
                <p className="mt-1 font-mono text-2xl font-bold text-rose-700 tabular-nums dark:text-rose-400">
                  {winLossSummary.lostCount}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                <p className="text-xs text-slate-500">Avg Won Deal Size</p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-white">
                  {formatCurrency(winLossSummary.avgWonSize, currency, true)}
                </p>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={winLossSummary.chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="outcome" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={72} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" name={`Deal Value (${currency})`} fill="#2563EB" radius={[4, 4, 0, 0]} barSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab === 'rep_performance' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Sales Representative Performance Leaderboard
              </h2>
              <p className="text-xs text-slate-500">Closed-won bookings, active pipeline, and win rate by sales executive</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={repRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="rep" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={72} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="displayWon" name={`Closed Won (${currency})`} fill="#10B981" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Representative</th>
                    <th className="py-2.5 pr-4 text-right">Leads</th>
                    <th className="py-2.5 pr-4 text-right">Active Deals</th>
                    <th className="py-2.5 pr-4 text-right">Won Deals</th>
                    <th className="py-2.5 pr-4 text-right">Win Rate</th>
                    <th className="py-2.5 pr-4 text-right">Closed Won</th>
                    <th className="py-2.5 text-right">Active Pipeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {repRows.map((r) => (
                    <tr key={r.rep}>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{r.rep}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.leadsCount}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.activeDeals}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.wonDeals}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.winRate}%</td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {formatCurrency(r.closedWonVal, currency, true)}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums">
                        {formatCurrency(r.activePipelineVal, currency, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
