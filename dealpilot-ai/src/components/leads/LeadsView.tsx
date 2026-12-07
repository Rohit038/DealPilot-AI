import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpDown,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import { COUNTRIES, INDUSTRIES, SALES_REPS } from '../../data/seedData.ts';
import type { Lead, LeadSource, LeadStatus, PipelineStage } from '../../types/crm.ts';
import { formatCurrency, formatDateShort, getTodayIso } from '../../utils/formatters.ts';
import { downloadCsv, parseCsvText } from '../../utils/csv.ts';
import { Modal } from '../ui/Modal.tsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';

const LEAD_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Unqualified', 'Converted'];
const LEAD_SOURCES: LeadSource[] = [
  'Inbound Website',
  'LinkedIn Outbound',
  'Enterprise Referral',
  'Tech Summit',
  'Partner Channel',
  'Webinar',
];
const COMPANY_SIZES = ['50–100', '100–250', '250–500', '500–1,000', '1,000–5,000', '5,000+'];

const EMPTY_FORM: Omit<Lead, 'id' | 'createdAt'> = {
  contactName: '',
  companyName: '',
  jobTitle: '',
  email: '',
  phone: '',
  industry: 'Cloud & SaaS',
  companySize: '500–1,000',
  country: 'India',
  leadSource: 'Inbound Website',
  estimatedDealValue: 2500000,
  leadScore: 70,
  status: 'New',
  assignedRep: SALES_REPS[0],
  nextFollowUpDate: getTodayIso(),
  notes: '',
};

type SortKey = 'contactName' | 'companyName' | 'estimatedDealValue' | 'leadScore' | 'nextFollowUpDate';

function statusColorClass(status: LeadStatus): string {
  switch (status) {
    case 'Qualified':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Converted':
      return 'text-[#2563EB] dark:text-blue-400';
    case 'Contacted':
      return 'text-amber-700 dark:text-amber-400';
    case 'Unqualified':
      return 'text-rose-700 dark:text-rose-400';
    default:
      return 'text-slate-700 dark:text-slate-300';
  }
}

export function LeadsView() {
  const {
    state,
    selectedRecordId,
    setSelectedRecordId,
    navigateToRecord,
    addLead,
    updateLead,
    deleteLead,
    importLeads,
    convertLead,
    addToast,
  } = useCRM();

  const currency = state.settings.currency;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [countryFilter, setCountryFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortKey, setSortKey] = useState<SortKey>('leadScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [detailLeadId, setDetailLeadId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [formData, setFormData] = useState<Omit<Lead, 'id' | 'createdAt'>>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);

  const [convertTarget, setConvertTarget] = useState<Lead | null>(null);
  const [convertOpts, setConvertOpts] = useState<{
    createAccount: boolean;
    createOpportunity: boolean;
    stage: PipelineStage;
  }>({ createAccount: true, createOpportunity: true, stage: 'Qualified' });

  useEffect(() => {
    if (selectedRecordId && state.leads.some((l) => l.id === selectedRecordId)) {
      setDetailLeadId(selectedRecordId);
      setSelectedRecordId(null);
    }
  }, [selectedRecordId, state.leads, setSelectedRecordId]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.leads
      .filter((l) => {
        if (industryFilter !== 'All' && l.industry !== industryFilter) return false;
        if (countryFilter !== 'All' && l.country !== countryFilter) return false;
        if (sourceFilter !== 'All' && l.leadSource !== sourceFilter) return false;
        if (statusFilter !== 'All' && l.status !== statusFilter) return false;
        if (
          q &&
          !l.contactName.toLowerCase().includes(q) &&
          !l.companyName.toLowerCase().includes(q) &&
          !l.email.toLowerCase().includes(q) &&
          !l.id.toLowerCase().includes(q) &&
          !l.assignedRep.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortKey === 'estimatedDealValue' || sortKey === 'leadScore') {
          return (a[sortKey] - b[sortKey]) * dir;
        }
        return String(a[sortKey]).localeCompare(String(b[sortKey])) * dir;
      });
  }, [state.leads, search, industryFilter, countryFilter, sourceFilter, statusFilter, sortKey, sortDir]);

  const detailLead = useMemo(
    () => state.leads.find((l) => l.id === detailLeadId) ?? null,
    [state.leads, detailLeadId]
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'leadScore' || key === 'estimatedDealValue' ? 'desc' : 'asc');
    }
  };

  const openCreateModal = () => {
    setEditingLead(null);
    setFormData(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditModal = (lead: Lead) => {
    setEditingLead(lead);
    const { id: _id, createdAt: _createdAt, ...rest } = lead;
    setFormData(rest);
    setFormOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.contactName.trim() || !formData.companyName.trim()) {
      addToast('error', 'Missing required fields', 'Contact name and company name are required.');
      return;
    }
    if (editingLead) {
      updateLead(editingLead.id, formData);
    } else {
      addLead(formData);
    }
    setFormOpen(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'Lead ID',
      'Contact Name',
      'Company Name',
      'Job Title',
      'Email',
      'Phone',
      'Industry',
      'Company Size',
      'Country',
      'Lead Source',
      'Estimated Deal Value (INR)',
      'Lead Score',
      'Status',
      'Assigned Executive',
      'Next Follow-up',
      'Notes',
    ];
    const rows = filteredLeads.map((l) => [
      l.id,
      l.contactName,
      l.companyName,
      l.jobTitle,
      l.email,
      l.phone,
      l.industry,
      l.companySize,
      l.country,
      l.leadSource,
      l.estimatedDealValue,
      l.leadScore,
      l.status,
      l.assignedRep,
      l.nextFollowUpDate,
      l.notes,
    ]);
    downloadCsv(`dealpilot-leads-${getTodayIso()}.csv`, headers, rows);
    addToast('success', 'CSV exported', `${filteredLeads.length} leads downloaded.`);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      if (parsed.length === 0) {
        addToast('error', 'Invalid CSV file', 'No valid lead rows found. Include header columns like Contact Name and Company Name.');
        return;
      }
      const mapped: Omit<Lead, 'id' | 'createdAt'>[] = parsed
        .map((row) => {
          const contactName = row.contactname || row.name || row.contact || '';
          const companyName = row.companyname || row.company || '';
          if (!contactName || !companyName) return null;
          const rawStatus = row.status || row.leadstatus || 'New';
          const status = LEAD_STATUSES.includes(rawStatus as LeadStatus)
            ? (rawStatus as LeadStatus)
            : 'New';
          const rawSource = row.leadsource || row.source || 'Inbound Website';
          const leadSource = LEAD_SOURCES.includes(rawSource as LeadSource)
            ? (rawSource as LeadSource)
            : 'Inbound Website';
          return {
            contactName,
            companyName,
            jobTitle: row.jobtitle || row.title || 'Decision Maker',
            email: row.email || `${contactName.toLowerCase().replace(/\s+/g, '.')}@example.com`,
            phone: row.phone || row.phonenumber || '+91 98000 00000',
            industry: row.industry || 'Cloud & SaaS',
            companySize: row.companysize || '250–500',
            country: row.country || 'India',
            leadSource,
            estimatedDealValue: Math.max(100000, Number(row.estimateddealvalue || row.dealvalue || 1500000) || 1500000),
            leadScore: Math.min(100, Math.max(1, Number(row.leadscore || row.score || 70) || 70)),
            status,
            assignedRep: row.assignedsalesexecutive || row.assignedrep || SALES_REPS[0],
            nextFollowUpDate: row.nextfollowupdate || getTodayIso(),
            notes: row.notes || 'Imported via CSV.',
          };
        })
        .filter((x): x is Omit<Lead, 'id' | 'createdAt'> => x !== null);

      if (mapped.length === 0) {
        addToast('error', 'No valid leads parsed', 'Ensure columns "Contact Name" and "Company Name" are present.');
      } else {
        importLeads(mapped);
      }
    } catch {
      addToast('error', 'CSV import failed', 'Could not read the selected file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Action Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600 dark:text-slate-300 tabular-nums">
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">{state.leads.length}</strong> Total Leads
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span>
            <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
              {state.leads.filter((l) => l.status === 'Qualified').length}
            </strong>{' '}
            Qualified
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span>
            <strong className="font-semibold text-[#2563EB] dark:text-blue-400">
              {state.leads.filter((l) => l.status === 'Converted').length}
            </strong>{' '}
            Converted
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span className="font-mono">
            Est. Pipeline:{' '}
            <strong className="text-slate-900 dark:text-white">
              {formatCurrency(
                filteredLeads.reduce((s, l) => s + l.estimatedDealValue, 0),
                currency,
                true
              )}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111C30] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111C30] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/90 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-[#111C30]">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contact, company, ID, or owner..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by industry"
          value={industryFilter}
          onChange={(e) => setIndustryFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Industries</option>
          {INDUSTRIES.map((i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by country"
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Countries</option>
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by source"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Sources</option>
          {LEAD_SOURCES.map((src) => (
            <option key={src} value={src}>
              {src}
            </option>
          ))}
        </select>
      </div>

      {/* Leads Data Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#111C30]">
        {filteredLeads.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-white">No leads match your current filters.</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try clearing your search criteria or add a new enterprise lead.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setIndustryFilter('All');
                setCountryFilter('All');
                setSourceFilter('All');
                setStatusFilter('All');
              }}
              className="mt-4 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('contactName')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      Contact <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('companyName')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      Company &amp; Region <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3 text-right">
                    <button type="button" onClick={() => toggleSort('estimatedDealValue')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      Est. Value <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button type="button" onClick={() => toggleSort('leadScore')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      Score <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('nextFollowUpDate')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      Follow-up <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailLeadId(lead.id)}
                        className="text-left hover:text-[#2563EB] dark:hover:text-blue-400"
                      >
                        <p className="font-medium text-slate-900 dark:text-white">{lead.contactName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{lead.jobTitle}</p>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800 dark:text-slate-100">{lead.companyName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {lead.industry} · {lead.country}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {lead.leadSource}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-medium text-slate-900 tabular-nums dark:text-white">
                      {formatCurrency(lead.estimatedDealValue, currency, true)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm tabular-nums">
                      <span
                        className={`font-semibold ${
                          lead.leadScore >= 80
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : lead.leadScore >= 60
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {lead.leadScore}
                      </span>
                      <span className="text-xs text-slate-400">/100</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold ${statusColorClass(lead.status)}`}>
                        {lead.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {lead.assignedRep}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                      {formatDateShort(lead.nextFollowUpDate)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailLeadId(lead.id)}
                          title="View lead profile"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {lead.status !== 'Converted' && (
                          <button
                            type="button"
                            onClick={() => setConvertTarget(lead)}
                            title="Convert lead to Account / Deal"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#2563EB] dark:text-slate-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-400"
                          >
                            <ArrowRightLeft className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(lead)}
                          title="Edit lead"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(lead)}
                          title="Delete lead"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Lead Profile Side Panel */}
      {detailLead && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailLeadId(null);
          }}
        >
          <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111C30]">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <p className="font-mono text-xs text-slate-400">{detailLead.id}</p>
                <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {detailLead.contactName}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {detailLead.jobTitle} · {detailLead.companyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailLeadId(null)}
                aria-label="Close lead profile"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Action bar */}
              <div className="flex flex-wrap gap-2">
                {detailLead.status !== 'Converted' && (
                  <button
                    type="button"
                    onClick={() => setConvertTarget(detailLead)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Convert Lead
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDetailLeadId(null);
                    navigateToRecord('ai-assistant', detailLead.id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                  AI Score &amp; Email
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(detailLead)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
              </div>

              {/* Key Attributes Grid */}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Status</dt>
                  <dd className={`mt-0.5 font-semibold ${statusColorClass(detailLead.status)}`}>
                    {detailLead.status}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Lead Score</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                    {detailLead.leadScore} / 100
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Estimated Deal Value</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                    {formatCurrency(detailLead.estimatedDealValue, currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Next Follow-up</dt>
                  <dd className="mt-0.5 font-mono text-slate-800 tabular-nums dark:text-slate-200">
                    {formatDateShort(detailLead.nextFollowUpDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Email</dt>
                  <dd className="mt-0.5 truncate text-slate-800 dark:text-slate-200">{detailLead.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Phone</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-800 dark:text-slate-200">{detailLead.phone}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Industry &amp; Size</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {detailLead.industry} · {detailLead.companySize}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Country &amp; Source</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {detailLead.country} · {detailLead.leadSource}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Assigned Sales Executive</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">{detailLead.assignedRep}</dd>
                </div>
              </dl>

              {/* Notes */}
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Qualification Notes
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {detailLead.notes || 'No notes recorded yet.'}
                </p>
              </div>

              {/* Linked Activities */}
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Associated Activities
                </h3>
                <div className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
                  {state.activities
                    .filter(
                      (a) =>
                        a.associatedId === detailLead.id ||
                        a.associatedName.toLowerCase() === detailLead.companyName.toLowerCase()
                    )
                    .slice(0, 5)
                    .map((act) => (
                      <div key={act.id} className="py-2.5">
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{act.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {act.type} · {formatDateShort(act.date)} · {act.status}
                        </p>
                      </div>
                    ))}
                  {state.activities.filter(
                    (a) =>
                      a.associatedId === detailLead.id ||
                      a.associatedName.toLowerCase() === detailLead.companyName.toLowerCase()
                  ).length === 0 && (
                    <p className="py-3 text-xs text-slate-400">No activities linked yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Lead Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingLead ? `Edit Lead · ${editingLead.id}` : 'Add Enterprise Lead'}
        subtitle="Capture B2B prospect details and assign ownership."
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Contact Name *
              </label>
              <input
                required
                value={formData.contactName}
                onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Company Name *
              </label>
              <input
                required
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Job Title
              </label>
              <input
                value={formData.jobTitle}
                onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Phone Number
              </label>
              <input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Industry
              </label>
              <select
                value={formData.industry}
                onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Company Size
              </label>
              <select
                value={formData.companySize}
                onChange={(e) => setFormData({ ...formData, companySize: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {COMPANY_SIZES.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Country
              </label>
              <select
                value={formData.country}
                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Lead Source
              </label>
              <select
                value={formData.leadSource}
                onChange={(e) => setFormData({ ...formData, leadSource: e.target.value as LeadSource })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Lead Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as LeadStatus })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {LEAD_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Estimated Deal Value (INR base)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={formData.estimatedDealValue}
                onChange={(e) =>
                  setFormData({ ...formData, estimatedDealValue: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Lead Score (0–100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={formData.leadScore}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    leadScore: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Assigned Sales Executive
              </label>
              <select
                value={formData.assignedRep}
                onChange={(e) => setFormData({ ...formData, assignedRep: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {SALES_REPS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Next Follow-up Date
              </label>
              <input
                type="date"
                value={formData.nextFollowUpDate}
                onChange={(e) => setFormData({ ...formData, nextFollowUpDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Notes
            </label>
            <textarea
              rows={3}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              {editingLead ? 'Save Changes' : 'Create Lead'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Convert Lead Modal */}
      <Modal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Qualified Lead"
        subtitle={
          convertTarget
            ? `${convertTarget.contactName} · ${convertTarget.companyName}`
            : undefined
        }
        size="md"
      >
        {convertTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Convert this lead into an Enterprise Account and/or active Sales Pipeline opportunity.
              The lead status will automatically update to <strong>Converted</strong>.
            </p>
            <label className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={convertOpts.createAccount}
                onChange={(e) =>
                  setConvertOpts({ ...convertOpts, createAccount: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
              />
              Create Enterprise Account &amp; Primary Stakeholder
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={convertOpts.createOpportunity}
                onChange={(e) =>
                  setConvertOpts({ ...convertOpts, createOpportunity: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
              />
              Create Sales Pipeline Opportunity ({formatCurrency(convertTarget.estimatedDealValue, currency, true)})
            </label>
            {convertOpts.createOpportunity && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Initial Pipeline Stage
                </label>
                <select
                  value={convertOpts.stage}
                  onChange={(e) =>
                    setConvertOpts({ ...convertOpts, stage: e.target.value as PipelineStage })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="New Lead">New Lead</option>
                  <option value="Qualified">Qualified</option>
                  <option value="Discovery Meeting">Discovery Meeting</option>
                  <option value="Proposal Sent">Proposal Sent</option>
                </select>
              </div>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!convertOpts.createAccount && !convertOpts.createOpportunity}
                onClick={() => {
                  convertLead(convertTarget.id, convertOpts);
                  setConvertTarget(null);
                  setDetailLeadId(null);
                }}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                Confirm Conversion
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteLead(deleteTarget.id);
            if (detailLeadId === deleteTarget.id) setDetailLeadId(null);
          }
        }}
        title="Delete Lead"
        message={
          deleteTarget
            ? `Permanently delete ${deleteTarget.contactName} (${deleteTarget.companyName}) from your lead directory? This action cannot be undone.`
            : ''
        }
      />
    </div>
  );
}
