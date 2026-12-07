import React from 'react';
import {
  BarChart3,
  Bot,
  Building2,
  CalendarClock,
  Kanban,
  LayoutDashboard,
  Settings,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import type { NavSection } from '../../types/crm.ts';
import { isDateOverdue } from '../../utils/formatters.ts';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'leads', label: 'Leads', icon: Users },
  { id: 'accounts', label: 'Accounts', icon: Building2 },
  { id: 'pipeline', label: 'Sales Pipeline', icon: Kanban },
  { id: 'ai-assistant', label: 'AI Sales Assistant', icon: Bot },
  { id: 'forecast', label: 'Revenue Forecast', icon: TrendingUp },
  { id: 'activities', label: 'Activities & Meetings', icon: CalendarClock },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { activeNav, setActiveNav, setSelectedRecordId, state } = useCRM();

  const overdueCount = state.activities.filter((a) => isDateOverdue(a.date, a.status)).length;
  const openDealsCount = state.opportunities.filter(
    (o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost'
  ).length;

  const handleSelect = (id: NavSection) => {
    setActiveNav(id);
    setSelectedRecordId(null);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#0A162C] text-slate-300">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 17L10 11L14 15L20 7" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M15 7H20V12" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            DealPilot AI
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          const countHint =
            item.id === 'pipeline'
              ? openDealsCount
              : item.id === 'activities' && overdueCount > 0
                ? overdueCount
                : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {countHint !== null && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    item.id === 'activities' && !isActive
                      ? 'text-rose-400 font-semibold'
                      : isActive
                        ? 'text-blue-100'
                        : 'text-slate-400'
                  }`}
                >
                  {countHint}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Workspace summary footer */}
      <div className="border-t border-white/10 px-5 py-4">
        <p className="truncate text-xs font-medium text-slate-200">
          {state.settings.company.companyName}
        </p>
        <p className="mt-1 text-xs text-slate-400 tabular-nums">
          Currency: {state.settings.currency === 'INR' ? 'INR (₹)' : 'USD ($)'} · FY {state.settings.company.fiscalYearStart}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-[252px] shrink-0 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-[264px] shadow-2xl">{navContent}</aside>
        </div>
      )}
    </>
  );
}
