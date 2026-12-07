import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import { SALES_REPS } from '../../data/seedData.ts';
import { PIPELINE_STAGES, type Opportunity, type PipelineStage } from '../../types/crm.ts';
import { formatCurrency, formatDateShort, getTodayIso } from '../../utils/formatters.ts';
import { Modal } from '../ui/Modal.tsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';

const EMPTY_OPP: Omit<Opportunity, 'id' | 'createdAt' | 'interactions'> = {
  title: '',
  companyName: '',
  dealValue: 3500000,
  contactPerson: '',
  expectedCloseDate: getTodayIso(),
  winProbability: 40,
  owner: SALES_REPS[0],
  stage: 'Qualified',
  notes: '',
  nextSteps: '',
};

export function PipelineView() {
  const {
    state,
    selectedRecordId,
    setSelectedRecordId,
    navigateToRecord,
    addOpportunity,
    updateOpportunity,
    moveOpportunityStage,
    addDealInteraction,
    deleteOpportunity,
  } = useCRM();

  const currency = state.settings.currency;

  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('All');
  const [valueFilter, setValueFilter] = useState<'all' | 'under30' | '30to50' | 'over50'>('all');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropStage, setDropStage] = useState<PipelineStage | null>(null);

  const [detailOppId, setDetailOppId] = useState<string | null>(null);
  const [newInteractionNote, setNewInteractionNote] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [formData, setFormData] = useState<Omit<Opportunity, 'id' | 'createdAt' | 'interactions'>>(EMPTY_OPP);
  const [deleteTarget, setDeleteTarget] = useState<Opportunity | null>(null);

  useEffect(() => {
    if (selectedRecordId && state.opportunities.some((o) => o.id === selectedRecordId)) {
      setDetailOppId(selectedRecordId);
      setSelectedRecordId(null);
    }
  }, [selectedRecordId, state.opportunities, setSelectedRecordId]);

  const filteredOpps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.opportunities.filter((o) => {
      if (ownerFilter !== 'All' && o.owner !== ownerFilter) return false;
      if (valueFilter === 'under30' && o.dealValue >= 3000000) return false;
      if (valueFilter === '30to50' && (o.dealValue < 3000000 || o.dealValue > 5000000)) return false;
      if (valueFilter === 'over50' && o.dealValue <= 5000000) return false;
      if (
        q &&
        !o.title.toLowerCase().includes(q) &&
        !o.companyName.toLowerCase().includes(q) &&
        !o.contactPerson.toLowerCase().includes(q) &&
        !o.owner.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.opportunities, search, ownerFilter, valueFilter]);

  const summary = useMemo(() => {
    const open = filteredOpps.filter((o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost');
    const won = filteredOpps.filter((o) => o.stage === 'Closed Won');
    const totalPipeline = open.reduce((s, o) => s + o.dealValue, 0);
    const weightedPipeline = open.reduce((s, o) => s + (o.dealValue * o.winProbability) / 100, 0);
    const wonRevenue = won.reduce((s, o) => s + o.dealValue, 0);
    return { openCount: open.length, totalPipeline, weightedPipeline, wonRevenue };
  }, [filteredOpps]);

  const detailOpp = useMemo(
    () => state.opportunities.find((o) => o.id === detailOppId) ?? null,
    [state.opportunities, detailOppId]
  );

  const openCreateModal = (stage: PipelineStage = 'Qualified') => {
    setEditingOpp(null);
    setFormData({ ...EMPTY_OPP, stage });
    setFormOpen(true);
  };

  const openEditModal = (opp: Opportunity) => {
    setEditingOpp(opp);
    const { id: _id, createdAt: _created, interactions: _int, closedAt: _closed, ...rest } = opp;
    setFormData(rest);
    setFormOpen(true);
  };

  const handleSaveOpp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.companyName.trim()) return;
    if (editingOpp) {
      updateOpportunity(editingOpp.id, formData);
    } else {
      addOpportunity(formData);
    }
    setFormOpen(false);
  };

  const handleDropOnStage = (stage: PipelineStage) => {
    if (draggedId) {
      moveOpportunityStage(draggedId, stage);
    }
    setDraggedId(null);
    setDropStage(null);
  };

  return (
    <div className="space-y-5">
      {/* Pipeline Metrics Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Open Pipeline Value</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {formatCurrency(summary.totalPipeline, currency, true)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Weighted Pipeline (Value × Prob.)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#2563EB] tabular-nums dark:text-blue-400">
            {formatCurrency(summary.weightedPipeline, currency, true)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Opportunities</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-white">
            {summary.openCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#111C30]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Closed Won Booked</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatCurrency(summary.wonRevenue, currency, true)}
          </p>
        </div>
      </div>

      {/* Filters & New Deal Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-4 md:flex-row md:items-center md:justify-between dark:border-slate-800 dark:bg-[#111C30]">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search deal, company, or contact..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            aria-label="Filter by deal owner"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="All">All Sales Owners</option>
            {SALES_REPS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select
            aria-label="Filter by deal value"
            value={valueFilter}
            onChange={(e) => setValueFilter(e.target.value as typeof valueFilter)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All Deal Values</option>
            <option value="under30">Under {formatCurrency(3000000, currency, true)}</option>
            <option value="30to50">
              {formatCurrency(3000000, currency, true)} – {formatCurrency(5000000, currency, true)}
            </option>
            <option value="over50">Over {formatCurrency(5000000, currency, true)}</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => openCreateModal('Qualified')}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Opportunity
        </button>
      </div>

      {/* Horizontal 7-Stage Kanban Board */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {PIPELINE_STAGES.map((stage) => {
          const stageDeals = filteredOpps.filter((o) => o.stage === stage);
          const stageTotal = stageDeals.reduce((s, o) => s + o.dealValue, 0);
          const stageWeighted = stageDeals.reduce(
            (s, o) => s + (o.dealValue * o.winProbability) / 100,
            0
          );
          const isDropActive = dropStage === stage;

          return (
            <div
              key={stage}
              onDragOver={(e) => {
                e.preventDefault();
                if (dropStage !== stage) setDropStage(stage);
              }}
              onDragLeave={() => {
                if (dropStage === stage) setDropStage(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnStage(stage);
              }}
              className={`flex w-[300px] shrink-0 flex-col rounded-xl border transition-colors ${
                isDropActive
                  ? 'border-[#2563EB] bg-blue-50/50 dark:bg-blue-950/25'
                  : 'border-slate-200/90 bg-slate-100/70 dark:border-slate-800 dark:bg-[#0D1729]'
              }`}
            >
              {/* Column Header */}
              <div className="border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {stage}
                  </h3>
                  <span className="font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                    {stageDeals.length}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {formatCurrency(stageTotal, currency, true)}
                  {stage !== 'Closed Won' && stage !== 'Closed Lost' && (
                    <span> · Wtd {formatCurrency(stageWeighted, currency, true)}</span>
                  )}
                </p>
              </div>

              {/* Cards */}
              <div className="flex flex-1 flex-col gap-3 p-3 min-h-[340px]">
                {stageDeals.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300/80 p-4 text-center text-xs text-slate-400 dark:border-slate-700">
                    Drag a deal here
                  </div>
                ) : (
                  stageDeals.map((opp) => {
                    const weightedVal = (opp.dealValue * opp.winProbability) / 100;
                    return (
                      <div
                        key={opp.id}
                        draggable
                        onDragStart={() => setDraggedId(opp.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDropStage(null);
                        }}
                        className="group cursor-grab rounded-lg border border-slate-200/90 bg-white p-3.5 transition-shadow hover:shadow-md active:cursor-grabbing dark:border-slate-800 dark:bg-[#111C30]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {opp.companyName}
                          </span>
                          <GripVertical className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-slate-500 dark:text-slate-600" />
                        </div>

                        <button
                          type="button"
                          onClick={() => setDetailOppId(opp.id)}
                          className="mt-1 block text-left text-sm font-semibold leading-snug text-slate-900 hover:text-[#2563EB] dark:text-white dark:hover:text-blue-400"
                        >
                          {opp.title}
                        </button>

                        <div className="mt-3 flex items-baseline justify-between font-mono tabular-nums">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {formatCurrency(opp.dealValue, currency, true)}
                          </span>
                          <span className="text-xs text-[#2563EB] dark:text-blue-400">
                            {opp.winProbability}% · {formatCurrency(weightedVal, currency, true)}
                          </span>
                        </div>

                        <div className="mt-2.5 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <p className="truncate">
                            {opp.contactPerson} · {opp.owner}
                          </p>
                          <p className="flex items-center gap-1 font-mono tabular-nums">
                            <Calendar className="h-3 w-3" />
                            Close {formatDateShort(opp.expectedCloseDate)}
                          </p>
                        </div>

                        {/* Quick Stage Move */}
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <select
                            aria-label={`Move ${opp.title} stage`}
                            value={opp.stage}
                            onChange={(e) =>
                              moveOpportunityStage(opp.id, e.target.value as PipelineStage)
                            }
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            {PIPELINE_STAGES.map((st) => (
                              <option key={st} value={st}>
                                Move to: {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}

                <button
                  type="button"
                  onClick={() => openCreateModal(stage)}
                  className="mt-auto inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Deal
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Opportunity Detail Side Drawer */}
      {detailOpp && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailOppId(null);
          }}
        >
          <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111C30]">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <p className="font-mono text-xs text-slate-400">
                  {detailOpp.id} · {detailOpp.companyName}
                </p>
                <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {detailOpp.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailOppId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Top Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDetailOppId(null);
                    navigateToRecord('ai-assistant', detailOpp.id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Analyze with AI Strategy
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(detailOpp)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Deal
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(detailOpp)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>

              {/* Metrics + Interactive Win Probability */}
              <div className="grid grid-cols-2 gap-4 border-y border-slate-100 py-4 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Deal Value</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-white">
                    {formatCurrency(detailOpp.dealValue, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Weighted Value</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold text-[#2563EB] tabular-nums dark:text-blue-400">
                    {formatCurrency((detailOpp.dealValue * detailOpp.winProbability) / 100, currency)}
                  </p>
                </div>
                <div className="col-span-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Win Probability
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                      {detailOpp.winProbability}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={detailOpp.winProbability}
                    onChange={(e) =>
                      updateOpportunity(detailOpp.id, { winProbability: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-[#2563EB]"
                  />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Current Stage</p>
                  <select
                    value={detailOpp.stage}
                    onChange={(e) =>
                      moveOpportunityStage(detailOpp.id, e.target.value as PipelineStage)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {PIPELINE_STAGES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Expected Close Date</p>
                  <p className="mt-1.5 font-mono text-sm font-medium text-slate-900 tabular-nums dark:text-white">
                    {formatDateShort(detailOpp.expectedCloseDate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Primary Contact</p>
                  <p className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">
                    {detailOpp.contactPerson}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Sales Representative</p>
                  <p className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">{detailOpp.owner}</p>
                </div>
              </div>

              {/* Next Steps & Notes */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Recommended Next Steps
                  </h3>
                  <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                    {detailOpp.nextSteps || 'No next step recorded.'}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Opportunity Notes
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {detailOpp.notes || 'No notes recorded.'}
                  </p>
                </div>
              </div>

              {/* Interaction History + Add Note */}
              <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Interaction History
                </h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newInteractionNote.trim()) return;
                    addDealInteraction(detailOpp.id, newInteractionNote);
                    setNewInteractionNote('');
                  }}
                  className="mt-3 flex gap-2"
                >
                  <input
                    value={newInteractionNote}
                    onChange={(e) => setNewInteractionNote(e.target.value)}
                    placeholder="Log a call summary, objection, or commercial update..."
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Log
                  </button>
                </form>

                <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {detailOpp.interactions.length === 0 ? (
                    <p className="py-4 text-xs text-slate-400">No deal updates logged yet.</p>
                  ) : (
                    detailOpp.interactions.map((item) => (
                      <div key={item.id} className="py-3">
                        <p className="text-sm text-slate-800 dark:text-slate-200">{item.note}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {item.author} · {formatDateShort(item.date)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Opportunity Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingOpp ? `Edit Opportunity · ${editingOpp.id}` : 'New Sales Opportunity'}
      >
        <form onSubmit={handleSaveOpp} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Deal Title *
              </label>
              <input
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Nexora Multi-Region Revenue Cloud"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Company Name *
              </label>
              <input
                required
                list="dealpilot-accounts-list"
                value={formData.companyName}
                onChange={(e) => {
                  const companyName = e.target.value;
                  const match = state.accounts.find(
                    (a) => a.companyName.toLowerCase() === companyName.toLowerCase()
                  );
                  setFormData({ ...formData, companyName, accountId: match?.id });
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <datalist id="dealpilot-accounts-list">
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.companyName} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Contact Person *
              </label>
              <input
                required
                value={formData.contactPerson}
                onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Deal Value (INR base)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={formData.dealValue}
                onChange={(e) =>
                  setFormData({ ...formData, dealValue: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Win Probability (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={formData.winProbability}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    winProbability: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Pipeline Stage
              </label>
              <select
                value={formData.stage}
                onChange={(e) => setFormData({ ...formData, stage: e.target.value as PipelineStage })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {PIPELINE_STAGES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Expected Closing Date
              </label>
              <input
                type="date"
                value={formData.expectedCloseDate}
                onChange={(e) => setFormData({ ...formData, expectedCloseDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Sales Representative
              </label>
              <select
                value={formData.owner}
                onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {SALES_REPS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Next Steps
              </label>
              <input
                value={formData.nextSteps}
                onChange={(e) => setFormData({ ...formData, nextSteps: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Notes
              </label>
              <textarea
                rows={3}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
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
              {editingOpp ? 'Save Changes' : 'Create Opportunity'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteOpportunity(deleteTarget.id);
            if (detailOppId === deleteTarget.id) setDetailOppId(null);
          }
        }}
        title="Delete Opportunity"
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" (${deleteTarget.companyName}) from the sales pipeline?`
            : ''
        }
      />
    </div>
  );
}
