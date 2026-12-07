import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import type { NavSection } from '../../types/crm.ts';
import { formatDateShort, isDateOverdue } from '../../utils/formatters.ts';

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Executive Dashboard',
  leads: 'Lead Management',
  accounts: 'Enterprise Accounts',
  pipeline: 'Sales Pipeline',
  'ai-assistant': 'AI Sales Assistant',
  forecast: 'Revenue Forecast',
  activities: 'Activities & Meetings',
  reports: 'Reports & Analytics',
  settings: 'Workspace Settings',
};

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const {
    state,
    activeNav,
    navigateToRecord,
    toggleActivityComplete,
    updateSettings,
  } = useCRM();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchFocused(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const matches: {
      id: string;
      title: string;
      subtitle: string;
      category: string;
      nav: NavSection;
    }[] = [];

    state.leads.forEach((l) => {
      if (
        l.contactName.toLowerCase().includes(q) ||
        l.companyName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q)
      ) {
        matches.push({
          id: l.id,
          title: l.contactName,
          subtitle: `${l.companyName} · ${l.status}`,
          category: 'Lead',
          nav: 'leads',
        });
      }
    });

    state.accounts.forEach((a) => {
      if (
        a.companyName.toLowerCase().includes(q) ||
        a.industry.toLowerCase().includes(q) ||
        a.headquarters.toLowerCase().includes(q)
      ) {
        matches.push({
          id: a.id,
          title: a.companyName,
          subtitle: `${a.industry} · ${a.headquarters}`,
          category: 'Account',
          nav: 'accounts',
        });
      }
    });

    state.opportunities.forEach((o) => {
      if (
        o.title.toLowerCase().includes(q) ||
        o.companyName.toLowerCase().includes(q) ||
        o.contactPerson.toLowerCase().includes(q)
      ) {
        matches.push({
          id: o.id,
          title: o.title,
          subtitle: `${o.companyName} · ${o.stage}`,
          category: 'Deal',
          nav: 'pipeline',
        });
      }
    });

    state.activities.forEach((act) => {
      if (
        act.title.toLowerCase().includes(q) ||
        act.associatedName.toLowerCase().includes(q)
      ) {
        matches.push({
          id: act.id,
          title: act.title,
          subtitle: `${act.associatedName} · ${formatDateShort(act.date)}`,
          category: 'Activity',
          nav: 'activities',
        });
      }
    });

    return matches.slice(0, 8);
  }, [searchQuery, state.leads, state.accounts, state.opportunities, state.activities]);

  const alertActivities = useMemo(() => {
    return state.activities
      .filter((a) => a.status !== 'Completed')
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6);
  }, [state.activities]);

  const overdueCount = useMemo(
    () => state.activities.filter((a) => isDateOverdue(a.date, a.status)).length,
    [state.activities]
  );

  const initials = state.settings.profile.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-[#0F172A]">
      {/* Left: Mobile menu button + Section Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
          {SECTION_TITLES[activeNav]}
        </h1>
      </div>

      {/* Center: Global Search */}
      <div ref={searchRef} className="relative hidden max-w-md flex-1 md:block">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search leads, accounts, deals, or activities..."
          aria-label="Global CRM search"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-[#3B82F6] dark:focus:bg-slate-900"
        />

        {searchFocused && searchQuery.trim().length > 0 && (
          <div className="absolute right-0 left-0 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#111C30]">
            {searchResults.length === 0 ? (
              <div className="px-4 py-5 text-center text-sm text-slate-500 dark:text-slate-400">
                No records match “{searchQuery}”.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {searchResults.map((item) => (
                  <li key={`${item.category}-${item.id}`}>
                    <button
                      type="button"
                      onClick={() => {
                        navigateToRecord(item.nav, item.id);
                        setSearchQuery('');
                        setSearchFocused(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {item.subtitle}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-[#2563EB] dark:text-blue-400">
                        {item.category}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Right: Notifications + Profile Menu */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Notifications Popover */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Open follow-up alerts"
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Bell className="h-5 w-5" />
            {overdueCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                {overdueCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96 dark:border-slate-700 dark:bg-[#111C30]">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Follow-up Alerts
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {overdueCount} overdue
                </span>
              </div>
              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {alertActivities.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    All follow-ups are up to date.
                  </p>
                ) : (
                  alertActivities.map((act) => {
                    const overdue = isDateOverdue(act.date, act.status);
                    return (
                      <div
                        key={act.id}
                        className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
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
                                  : ''
                              }
                            >
                              {overdue ? 'Overdue: ' : ''}
                              {formatDateShort(act.date)}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleActivityComplete(act.id)}
                          title="Mark complete"
                          className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-500 transition-colors hover:border-emerald-500 hover:text-emerald-600 dark:border-slate-700 dark:text-slate-400"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="border-t border-slate-200 px-4 py-2.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    navigateToRecord('activities');
                    setNotifOpen(false);
                  }}
                  className="w-full text-center text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400"
                >
                  View all activities &amp; meetings
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {!avatarFailed && state.settings.profile.avatarUrl ? (
              <img
                src={state.settings.profile.avatarUrl}
                alt={state.settings.profile.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0A162C] text-xs font-semibold text-white">
                {initials}
              </div>
            )}
            <div className="hidden sm:block">
              <p className="text-sm font-medium leading-tight text-slate-900 dark:text-white whitespace-nowrap">
                {state.settings.profile.name}
              </p>
              <p className="text-xs leading-tight text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {state.settings.profile.role}
              </p>
            </div>
            <ChevronDown className="hidden h-4 w-4 text-slate-400 sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#111C30]">
              <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {state.settings.profile.name}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {state.settings.profile.email}
                </p>
              </div>
              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateSettings((s) => ({
                      ...s,
                      currency: s.currency === 'INR' ? 'USD' : 'INR',
                    }))
                  }
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Display Currency</span>
                  <span className="font-mono text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                    {state.settings.currency === 'INR' ? 'INR (₹)' : 'USD ($)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings((s) => ({
                      ...s,
                      theme: s.theme === 'dark' ? 'light' : 'dark',
                    }))
                  }
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Theme Mode</span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {state.settings.theme === 'dark' ? (
                      <>
                        <Moon className="h-3.5 w-3.5" /> Dark
                      </>
                    ) : (
                      <>
                        <Sun className="h-3.5 w-3.5" /> Light
                      </>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateToRecord('settings');
                    setProfileOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  Workspace Settings
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
