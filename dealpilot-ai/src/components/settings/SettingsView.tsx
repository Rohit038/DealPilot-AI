import React, { useRef, useState } from 'react';
import { Download, Moon, RotateCcw, Save, Sun, Upload } from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import { TIMEZONES } from '../../data/seedData.ts';
import type { CRMState, CurrencyCode } from '../../types/crm.ts';
import { getTodayIso } from '../../utils/formatters.ts';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';

export function SettingsView() {
  const {
    state,
    supabaseEnabled,
    updateSettings,
    resetDemoData,
    importFullBackup,
    addToast,
  } = useCRM();

  const fileRef = useRef<HTMLInputElement>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [profile, setProfile] = useState(state.settings.profile);
  const [company, setCompany] = useState(state.settings.company);
  const [targets, setTargets] = useState(state.settings.targets);

  const handleSaveProfileAndCompany = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings((prev) => ({
      ...prev,
      profile,
      company,
      targets,
    }));
    addToast('success', 'Settings saved', 'Profile, company details, and revenue targets updated.');
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dealpilot-backup-${getTodayIso()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    addToast('success', 'Workspace backup downloaded');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as CRMState;
      if (!Array.isArray(parsed.leads) || !Array.isArray(parsed.opportunities)) {
        throw new Error('Invalid backup structure');
      }
      importFullBackup(parsed);
    } catch {
      addToast('error', 'Import failed', 'Please upload a valid DealPilot JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <form onSubmit={handleSaveProfileAndCompany} className="space-y-6">
        {/* User Profile */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111C30]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            User Profile
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Personal identity displayed across deals, emails, and activity logs.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Full Name
              </label>
              <input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Role / Title
              </label>
              <input
                value={profile.role}
                onChange={(e) => setProfile({ ...profile, role: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Work Email
              </label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Phone Number
              </label>
              <input
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Default Time Zone
              </label>
              <select
                value={profile.timeZone}
                onChange={(e) => setProfile({ ...profile, timeZone: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>{tz.label}</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Company Information & Sales Targets */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111C30]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Company Information &amp; Revenue Targets
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Targets dynamically drive attainment percentages on the Dashboard and Revenue Forecast.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Company Name
              </label>
              <input
                value={company.companyName}
                onChange={(e) => setCompany({ ...company, companyName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Headquarters
              </label>
              <input
                value={company.headquarters}
                onChange={(e) => setCompany({ ...company, headquarters: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Monthly Revenue Target (INR base)
              </label>
              <input
                type="number"
                min={0}
                step={500000}
                value={targets.monthlyTarget}
                onChange={(e) =>
                  setTargets({ ...targets, monthlyTarget: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Quarterly Revenue Target (INR base)
              </label>
              <input
                type="number"
                min={0}
                step={1000000}
                value={targets.quarterlyTarget}
                onChange={(e) =>
                  setTargets({ ...targets, quarterlyTarget: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Save className="h-4 w-4" />
              Save Profile &amp; Targets
            </button>
          </div>
        </section>
      </form>

      {/* Currency, Theme & Notification Preferences */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111C30]">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Display, Currency &amp; Notification Preferences
        </h2>

        <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
          <div className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Reporting Currency</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Default is INR (₹) with live USD ($) conversion across all charts and tables.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-1 dark:border-slate-700 self-start">
              {(['INR', 'USD'] as CurrencyCode[]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => updateSettings((prev) => ({ ...prev, currency: cur }))}
                  className={`rounded-md px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    state.settings.currency === cur
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  {cur === 'INR' ? 'INR (₹)' : 'USD ($)'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Interface Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between executive light workspace and low-glare dark mode.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-1 dark:border-slate-700 self-start">
              <button
                type="button"
                onClick={() => updateSettings((prev) => ({ ...prev, theme: 'light' }))}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium ${
                  state.settings.theme === 'light'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="h-3.5 w-3.5" /> Light
              </button>
              <button
                type="button"
                onClick={() => updateSettings((prev) => ({ ...prev, theme: 'dark' }))}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium ${
                  state.settings.theme === 'dark'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="h-3.5 w-3.5" /> Dark
              </button>
            </div>
          </div>

          {(
            [
              { key: 'overdueAlerts', label: 'Overdue Follow-up Alerts', desc: 'Highlight past-due meetings and follow-ups in the header bell.' },
              { key: 'dealStageChanges', label: 'Deal Stage Change Notifications', desc: 'Log activity events when deals move across pipeline stages.' },
              { key: 'weeklyForecastDigest', label: 'Weekly Revenue Forecast Digest', desc: 'Include weighted pipeline variance summary.' },
            ] as const
          ).map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4 py-4 last:pb-0">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{item.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={state.settings.notifications[item.key]}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    notifications: { ...prev.notifications, [item.key]: e.target.checked },
                  }))
                }
                className="h-4.5 w-4.5 rounded border-slate-300 text-[#2563EB]"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Data Management & Demo Reset */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111C30]">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Data Persistence &amp; Demo Management
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Active storage engine:{' '}
          <strong className="text-slate-800 dark:text-slate-200">
            {supabaseEnabled ? 'Supabase Cloud + Local Cache' : 'Browser localStorage (Demo Mode)'}
          </strong>
          . All records currently loaded are fictional enterprise B2B sample data.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON Backup
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" />
            Restore JSON Backup
          </button>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={resetDemoData}
        title="Reset All Demo Data"
        message="This will restore all sample leads, accounts, stakeholders, opportunities, activities, and targets back to the original DealPilot AI demo dataset. Any custom edits will be overwritten."
        confirmLabel="Reset Demo Data"
      />
    </div>
  );
}
