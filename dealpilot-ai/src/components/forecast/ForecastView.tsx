import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCRM } from '../../context/CRMContext.tsx';
import { SALES_REPS } from '../../data/seedData.ts';
import { convertCurrencyValue, formatCurrency, formatDateShort } from '../../utils/formatters.ts';

export function ForecastView() {
  const { state, navigateToRecord } = useCRM();
  const { opportunities, settings } = state;
  const currency = settings.currency;
  const isDark = settings.theme === 'dark';

  const [horizon, setHorizon] = useState<'monthly' | 'quarterly'>('monthly');

  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
  };

  const forecastData = useMemo(() => {
    const targetInr =
      horizon === 'monthly' ? settings.targets.monthlyTarget : settings.targets.quarterlyTarget;

    const isMonthInHorizon = (iso: string) => {
      if (horizon === 'monthly') return iso.startsWith('2026-12');
      // Q4 2026: Oct, Nov, Dec 2026
      return iso.startsWith('2026-10') || iso.startsWith('2026-11') || iso.startsWith('2026-12');
    };

    const closedWonInr = opportunities
      .filter((o) => o.stage === 'Closed Won' && isMonthInHorizon(o.closedAt || o.expectedCloseDate))
      .reduce((s, o) => s + o.dealValue, 0);

    const openInHorizon = opportunities.filter(
      (o) =>
        o.stage !== 'Closed Won' &&
        o.stage !== 'Closed Lost' &&
        (horizon === 'monthly'
          ? o.expectedCloseDate.startsWith('2026-12')
          : o.expectedCloseDate >= '2026-10-01' && o.expectedCloseDate <= '2027-02-28')
    );

    const allOpenOpps = opportunities.filter(
      (o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost'
    );

    const weightedPipelineInr = openInHorizon.reduce(
      (s, o) => s + (o.dealValue * o.winProbability) / 100,
      0
    );

    const totalWeightedAllOpen = allOpenOpps.reduce(
      (s, o) => s + (o.dealValue * o.winProbability) / 100,
      0
    );

    const conservativeOpen = openInHorizon
      .filter((o) => o.winProbability >= 70)
      .reduce((s, o) => s + (o.dealValue * o.winProbability) / 100, 0);

    const bestCaseOpen = openInHorizon
      .filter((o) => o.winProbability >= 25)
      .reduce((s, o) => s + o.dealValue, 0);

    const conservativeInr = closedWonInr + conservativeOpen;
    const mostLikelyInr = closedWonInr + weightedPipelineInr;
    const bestCaseInr = closedWonInr + bestCaseOpen;

    const revenueGapInr = Math.max(0, targetInr - mostLikelyInr);
    const achievementPct = targetInr > 0 ? Math.round((mostLikelyInr / targetInr) * 100) : 0;

    return {
      targetInr,
      closedWonInr,
      weightedPipelineInr,
      totalWeightedAllOpen,
      conservativeInr,
      mostLikelyInr,
      bestCaseInr,
      revenueGapInr,
      achievementPct,
      openInHorizon,
    };
  }, [opportunities, horizon, settings.targets]);

  const scenarioChartData = useMemo(
    () => [
      {
        scenario: 'Conservative',
        amount: convertCurrencyValue(forecastData.conservativeInr, currency),
      },
      {
        scenario: 'Most Likely',
        amount: convertCurrencyValue(forecastData.mostLikelyInr, currency),
      },
      {
        scenario: 'Best Case',
        amount: convertCurrencyValue(forecastData.bestCaseInr, currency),
      },
      {
        scenario: horizon === 'monthly' ? 'Monthly Target' : 'Quarterly Target',
        amount: convertCurrencyValue(forecastData.targetInr, currency),
      },
    ],
    [forecastData, currency, horizon]
  );

  const monthlyRollup = useMemo(() => {
    const months = [
      { key: '2026-10', label: 'Oct 2026' },
      { key: '2026-11', label: 'Nov 2026' },
      { key: '2026-12', label: 'Dec 2026' },
      { key: '2027-01', label: 'Jan 2027' },
      { key: '2027-02', label: 'Feb 2027' },
    ];
    return months.map((m) => {
      const won = opportunities
        .filter((o) => o.stage === 'Closed Won' && (o.closedAt || o.expectedCloseDate).startsWith(m.key))
        .reduce((s, o) => s + o.dealValue, 0);
      const weighted = opportunities
        .filter(
          (o) =>
            o.stage !== 'Closed Won' &&
            o.stage !== 'Closed Lost' &&
            o.expectedCloseDate.startsWith(m.key)
        )
        .reduce((s, o) => s + (o.dealValue * o.winProbability) / 100, 0);
      const best = opportunities
        .filter(
          (o) =>
            o.stage !== 'Closed Won' &&
            o.stage !== 'Closed Lost' &&
            o.expectedCloseDate.startsWith(m.key)
        )
        .reduce((s, o) => s + o.dealValue, 0);

      return {
        month: m.label,
        booked: convertCurrencyValue(won, currency),
        weighted: convertCurrencyValue(weighted, currency),
        bestCase: convertCurrencyValue(won + best, currency),
        target: convertCurrencyValue(settings.targets.monthlyTarget, currency),
      };
    });
  }, [opportunities, currency, settings.targets.monthlyTarget]);

  const repForecasts = useMemo(() => {
    const repQuota = Math.round(settings.targets.quarterlyTarget / SALES_REPS.length);
    return SALES_REPS.map((rep) => {
      const repDeals = opportunities.filter((o) => o.owner === rep);
      const closedWon = repDeals
        .filter((o) => o.stage === 'Closed Won')
        .reduce((s, o) => s + o.dealValue, 0);
      const weightedOpen = repDeals
        .filter((o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost')
        .reduce((s, o) => s + (o.dealValue * o.winProbability) / 100, 0);
      const projected = closedWon + weightedOpen;
      const attainment = repQuota > 0 ? Math.round((projected / repQuota) * 100) : 0;
      return {
        rep,
        quota: repQuota,
        closedWon,
        weightedOpen,
        projected,
        attainment,
      };
    }).sort((a, b) => b.projected - a.projected);
  }, [opportunities, settings.targets.quarterlyTarget]);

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
      {/* Horizon Switcher Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Dynamic forecast computed from live deal values, closing dates, and win probabilities.
        </p>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111C30] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setHorizon('monthly')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              horizon === 'monthly'
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Monthly Forecast (Dec 2026)
          </button>
          <button
            type="button"
            onClick={() => setHorizon('quarterly')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              horizon === 'quarterly'
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Quarterly Forecast (Q4–Q1)
          </button>
        </div>
      </div>

      {/* 6 Core Forecast KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {horizon === 'monthly' ? 'Monthly Revenue Target' : 'Quarterly Revenue Target'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {formatCurrency(forecastData.targetInr, currency, true)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Configured in Workspace Settings
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Closed-Won Revenue (Actual)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatCurrency(forecastData.closedWonInr, currency, true)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Confirmed booked deals in selected window
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Weighted Open Pipeline</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#2563EB] tabular-nums dark:text-blue-400">
            {formatCurrency(forecastData.weightedPipelineInr, currency, true)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Total open weighted across all periods: {formatCurrency(forecastData.totalWeightedAllOpen, currency, true)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Expected Revenue (Most Likely)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {formatCurrency(forecastData.mostLikelyInr, currency, true)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Closed Won + Weighted Open Pipeline
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Revenue Gap to Target</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              forecastData.revenueGapInr === 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {forecastData.revenueGapInr === 0
              ? 'Target Met'
              : formatCurrency(forecastData.revenueGapInr, currency, true)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {forecastData.revenueGapInr === 0
              ? 'Expected forecast exceeds target quota'
              : 'Additional weighted bookings needed'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Target Achievement</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {forecastData.achievementPct}%
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-[#2563EB]"
              style={{ width: `${Math.min(100, forecastData.achievementPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Three Forecast Scenario Strips */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Conservative Forecast
          </p>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-white">
            {formatCurrency(forecastData.conservativeInr, currency, true)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Closed Won + late-stage deals (≥70% win probability)
          </p>
        </div>
        <div className="rounded-xl border border-[#2563EB]/40 bg-white p-5 dark:border-blue-500/40 dark:bg-[#111C30]">
          <p className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
            Most-Likely Forecast
          </p>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-white">
            {formatCurrency(forecastData.mostLikelyInr, currency, true)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Closed Won + full probability-weighted open pipeline
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Best-Case Forecast
          </p>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-white">
            {formatCurrency(forecastData.bestCaseInr, currency, true)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Closed Won + unweighted value of active deals (≥25% prob.)
          </p>
        </div>
      </div>

      {/* Forecast Comparison Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Forecast Scenario Comparison
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Conservative, Most Likely, and Best Case vs Target ({currency})
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scenarioChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="scenario" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatAxisMoney} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={66} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [
                    currency === 'INR'
                      ? `₹${Number(v).toLocaleString('en-IN')}`
                      : `$${Number(v).toLocaleString('en-US')}`,
                    'Amount',
                  ]}
                />
                <Bar dataKey="amount" fill="#2563EB" radius={[4, 4, 0, 0]} barSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Monthly Closing Schedule &amp; Target Line
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Booked vs weighted pipeline grouped by expected close month
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyRollup} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatAxisMoney} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={66} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [
                    currency === 'INR'
                      ? `₹${Number(v).toLocaleString('en-IN')}`
                      : `$${Number(v).toLocaleString('en-US')}`,
                    '',
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="booked" name="Closed Won" stackId="a" fill="#10B981" barSize={26} />
                <Bar dataKey="weighted" name="Weighted Open" stackId="a" fill="#2563EB" radius={[4, 4, 0, 0]} barSize={26} />
                <Line type="monotone" dataKey="target" name="Monthly Target" stroke="#0F172A" strokeWidth={2} strokeDasharray="4 4" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Rep Forecast Table + Closing Deals Table */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white xl:col-span-6 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Sales Representative Forecast Attainment
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Representative</th>
                  <th className="px-4 py-3 text-right">Booked</th>
                  <th className="px-4 py-3 text-right">Weighted</th>
                  <th className="px-4 py-3 text-right">Projected</th>
                  <th className="px-4 py-3 text-right">Attainment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {repForecasts.map((row) => (
                  <tr key={row.rep}>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{row.rep}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatCurrency(row.closedWon, currency, true)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-300">
                      {formatCurrency(row.weightedOpen, currency, true)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-white">
                      {formatCurrency(row.projected, currency, true)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      <span
                        className={
                          row.attainment >= 100
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : row.attainment >= 70
                              ? 'text-[#2563EB] dark:text-blue-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {row.attainment}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white xl:col-span-6 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Deals Contributing to Forecast ({forecastData.openInHorizon.length})
            </h2>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Opportunity</th>
                  <th className="px-4 py-3">Close</th>
                  <th className="px-4 py-3 text-right">Prob.</th>
                  <th className="px-4 py-3 text-right">Weighted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {forecastData.openInHorizon
                  .slice()
                  .sort((a, b) => a.expectedCloseDate.localeCompare(b.expectedCloseDate))
                  .map((opp) => (
                    <tr key={opp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => navigateToRecord('pipeline', opp.id)}
                          className="text-left font-medium text-slate-900 hover:text-[#2563EB] dark:text-white dark:hover:text-blue-400"
                        >
                          {opp.companyName}
                        </button>
                        <p className="truncate text-xs text-slate-500">{opp.stage}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateShort(opp.expectedCloseDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {opp.winProbability}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#2563EB] tabular-nums dark:text-blue-400">
                        {formatCurrency((opp.dealValue * opp.winProbability) / 100, currency, true)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
