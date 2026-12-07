import React, { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import { COUNTRIES, INDUSTRIES, SALES_REPS } from '../../data/seedData.ts';
import type {
  Account,
  AccountStatus,
  RelationshipHealth,
  Stakeholder,
} from '../../types/crm.ts';
import { formatCurrency, formatDateShort, sanitizeExternalUrl } from '../../utils/formatters.ts';
import { Modal } from '../ui/Modal.tsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';

const ACCOUNT_STATUSES: AccountStatus[] = ['Strategic', 'Active', 'Onboarding', 'At Risk'];
const HEALTH_OPTIONS: RelationshipHealth[] = ['Excellent', 'Good', 'Needs Attention'];
const DECISION_AUTHORITIES: Stakeholder['decisionAuthority'][] = [
  'Economic Buyer',
  'Executive Sponsor',
  'Technical Evaluator',
  'Champion',
  'Procurement Lead',
];

const EMPTY_ACCOUNT: Omit<Account, 'id' | 'createdAt'> = {
  companyName: '',
  industry: 'Cloud & SaaS',
  website: '',
  headquarters: '',
  country: 'India',
  employeeCount: 500,
  annualRevenue: 2500000000,
  technologyUsed: ['AWS', 'Salesforce'],
  accountOwner: SALES_REPS[0],
  status: 'Active',
  relationshipHealth: 'Good',
  notes: '',
};

const EMPTY_STAKEHOLDER: Omit<Stakeholder, 'id' | 'accountId'> = {
  name: '',
  designation: '',
  email: '',
  phone: '',
  influenceLevel: 'High',
  decisionAuthority: 'Economic Buyer',
};

function healthColor(h: RelationshipHealth): string {
  if (h === 'Excellent') return 'text-emerald-700 dark:text-emerald-400';
  if (h === 'Good') return 'text-[#2563EB] dark:text-blue-400';
  return 'text-rose-700 dark:text-rose-400';
}

export function AccountsView() {
  const {
    state,
    selectedRecordId,
    setSelectedRecordId,
    navigateToRecord,
    addAccount,
    updateAccount,
    deleteAccount,
    addStakeholder,
    updateStakeholder,
    deleteStakeholder,
    addToast,
  } = useCRM();

  const currency = state.settings.currency;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [healthFilter, setHealthFilter] = useState('All');
  const [activeAccountId, setActiveAccountId] = useState<string>(state.accounts[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<'overview' | 'stakeholders' | 'opportunities' | 'history'>('overview');

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accountForm, setAccountForm] = useState<Omit<Account, 'id' | 'createdAt'>>(EMPTY_ACCOUNT);
  const [techInput, setTechInput] = useState('AWS, Kubernetes');
  const [deleteAccTarget, setDeleteAccTarget] = useState<Account | null>(null);

  const [stkModalOpen, setStkModalOpen] = useState(false);
  const [editingStk, setEditingStk] = useState<Stakeholder | null>(null);
  const [stkForm, setStkForm] = useState<Omit<Stakeholder, 'id' | 'accountId'>>(EMPTY_STAKEHOLDER);
  const [deleteStkTarget, setDeleteStkTarget] = useState<Stakeholder | null>(null);

  useEffect(() => {
    if (selectedRecordId && state.accounts.some((a) => a.id === selectedRecordId)) {
      setActiveAccountId(selectedRecordId);
      setSelectedRecordId(null);
    }
  }, [selectedRecordId, state.accounts, setSelectedRecordId]);

  const accountDealTotals = useMemo(() => {
    const map = new Map<string, number>();
    state.opportunities.forEach((o) => {
      if (o.stage === 'Closed Lost') return;
      const key = o.accountId || o.companyName.toLowerCase();
      map.set(key, (map.get(key) || 0) + o.dealValue);
    });
    return map;
  }, [state.opportunities]);

  const getAccountDealValue = (acc: Account) =>
    accountDealTotals.get(acc.id) ?? accountDealTotals.get(acc.companyName.toLowerCase()) ?? 0;

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.accounts.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (healthFilter !== 'All' && a.relationshipHealth !== healthFilter) return false;
      if (
        q &&
        !a.companyName.toLowerCase().includes(q) &&
        !a.industry.toLowerCase().includes(q) &&
        !a.headquarters.toLowerCase().includes(q) &&
        !a.accountOwner.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.accounts, search, statusFilter, healthFilter]);

  const selectedAccount = useMemo(
    () =>
      state.accounts.find((a) => a.id === activeAccountId) ??
      filteredAccounts[0] ??
      null,
    [state.accounts, activeAccountId, filteredAccounts]
  );

  const accountStakeholders = useMemo(
    () =>
      selectedAccount
        ? state.stakeholders.filter((s) => s.accountId === selectedAccount.id)
        : [],
    [state.stakeholders, selectedAccount]
  );

  const accountOpportunities = useMemo(
    () =>
      selectedAccount
        ? state.opportunities.filter(
            (o) =>
              o.accountId === selectedAccount.id ||
              o.companyName.toLowerCase() === selectedAccount.companyName.toLowerCase()
          )
        : [],
    [state.opportunities, selectedAccount]
  );

  const accountActivities = useMemo(
    () =>
      selectedAccount
        ? state.activities
            .filter(
              (act) =>
                act.associatedId === selectedAccount.id ||
                act.associatedName.toLowerCase() === selectedAccount.companyName.toLowerCase()
            )
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [state.activities, selectedAccount]
  );

  const openCreateAccount = () => {
    setEditingAccount(null);
    setAccountForm(EMPTY_ACCOUNT);
    setTechInput('AWS, Snowflake, Okta');
    setAccountModalOpen(true);
  };

  const openEditAccount = (acc: Account) => {
    setEditingAccount(acc);
    const { id: _id, createdAt: _createdAt, ...rest } = acc;
    setAccountForm(rest);
    setTechInput(acc.technologyUsed.join(', '));
    setAccountModalOpen(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountForm.companyName.trim()) {
      addToast('error', 'Company name required');
      return;
    }
    const techList = techInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = { ...accountForm, technologyUsed: techList };
    if (editingAccount) {
      updateAccount(editingAccount.id, payload);
    } else {
      const created = addAccount(payload);
      setActiveAccountId(created.id);
    }
    setAccountModalOpen(false);
  };

  const openAddStakeholder = () => {
    setEditingStk(null);
    setStkForm(EMPTY_STAKEHOLDER);
    setStkModalOpen(true);
  };

  const openEditStakeholder = (stk: Stakeholder) => {
    setEditingStk(stk);
    const { id: _id, accountId: _accId, ...rest } = stk;
    setStkForm(rest);
    setStkModalOpen(true);
  };

  const handleSaveStakeholder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !stkForm.name.trim()) return;
    if (editingStk) {
      updateStakeholder(editingStk.id, stkForm);
    } else {
      addStakeholder({ ...stkForm, accountId: selectedAccount.id });
    }
    setStkModalOpen(false);
  };

  const safeWebsiteUrl = selectedAccount ? sanitizeExternalUrl(selectedAccount.website) : null;

  return (
    <div className="space-y-5">
      {/* Top Summary & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600 dark:text-slate-300 tabular-nums">
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">{state.accounts.length}</strong> Enterprise Accounts
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span>
            <strong className="font-semibold text-[#2563EB] dark:text-blue-400">
              {state.accounts.filter((a) => a.status === 'Strategic').length}
            </strong>{' '}
            Strategic
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">{state.stakeholders.length}</strong> Mapped Stakeholders
          </span>
        </div>
        <button
          type="button"
          onClick={openCreateAccount}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Enterprise Account
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/90 bg-white p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-[#111C30]">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, industry, HQ, or account owner..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          aria-label="Filter accounts by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Account Statuses</option>
          {ACCOUNT_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Filter accounts by health"
          value={healthFilter}
          onChange={(e) => setHealthFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Health Levels</option>
          {HEALTH_OPTIONS.map((h) => (
            <option key={h} value={h}>{h}</option>
          ))}
        </select>
      </div>

      {/* Split Master-Detail Enterprise Accounts Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Account List */}
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white lg:col-span-4 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Accounts ({filteredAccounts.length})
            </p>
          </div>
          <div className="max-h-[680px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {filteredAccounts.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No accounts match your filter.
              </p>
            ) : (
              filteredAccounts.map((acc) => {
                const isSelected = selectedAccount?.id === acc.id;
                const dealTotal = getAccountDealValue(acc);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setActiveAccountId(acc.id)}
                    className={`flex w-full flex-col gap-1 px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-sm font-semibold ${
                          isSelected
                            ? 'text-[#1D4ED8] dark:text-blue-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {acc.companyName}
                      </span>
                      <span className="shrink-0 font-mono text-xs font-medium text-slate-700 tabular-nums dark:text-slate-300">
                        {formatCurrency(dealTotal, currency, true)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {acc.industry} · {acc.country}
                    </p>
                    <p className="text-xs">
                      <span className="text-slate-500 dark:text-slate-400">{acc.status}</span>
                      <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
                      <span className={`font-medium ${healthColor(acc.relationshipHealth)}`}>
                        {acc.relationshipHealth}
                      </span>
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Account Detail Workspace */}
        <div className="rounded-xl border border-slate-200/90 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-[#111C30]">
          {!selectedAccount ? (
            <div className="flex h-96 items-center justify-center p-8 text-center">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">No account selected</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Select an account from the list or add a new enterprise account.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col">
              {/* Account Header */}
              <div className="flex flex-col gap-4 border-b border-slate-200 p-6 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {selectedAccount.companyName}
                    </h2>
                    {safeWebsiteUrl && (
                      <a
                        href={safeWebsiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open company website"
                        className="text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {selectedAccount.industry} · {selectedAccount.headquarters} · Owner:{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {selectedAccount.accountOwner}
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Status: {selectedAccount.status}
                    </span>
                    <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                    <span className={`font-semibold ${healthColor(selectedAccount.relationshipHealth)}`}>
                      Health: {selectedAccount.relationshipHealth}
                    </span>
                    <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                      Total Deal Value: {formatCurrency(getAccountDealValue(selectedAccount), currency, true)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditAccount(selectedAccount)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteAccTarget(selectedAccount)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              {/* Segmented Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 px-6 pt-3 dark:border-slate-800">
                {(
                  [
                    { id: 'overview', label: 'Company Profile' },
                    { id: 'stakeholders', label: `Stakeholders (${accountStakeholders.length})` },
                    { id: 'opportunities', label: `Opportunities (${accountOpportunities.length})` },
                    { id: 'history', label: `Interactions (${accountActivities.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'border-[#2563EB] text-[#2563EB] dark:text-blue-400'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="p-6">
                {activeTab === 'overview' && (
                  <div className="space-y-6">
                    <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Account ID</dt>
                        <dd className="mt-1 font-mono text-sm font-medium text-slate-900 dark:text-white">
                          {selectedAccount.id}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Employee Count</dt>
                        <dd className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums dark:text-white">
                          {selectedAccount.employeeCount.toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Annual Revenue</dt>
                        <dd className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums dark:text-white">
                          {formatCurrency(selectedAccount.annualRevenue, currency, true)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Headquarters</dt>
                        <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                          {selectedAccount.headquarters}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Country</dt>
                        <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                          {selectedAccount.country}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Customer Since</dt>
                        <dd className="mt-1 font-mono text-sm text-slate-800 tabular-nums dark:text-slate-200">
                          {formatDateShort(selectedAccount.createdAt)}
                        </dd>
                      </div>
                    </dl>

                    <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Technology Stack
                      </h3>
                      <p className="mt-2 text-sm text-slate-800 dark:text-slate-200">
                        {selectedAccount.technologyUsed.length > 0
                          ? selectedAccount.technologyUsed.join('  ·  ')
                          : 'No technologies documented yet.'}
                      </p>
                    </div>

                    <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Executive Account Strategy Notes
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                        {selectedAccount.notes || 'No strategic account notes recorded.'}
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'stakeholders' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Key decision-makers, champions, and technical evaluators
                      </p>
                      <button
                        type="button"
                        onClick={openAddStakeholder}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Add Stakeholder
                      </button>
                    </div>

                    {accountStakeholders.length === 0 ? (
                      <div className="py-12 text-center">
                        <Users className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
                        <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                          No stakeholders mapped yet
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Add economic buyers, champions, and technical leads for {selectedAccount.companyName}.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                            <tr>
                              <th className="py-2.5 pr-4">Stakeholder</th>
                              <th className="py-2.5 pr-4">Authority</th>
                              <th className="py-2.5 pr-4">Influence</th>
                              <th className="py-2.5 pr-4">Contact</th>
                              <th className="py-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {accountStakeholders.map((stk) => (
                              <tr key={stk.id}>
                                <td className="py-3 pr-4">
                                  <p className="font-medium text-slate-900 dark:text-white">{stk.name}</p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">{stk.designation}</p>
                                </td>
                                <td className="py-3 pr-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                                  {stk.decisionAuthority}
                                </td>
                                <td className="py-3 pr-4 text-xs font-semibold">
                                  <span
                                    className={
                                      stk.influenceLevel === 'High'
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : stk.influenceLevel === 'Medium'
                                          ? 'text-amber-700 dark:text-amber-400'
                                          : 'text-slate-500 dark:text-slate-400'
                                    }
                                  >
                                    {stk.influenceLevel}
                                  </span>
                                </td>
                                <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                                  <p>{stk.email}</p>
                                  <p className="font-mono text-slate-400">{stk.phone}</p>
                                </td>
                                <td className="py-3 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => openEditStakeholder(stk)}
                                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteStkTarget(stk)}
                                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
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
                )}

                {activeTab === 'opportunities' && (
                  <div className="space-y-3">
                    {accountOpportunities.length === 0 ? (
                      <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                        No opportunities linked to this account yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {accountOpportunities.map((opp) => (
                          <div
                            key={opp.id}
                            className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <button
                                type="button"
                                onClick={() => navigateToRecord('pipeline', opp.id)}
                                className="text-left text-sm font-semibold text-slate-900 hover:text-[#2563EB] dark:text-white dark:hover:text-blue-400"
                              >
                                {opp.title}
                              </button>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {opp.stage} · {opp.winProbability}% probability · Close:{' '}
                                {formatDateShort(opp.expectedCloseDate)} · {opp.owner}
                              </p>
                            </div>
                            <div className="text-left sm:text-right font-mono tabular-nums">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                {formatCurrency(opp.dealValue, currency, true)}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Weighted: {formatCurrency((opp.dealValue * opp.winProbability) / 100, currency, true)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'history' && (
                  <div className="space-y-3">
                    {accountActivities.length === 0 ? (
                      <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                        No meetings or follow-up activities logged for this account.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {accountActivities.map((act) => (
                          <div key={act.id} className="flex items-start justify-between gap-4 py-3">
                            <div>
                              <p className="text-sm font-medium text-slate-900 dark:text-white">
                                {act.title}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {act.type} · {act.assignedTo} · {act.status}
                              </p>
                              {act.notes && (
                                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                                  {act.notes}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                              {formatDateShort(act.date)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Account Modal */}
      <Modal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title={editingAccount ? `Edit Account · ${editingAccount.companyName}` : 'Add Enterprise Account'}
      >
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Company Name *
              </label>
              <input
                required
                value={accountForm.companyName}
                onChange={(e) => setAccountForm({ ...accountForm, companyName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Industry
              </label>
              <select
                value={accountForm.industry}
                onChange={(e) => setAccountForm({ ...accountForm, industry: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {INDUSTRIES.map((i) => (
                  <option key={i} value={i}>{i}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Website
              </label>
              <input
                placeholder="https://company.example.com"
                value={accountForm.website}
                onChange={(e) => setAccountForm({ ...accountForm, website: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Headquarters
              </label>
              <input
                value={accountForm.headquarters}
                onChange={(e) => setAccountForm({ ...accountForm, headquarters: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Country
              </label>
              <select
                value={accountForm.country}
                onChange={(e) => setAccountForm({ ...accountForm, country: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Employee Count
              </label>
              <input
                type="number"
                min={1}
                value={accountForm.employeeCount}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, employeeCount: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Annual Revenue (INR base)
              </label>
              <input
                type="number"
                min={0}
                step={10000000}
                value={accountForm.annualRevenue}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, annualRevenue: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Account Owner
              </label>
              <select
                value={accountForm.accountOwner}
                onChange={(e) => setAccountForm({ ...accountForm, accountOwner: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {SALES_REPS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Account Status
              </label>
              <select
                value={accountForm.status}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, status: e.target.value as AccountStatus })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {ACCOUNT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Relationship Health
              </label>
              <select
                value={accountForm.relationshipHealth}
                onChange={(e) =>
                  setAccountForm({
                    ...accountForm,
                    relationshipHealth: e.target.value as RelationshipHealth,
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {HEALTH_OPTIONS.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Technologies Used (comma separated)
            </label>
            <input
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              placeholder="AWS, Kubernetes, Snowflake, Salesforce"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Account Notes
            </label>
            <textarea
              rows={3}
              value={accountForm.notes}
              onChange={(e) => setAccountForm({ ...accountForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setAccountModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              {editingAccount ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Stakeholder Modal */}
      <Modal
        open={stkModalOpen}
        onClose={() => setStkModalOpen(false)}
        title={editingStk ? 'Edit Stakeholder' : 'Add Key Stakeholder'}
        subtitle={selectedAccount ? selectedAccount.companyName : undefined}
        size="md"
      >
        <form onSubmit={handleSaveStakeholder} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Full Name *
              </label>
              <input
                required
                value={stkForm.name}
                onChange={(e) => setStkForm({ ...stkForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Designation *
              </label>
              <input
                required
                value={stkForm.designation}
                onChange={(e) => setStkForm({ ...stkForm, designation: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Email
              </label>
              <input
                type="email"
                value={stkForm.email}
                onChange={(e) => setStkForm({ ...stkForm, email: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Phone
              </label>
              <input
                value={stkForm.phone}
                onChange={(e) => setStkForm({ ...stkForm, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Influence Level
              </label>
              <select
                value={stkForm.influenceLevel}
                onChange={(e) =>
                  setStkForm({
                    ...stkForm,
                    influenceLevel: e.target.value as Stakeholder['influenceLevel'],
                  })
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
                Decision Authority
              </label>
              <select
                value={stkForm.decisionAuthority}
                onChange={(e) =>
                  setStkForm({
                    ...stkForm,
                    decisionAuthority: e.target.value as Stakeholder['decisionAuthority'],
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {DECISION_AUTHORITIES.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStkModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              {editingStk ? 'Save Stakeholder' : 'Add Stakeholder'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteAccTarget)}
        onClose={() => setDeleteAccTarget(null)}
        onConfirm={() => {
          if (deleteAccTarget) deleteAccount(deleteAccTarget.id);
        }}
        title="Delete Enterprise Account"
        message={
          deleteAccTarget
            ? `Delete ${deleteAccTarget.companyName} and all its mapped stakeholders? Opportunities will remain archived in the pipeline.`
            : ''
        }
      />

      <ConfirmDialog
        open={Boolean(deleteStkTarget)}
        onClose={() => setDeleteStkTarget(null)}
        onConfirm={() => {
          if (deleteStkTarget) deleteStakeholder(deleteStkTarget.id);
        }}
        title="Remove Stakeholder"
        message={
          deleteStkTarget ? `Remove ${deleteStkTarget.name} from this account?` : ''
        }
      />
    </div>
  );
}
