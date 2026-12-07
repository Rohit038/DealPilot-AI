import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  Globe,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import { SALES_REPS, TIMEZONES } from '../../data/seedData.ts';
import type { Activity, ActivityPriority, ActivityStatus, ActivityType } from '../../types/crm.ts';
import { formatDateShort, getTodayIso, isDateOverdue } from '../../utils/formatters.ts';
import { Modal } from '../ui/Modal.tsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';

const ACTIVITY_TYPES: ActivityType[] = [
  'Client Call',
  'Email',
  'Online Meeting',
  'In-person Meeting',
  'Proposal Submission',
  'Follow-up',
  'Task',
];

const EMPTY_ACTIVITY: Omit<Activity, 'id'> = {
  title: '',
  associatedType: 'Account',
  associatedName: '',
  type: 'Online Meeting',
  date: getTodayIso(),
  time: '11:00',
  timeZone: 'Asia/Kolkata',
  assignedTo: SALES_REPS[0],
  priority: 'Medium',
  status: 'Scheduled',
  notes: '',
};

function formatNowInTimezone(tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(new Date());
  } catch {
    return tz;
  }
}

export function ActivitiesView() {
  const {
    state,
    addActivity,
    updateActivity,
    toggleActivityComplete,
    deleteActivity,
  } = useCRM();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Scheduled' | 'Overdue' | 'Completed'>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'next7' | 'overdue'>('all');
  const [displayTimeZone, setDisplayTimeZone] = useState(state.settings.profile.timeZone);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAct, setEditingAct] = useState<Activity | null>(null);
  const [formData, setFormData] = useState<Omit<Activity, 'id'>>(EMPTY_ACTIVITY);
  const [deleteTarget, setDeleteTarget] = useState<Activity | null>(null);

  const today = getTodayIso();

  const overdueActivities = useMemo(
    () =>
      state.activities
        .filter((a) => isDateOverdue(a.date, a.status))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.activities]
  );

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    const next7Date = new Date();
    next7Date.setDate(next7Date.getDate() + 7);
    const next7Iso = next7Date.toISOString().slice(0, 10);

    return state.activities
      .filter((a) => {
        const overdue = isDateOverdue(a.date, a.status);
        if (statusFilter === 'Overdue' && !overdue) return false;
        if (statusFilter === 'Scheduled' && a.status !== 'Scheduled') return false;
        if (statusFilter === 'Completed' && a.status !== 'Completed') return false;
        if (typeFilter !== 'All' && a.type !== typeFilter) return false;
        if (dateFilter === 'today' && a.date !== today) return false;
        if (dateFilter === 'overdue' && !overdue) return false;
        if (dateFilter === 'next7' && (a.date < today || a.date > next7Iso)) return false;
        if (
          q &&
          !a.title.toLowerCase().includes(q) &&
          !a.associatedName.toLowerCase().includes(q) &&
          !a.assignedTo.toLowerCase().includes(q) &&
          !a.notes.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'Scheduled' ? -1 : 1;
        return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
      });
  }, [state.activities, search, statusFilter, typeFilter, dateFilter, today]);

  const calendarGroups = useMemo(() => {
    const groups = new Map<string, Activity[]>();
    filteredActivities.forEach((a) => {
      const list = groups.get(a.date) || [];
      list.push(a);
      groups.set(a.date, list);
    });
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredActivities]);

  const openCreateModal = () => {
    setEditingAct(null);
    setFormData({
      ...EMPTY_ACTIVITY,
      timeZone: displayTimeZone,
      assignedTo: state.settings.profile.name,
    });
    setFormOpen(true);
  };

  const openEditModal = (act: Activity) => {
    setEditingAct(act);
    const { id: _id, ...rest } = act;
    setFormData(rest);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.associatedName.trim()) return;
    if (editingAct) {
      updateActivity(editingAct.id, formData);
    } else {
      addActivity(formData);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Top Bar: Time Zone Reference + View Toggle + New Activity */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-[#111C30]">
            <Globe className="h-3.5 w-3.5 text-[#2563EB]" />
            <select
              aria-label="Reference time zone"
              value={displayTimeZone}
              onChange={(e) => setDisplayTimeZone(e.target.value)}
              className="bg-transparent font-medium text-slate-700 focus:outline-none dark:text-slate-200"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value} className="dark:bg-slate-900">
                  {tz.label}
                </option>
              ))}
            </select>
            <span className="hidden font-mono text-slate-400 sm:inline">
              · {formatNowInTimezone(displayTimeZone)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111C30]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                viewMode === 'calendar'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" /> Meeting Calendar
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Schedule Activity
          </button>
        </div>
      </div>

      {/* Overdue Follow-up Alerts Panel */}
      {overdueActivities.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/25">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-800 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Overdue Follow-ups ({overdueActivities.length})
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter('Overdue')}
              className="text-xs font-medium text-rose-700 hover:underline dark:text-rose-300"
            >
              Filter overdue
            </button>
          </div>
          <div className="mt-3 divide-y divide-rose-200/70 dark:divide-rose-900/50">
            {overdueActivities.slice(0, 4).map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900 dark:text-white">{act.title}</p>
                  <p className="text-xs text-rose-700 dark:text-rose-300">
                    {act.associatedName} · Due {formatDateShort(act.date)} ({act.time} {act.timeZone}) · {act.assignedTo}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleActivityComplete(act.id)}
                  className="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 whitespace-nowrap"
                >
                  Mark Completed
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Controls */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/90 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-[#111C30]">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activity, lead, account, or owner..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Statuses</option>
          <option value="Scheduled">Scheduled</option>
          <option value="Overdue">Overdue</option>
          <option value="Completed">Completed</option>
        </select>
        <select
          aria-label="Filter by activity type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Activity Types</option>
          {ACTIVITY_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Filter by date range"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="all">All Dates</option>
          <option value="today">Today</option>
          <option value="next7">Next 7 Days</option>
          <option value="overdue">Overdue Only</option>
        </select>
      </div>

      {/* Main Content: List View vs Meeting Calendar Agenda */}
      {viewMode === 'list' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#111C30]">
          {filteredActivities.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-white">No activities found.</p>
              <p className="mt-1 text-xs text-slate-500">Adjust filters or schedule a new client meeting.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <tr>
                    <th className="w-10 px-4 py-3">Done</th>
                    <th className="px-4 py-3">Activity &amp; Record</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Schedule &amp; Time Zone</th>
                    <th className="px-4 py-3">Assigned</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredActivities.map((act) => {
                    const overdue = isDateOverdue(act.date, act.status);
                    const completed = act.status === 'Completed';
                    return (
                      <tr
                        key={act.id}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => toggleActivityComplete(act.id)}
                            aria-label={completed ? 'Mark incomplete' : 'Mark completed'}
                            className="text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400"
                          >
                            {completed ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-5 w-5" />
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <p
                            className={`font-medium ${
                              completed
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {act.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {act.associatedType}: {act.associatedName}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {act.type}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                          <p
                            className={
                              overdue
                                ? 'font-semibold text-rose-600 dark:text-rose-400'
                                : 'text-slate-800 dark:text-slate-200'
                            }
                          >
                            {formatDateShort(act.date)} · {act.time}
                          </p>
                          <p className="text-[11px] text-slate-400">{act.timeZone}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {act.assignedTo}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          <span
                            className={
                              act.priority === 'High'
                                ? 'text-rose-700 dark:text-rose-400'
                                : act.priority === 'Medium'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            {act.priority}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                          <span
                            className={
                              completed
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : overdue
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-[#2563EB] dark:text-blue-400'
                            }
                          >
                            {completed ? 'Completed' : overdue ? 'Overdue' : 'Scheduled'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(act)}
                              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(act)}
                              className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {calendarGroups.length === 0 ? (
            <div className="col-span-full rounded-xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111C30]">
              No scheduled meetings or tasks match your filters.
            </div>
          ) : (
            calendarGroups.map(([date, items]) => {
              const isPast = date < today;
              return (
                <div
                  key={date}
                  className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {formatDateShort(date)}
                    </h3>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {items.length} item{items.length === 1 ? '' : 's'}
                      {date === today ? ' · Today' : isPast ? ' · Past' : ''}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {items.map((act) => (
                      <div key={act.id} className="flex items-start justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-white">{act.title}</p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {act.time} ({act.timeZone}) · {act.type}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {act.associatedName} · {act.assignedTo}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleActivityComplete(act.id)}
                          className="shrink-0 text-slate-400 hover:text-emerald-600"
                        >
                          {act.status === 'Completed' ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
                          ) : (
                            <Circle className="h-4.5 w-4.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Add / Edit Activity Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingAct ? 'Edit Activity' : 'Schedule Activity or Meeting'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Activity Title *
              </label>
              <input
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Executive Security Architecture Review"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Record Type
              </label>
              <select
                value={formData.associatedType}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    associatedType: e.target.value as Activity['associatedType'],
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="Lead">Lead</option>
                <option value="Account">Account</option>
                <option value="Opportunity">Opportunity</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Associated Lead or Account *
              </label>
              <input
                required
                list="dealpilot-entities-list"
                value={formData.associatedName}
                onChange={(e) => setFormData({ ...formData, associatedName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <datalist id="dealpilot-entities-list">
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.companyName} />
                ))}
                {state.leads.map((l) => (
                  <option key={l.id} value={l.companyName} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Activity Type
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as ActivityType })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Assigned Person
              </label>
              <select
                value={formData.assignedTo}
                onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {SALES_REPS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Date
              </label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Time
              </label>
              <input
                type="time"
                required
                value={formData.time}
                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Time Zone (International Client Meetings)
              </label>
              <select
                value={formData.timeZone}
                onChange={(e) => setFormData({ ...formData, timeZone: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>{tz.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) =>
                  setFormData({ ...formData, priority: e.target.value as ActivityPriority })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value as ActivityStatus })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="Scheduled">Scheduled</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Notes &amp; Agenda
            </label>
            <textarea
              rows={3}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              {editingAct ? 'Save Activity' : 'Schedule Activity'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteActivity(deleteTarget.id);
        }}
        title="Delete Activity"
        message={deleteTarget ? `Delete "${deleteTarget.title}" permanently?` : ''}
      />
    </div>
  );
}
