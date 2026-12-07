import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import {
  convertCurrencyValue,
  formatCurrency,
  formatDateShort,
  isDateOverdue,
} from '../../utils/formatters.ts';
import type { PipelineStage } from '../../types/crm.ts';

const OPEN_STAGES: PipelineStage[] = [
  'New Lead',
  'Qualified',
  'Discovery Meeting',
  'Proposal Sent',
  'Negotiation',
];

const DONUT_COLORS = ['#2563EB', '#10B981', '#E11D48'];

export function DashboardView() {
  const { state, navigateToRecord, toggleActivityComplete } = useCRM();
  const { leads, opportunities, activities, settings } = state;
  const currency = settings.currency;
  const isDark = settings.theme === 'dark';

  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
  };

  // Dynamic KPIs
  const metrics = useMemo(() => {
    const totalLeads = leads.length;
    const qualifiedLeads = leads.filter(
      (l) => l.status === 'Qualified' || l.status === 'Converted'
    ).length;
    const convertedLeads = leads.filter((l) => l.status === 'Converted').length;
    const conversionRate = totalLeads > 0 ? (convertedLeads / totalLeads) * 100 : 0;
    const avgLeadScore =
      totalLeads > 0
        ? Math.round(leads.reduce((s, l) => s + l.leadScore, 0) / totalLeads)
        : 0;

    const openOpps = opportunities.filter(
      (o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost'
    );
    const wonOpps = opportunities.filter((o) => o.stage === 'Closed Won');
    const lostOpps = opportunities.filter((o) => o.stage === 'Closed Lost');

    const totalPipelineValue = openOpps.reduce((s, o) => s + o.dealValue, 0);
    const expectedRevenue = openOpps.reduce(
      (s, o) => s + (o.dealValue * o.winProbability) / 100,
      0
    );
    const closedWonValue = wonOpps.reduce((s, o) => s + o.dealValue, 0);
    const closedTotal = wonOpps.length + lostOpps.length;
    const winRate = closedTotal > 0 ? Math.round((wonOpps.length / closedTotal) * 100) : 0;

    const currentMonthWon = wonOpps
      .filter((o) => (o.closedAt || o.expectedCloseDate).startsWith('2026-12'))
      .reduce((s, o) => s + o.dealValue, 0);
    const currentMonthWeighted = openOpps
      .filter((o) => o.expectedCloseDate.startsWith('2026-12'))
      .reduce((s, o) => s + (o.dealValue * o.winProbability) / 100, 0);

    const monthlyTarget = settings.targets.monthlyTarget;
    const targetAchievementPct =
      monthlyTarget > 0
        ? Math.round(((currentMonthWon + currentMonthWeighted) / monthlyTarget) * 100)
        : 0;

    return {
      totalLeads,
      qualifiedLeads,
      avgLeadScore,
      activeOpportunities: openOpps.length,
      dealsWon: wonOpps.length,
      winRate,
      totalPipelineValue,
      expectedRevenue,
      closedWonValue,
      conversionRate,
      monthlyTarget,
      currentMonthWon,
      targetAchievementPct,
    };
  }, [leads, opportunities, settings.targets.monthlyTarget]);

  // 1. Monthly Revenue Trend & 5. Monthly Sales Performance & 6. Revenue Forecast
  const monthlySeries = useMemo(() => {
    const months = [
      { key: '2026-07', label: 'Jul' },
      { key: '2026-08', label: 'Aug' },
      { key: '2026-09', label: 'Sep' },
      { key: '2026-10', label: 'Oct' },
      { key: '2026-11', label: 'Nov' },
      { key: '2026-12', label: 'Dec' },
      { key: '2027-01', label: 'Jan' },
      { key: '2027-02', label: 'Feb' },
    ];

    const baselineByMonth: Record<string, number> = {
      '2026-07': 8200000,
      '2026-08': 9400000,
      '2026-09': 10800000,
      '2026-10': 11500000,
      '2026-11': 12100000,
      '2026-12': 4500000,
      '2027-01': 0,
      '2027-02': 0,
    };

    return months.map((m) => {
      const wonInMonth = opportunities
        .filter(
          (o) =>
            o.stage === 'Closed Won' &&
            (o.closedAt || o.expectedCloseDate).startsWith(m.key)
        )
        .reduce((s, o) => s + o.dealValue, 0);

      const weightedOpenInMonth = opportunities
        .filter(
          (o) =>
            o.stage !== 'Closed Won' &&
            o.stage !== 'Closed Lost' &&
            o.expectedCloseDate.startsWith(m.key)
        )
        .reduce((s, o) => s + (o.dealValue * o.winProbability) / 100, 0);

      const actualInr =
        m.key <= '2026-12' ? (baselineByMonth[m.key] || 0) + wonInMonth : 0;
      const projectedInr =
        m.key <= '2026-11'
          ? actualInr
          : actualInr + weightedOpenInMonth + (m.key >= '2027-01' ? 6800000 : 0);

      return {
        month: m.label,
        actual: convertCurrencyValue(actualInr, currency),
        weighted: convertCurrencyValue(weightedOpenInMonth, currency),
        projected: convertCurrencyValue(projectedInr, currency),
        target: convertCurrencyValue(settings.targets.monthlyTarget, currency),
      };
    });
  }, [opportunities, currency, settings.targets.monthlyTarget]);

  const historicalTrend = useMemo(() => monthlySeries.slice(0, 6), [monthlySeries]);

  // 2. Sales Pipeline Distribution
  const pipelineByStage = useMemo(() => {
    return OPEN_STAGES.map((stage) => {
      const stageDeals = opportunities.filter((o) => o.stage === stage);
      const totalInr = stageDeals.reduce((s, o) => s + o.dealValue, 0);
      const weightedInr = stageDeals.reduce(
        (s, o) => s + (o.dealValue * o.winProbability) / 100,
        0
      );
      return {
        stage: stage.replace(' Meeting', ''),
        count: stageDeals.length,
        total: convertCurrencyValue(totalInr, currency),
        weighted: convertCurrencyValue(weightedInr, currency),
      };
    });
  }, [opportunities, currency]);

  // 3. Deal Status Donut
  const dealStatusData = useMemo(() => {
    const active = opportunities.filter(
      (o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost'
    ).length;
    const won = opportunities.filter((o) => o.stage === 'Closed Won').length;
    const lost = opportunities.filter((o) => o.stage === 'Closed Lost').length;
    return [
      { name: 'Active Pipeline', value: active },
      { name: 'Closed Won', value: won },
      { name: 'Closed Lost', value: lost },
    ];
  }, [opportunities]);

  // 4. Lead Sources Bar Chart
  const leadSourceData = useMemo(() => {
    const counts = new Map<string, number>();
    leads.forEach((l) => {
      counts.set(l.leadSource, (counts.get(l.leadSource) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count);
  }, [leads]);

  const recentActivities = useMemo(() => {
    return [...activities]
      .filter((a) => a.status === 'Completed')
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [activities]);

  const upcomingFollowUps = useMemo(() => {
    return [...activities]
      .filter((a) => a.status !== 'Completed')
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6);
  }, [activities]);

  const formatAxisMoney = (value: number) => {
    if (currency === 'INR') {
      if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
      if (value >= 100000) return `₹${(value / 100000).toFixed(0)}L`;
      return `₹${value}`;
    }
    if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
    return `$${value}`;
  };

  return (
    <div className="space-y-6">
      {/* Executive Header Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live executive revenue telemetry across {state.accounts.length} enterprise accounts and{' '}
            {opportunities.length} opportunities · Sample CRM dataset
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigateToRecord('ai-assistant')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111C30] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-[#2563EB]" />
            Open AI Assistant
          </button>
          <button
            type="button"
            onClick={() => navigateToRecord('pipeline')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Manage Pipeline
          </button>
        </div>
      </div>

      {/* 8 Dynamic KPI Cards */}
      <section aria-label="Key performance indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Total Leads',
            value: String(metrics.totalLeads),
            sub: `${leads.filter((l) => l.status === 'New').length} new inbound · Avg score ${metrics.avgLeadScore}/100`,
            onClick: () => navigateToRecord('leads'),
          },
          {
            label: 'Qualified Leads',
            value: String(metrics.qualifiedLeads),
            sub: `${Math.round((metrics.qualifiedLeads / Math.max(1, metrics.totalLeads)) * 100)}% qualification rate`,
            onClick: () => navigateToRecord('leads'),
          },
          {
            label: 'Active Opportunities',
            value: String(metrics.activeOpportunities),
            sub: `${opportunities.filter((o) => o.stage === 'Negotiation').length} in late-stage negotiation`,
            onClick: () => navigateToRecord('pipeline'),
          },
          {
            label: 'Deals Won',
            value: String(metrics.dealsWon),
            sub: `${metrics.winRate}% win rate · ${formatCurrency(metrics.closedWonValue, currency, true)} booked`,
            onClick: () => navigateToRecord('reports'),
          },
          {
            label: 'Total Pipeline Value',
            value: formatCurrency(metrics.totalPipelineValue, currency, true),
            sub: `Across ${metrics.activeOpportunities} active enterprise deals`,
            onClick: () => navigateToRecord('pipeline'),
          },
          {
            label: 'Expected Revenue',
            value: formatCurrency(metrics.expectedRevenue, currency, true),
            sub: 'Probability-weighted open pipeline',
            onClick: () => navigateToRecord('forecast'),
          },
          {
            label: 'Conversion Rate',
            value: `${metrics.conversionRate.toFixed(1)}%`,
            sub: `${leads.filter((l) => l.status === 'Converted').length} leads converted to pipeline`,
            onClick: () => navigateToRecord('reports'),
          },
          {
            label: 'Monthly Revenue Target',
            value: formatCurrency(metrics.monthlyTarget, currency, true),
            sub: `${metrics.targetAchievementPct}% projected attainment this month`,
            progress: Math.min(100, metrics.targetAchievementPct),
            onClick: () => navigateToRecord('forecast'),
          },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={kpi.onClick}
            className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#111C30] dark:hover:border-slate-700"
          >
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {kpi.label}
            </span>
            <span className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {kpi.value}
            </span>
            {'progress' in kpi && typeof kpi.progress === 'number' ? (
              <div className="mt-3 space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-[#2563EB]"
                    style={{ width: `${kpi.progress}%` }}
                  />
                </div>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{kpi.sub}</span>
              </div>
            ) : (
              <span className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">{kpi.sub}</span>
            )}
          </button>
        ))}
      </section>

      {/* Row 1 Charts: Monthly Revenue Trend & Sales Pipeline Distribution */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Monthly Revenue Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Closed-won revenue trajectory vs monthly target ({currency})
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historicalTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatAxisMoney} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [
                    currency === 'INR' ? `₹${Number(v).toLocaleString('en-IN')}` : `$${Number(v).toLocaleString('en-US')}`,
                    '',
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="actual" name="Actual Revenue" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3.5 }} />
                <Line type="monotone" dataKey="target" name="Monthly Target" stroke="#94A3B8" strokeWidth={1.75} strokeDasharray="5 5" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Sales Pipeline Distribution
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total vs weighted deal value across active stages
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineByStage} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="stage" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatAxisMoney} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [
                    currency === 'INR' ? `₹${Number(v).toLocaleString('en-IN')}` : `$${Number(v).toLocaleString('en-US')}`,
                    '',
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="total" name="Total Pipeline" fill="#0F254A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="weighted" name="Weighted Value" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2 Charts: Deal Status Donut & Lead Sources Bar */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 xl:col-span-5 dark:border-slate-800 dark:bg-[#111C30]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Deal Status Breakdown
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Distribution across active, won, and lost opportunities
          </p>
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="h-56 w-full sm:w-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={dealStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {dealStatusData.map((entry, idx) => (
                      <Cell key={entry.name} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-3 w-full">
              {dealStatusData.map((item, idx) => {
                const pct =
                  opportunities.length > 0
                    ? Math.round((item.value / opportunities.length) * 100)
                    : 0;
                return (
                  <div key={item.name} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: DONUT_COLORS[idx] }}
                      />
                      <span className="text-sm text-slate-700 dark:text-slate-200">{item.name}</span>
                    </div>
                    <span className="font-mono text-sm font-medium text-slate-900 tabular-nums dark:text-white">
                      {item.value} <span className="text-xs text-slate-400">({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 xl:col-span-7 dark:border-slate-800 dark:bg-[#111C30]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Lead Sources
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Acquisition channel volume across {leads.length} enterprise leads
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={leadSourceData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="source" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} width={128} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Leads" fill="#2563EB" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3 Charts: Monthly Sales Performance & Revenue Forecast */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Monthly Sales Performance
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Actual booked vs weighted open pipeline against target
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={historicalTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatAxisMoney} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [
                    currency === 'INR' ? `₹${Number(v).toLocaleString('en-IN')}` : `$${Number(v).toLocaleString('en-US')}`,
                    '',
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="actual" name="Booked Revenue" fill="#1D4ED8" radius={[4, 4, 0, 0]} barSize={22} />
                <Bar dataKey="weighted" name="Weighted Open" fill="#60A5FA" radius={[4, 4, 0, 0]} barSize={22} />
                <Line type="monotone" dataKey="target" name="Target" stroke="#0F172A" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Revenue Forecast — Actual vs Projected
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Forward projection through Q1 2027 derived from weighted deal close dates
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateToRecord('forecast')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400 whitespace-nowrap"
            >
              Forecast Details <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatAxisMoney} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [
                    currency === 'INR' ? `₹${Number(v).toLocaleString('en-IN')}` : `$${Number(v).toLocaleString('en-US')}`,
                    '',
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area type="monotone" dataKey="projected" name="Projected Revenue" stroke="#2563EB" fill="#2563EB" fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="actual" name="Actual Booked" stroke="#10B981" fill="#10B981" fillOpacity={0.18} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Activities & Upcoming Follow-ups */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Sales Activities
            </h2>
            <button
              type="button"
              onClick={() => navigateToRecord('activities')}
              className="text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentActivities.map((act) => (
              <div key={act.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {act.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {act.associatedName} · {act.type} · {act.assignedTo}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                  {formatDateShort(act.date)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Follow-ups
            </h2>
            <button
              type="button"
              onClick={() => navigateToRecord('activities')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400"
            >
              <CalendarClock className="h-3.5 w-3.5" /> Schedule
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingFollowUps.map((act) => {
              const overdue = isDateOverdue(act.date, act.status);
              return (
                <div key={act.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {act.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {act.associatedName} ·{' '}
                      <span
                        className={
                          overdue
                            ? 'font-medium text-rose-600 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {overdue ? 'Overdue · ' : ''}
                        {formatDateShort(act.date)} at {act.time}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleActivityComplete(act.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:text-emerald-400 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Done
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
