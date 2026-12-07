import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  History,
  Loader2,
  Mail,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext.tsx';
import type { AIAssistantToolId } from '../../types/crm.ts';
import { formatCurrency, getTodayIso } from '../../utils/formatters.ts';

interface AIResponseEnvelope {
  mode: 'live' | 'demo';
  model: string;
  notice?: string;
  result: Record<string, unknown>;
}

const TOOLS: {
  id: AIAssistantToolId;
  label: string;
  icon: typeof Target;
  description: string;
}[] = [
  {
    id: 'lead_scoring',
    label: 'AI Lead Scoring',
    icon: Target,
    description: 'Score B2B prospect readiness out of 100 with rationale and next action.',
  },
  {
    id: 'email_generator',
    label: 'AI Email Generator',
    icon: Mail,
    description: 'Draft tailored B2B sales emails with editable subject and body.',
  },
  {
    id: 'sales_strategy',
    label: 'AI Sales Strategy',
    icon: Sparkles,
    description: 'Audit deal risks, buyer requirements, and probability-lifting plays.',
  },
  {
    id: 'meeting_summary',
    label: 'AI Meeting Summary',
    icon: FileText,
    description: 'Distill raw call notes into requirements, objections, tasks, and follow-up.',
  },
  {
    id: 'account_research',
    label: 'AI Account Research',
    icon: Building2,
    description: 'Generate an enterprise territory brief from manually supplied account info.',
  },
];

const EMAIL_TYPES = [
  'Cold Outreach Email',
  'Meeting Request',
  'Follow-up Email',
  'Proposal Follow-up',
  'Negotiation Email',
  'Post-Meeting Thank-You Email',
];

const SAMPLE_MEETING_NOTES = `Meeting with Rajeshwari Menon (CRO) and Karthik Subramanian (VP Eng) at Nexora Technologies on Dec 7, 2026.
- Currently managing 220 enterprise sales reps across APAC and EMEA on legacy CRM with manual Excel forecasting.
- Key priorities: Real-time weighted pipeline visibility, Okta SSO integration, Snowflake telemetry sync, and AI meeting summaries for field AEs.
- Objections raised: Legal wants explicit 99.9% SLA uptime credits and confirmation that customer CRM data is never used to train external AI models.
- Procurement wants phased billing starting Jan 15, 2027 with 150 seats in Phase 1 and 70 seats in April.
- Next steps agreed: Share SOC2 + AI data privacy addendum by Wednesday, schedule legal redline call Dec 10, send updated 2-phase order form.`;

export function AIAssistantView() {
  const {
    state,
    selectedRecordId,
    setSelectedRecordId,
    updateLead,
    addDealInteraction,
    addActivity,
    addAIHistory,
    clearAIHistory,
    addToast,
  } = useCRM();

  const currency = state.settings.currency;
  const [activeTool, setActiveTool] = useState<AIAssistantToolId>('lead_scoring');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [output, setOutput] = useState<AIResponseEnvelope | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Tool A: Lead Scoring state
  const [selectedLeadId, setSelectedLeadId] = useState(state.leads[1]?.id || state.leads[0]?.id || '');
  const [leadInput, setLeadInput] = useState({
    contactName: state.leads[1]?.contactName || '',
    companyName: state.leads[1]?.companyName || '',
    jobTitle: state.leads[1]?.jobTitle || '',
    industry: state.leads[1]?.industry || 'FinTech & Banking',
    companySize: state.leads[1]?.companySize || '500–1,000',
    country: state.leads[1]?.country || 'India',
    leadSource: state.leads[1]?.leadSource || 'Inbound Website',
    estimatedValue: state.leads[1]?.estimatedDealValue || 3600000,
    notes: state.leads[1]?.notes || '',
  });

  // Tool B: Email Generator state
  const [emailInput, setEmailInput] = useState({
    emailType: EMAIL_TYPES[0],
    prospectName: state.leads[1]?.contactName || 'Ritu Chatterjee',
    companyName: state.leads[1]?.companyName || 'AetherPay FinTech',
    jobTitle: state.leads[1]?.jobTitle || 'Chief Operating Officer',
    product: 'DealPilot AI Enterprise Revenue Intelligence Suite',
    objective: 'Schedule a 25-minute executive discovery call on pipeline forecasting and rep productivity',
  });
  const [editableSubject, setEditableSubject] = useState('');
  const [editableBody, setEditableBody] = useState('');

  // Tool C: Sales Strategy state
  const openOpps = state.opportunities.filter(
    (o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost'
  );
  const [selectedOppId, setSelectedOppId] = useState(openOpps[0]?.id || state.opportunities[0]?.id || '');

  // Tool D: Meeting Summary state
  const [meetingInput, setMeetingInput] = useState({
    meetingTitle: 'Nexora Technologies Executive Commercial Review',
    accountName: 'Nexora Technologies',
    attendees: 'Rajeshwari Menon (CRO), Karthik Subramanian (VP Eng), Vikram Malhotra',
    notes: '',
  });

  // Tool E: Account Research state
  const [selectedAccId, setSelectedAccId] = useState(state.accounts[0]?.id || '');
  const [researchInput, setResearchInput] = useState({
    companyName: state.accounts[0]?.companyName || 'Nexora Technologies',
    industry: state.accounts[0]?.industry || 'Cloud & SaaS',
    headquarters: state.accounts[0]?.headquarters || 'Bengaluru, India',
    employeeCount: String(state.accounts[0]?.employeeCount || 1850),
    annualRevenue: formatCurrency(state.accounts[0]?.annualRevenue || 6400000000, currency, true),
    techStack: (state.accounts[0]?.technologyUsed || []).join(', '),
    context: state.accounts[0]?.notes || '',
  });

  // Handle deep-link from Leads or Pipeline drawers
  useEffect(() => {
    if (!selectedRecordId) return;
    const matchedLead = state.leads.find((l) => l.id === selectedRecordId);
    if (matchedLead) {
      setActiveTool('lead_scoring');
      setSelectedLeadId(matchedLead.id);
      setLeadInput({
        contactName: matchedLead.contactName,
        companyName: matchedLead.companyName,
        jobTitle: matchedLead.jobTitle,
        industry: matchedLead.industry,
        companySize: matchedLead.companySize,
        country: matchedLead.country,
        leadSource: matchedLead.leadSource,
        estimatedValue: matchedLead.estimatedDealValue,
        notes: matchedLead.notes,
      });
      setEmailInput((prev) => ({
        ...prev,
        prospectName: matchedLead.contactName,
        companyName: matchedLead.companyName,
        jobTitle: matchedLead.jobTitle,
      }));
      setSelectedRecordId(null);
      return;
    }

    const matchedOpp = state.opportunities.find((o) => o.id === selectedRecordId);
    if (matchedOpp) {
      setActiveTool('sales_strategy');
      setSelectedOppId(matchedOpp.id);
      setSelectedRecordId(null);
    }
  }, [selectedRecordId, state.leads, state.opportunities, setSelectedRecordId]);

  const handleSelectLeadForScoring = (id: string) => {
    setSelectedLeadId(id);
    const l = state.leads.find((x) => x.id === id);
    if (!l) return;
    setLeadInput({
      contactName: l.contactName,
      companyName: l.companyName,
      jobTitle: l.jobTitle,
      industry: l.industry,
      companySize: l.companySize,
      country: l.country,
      leadSource: l.leadSource,
      estimatedValue: l.estimatedDealValue,
      notes: l.notes,
    });
  };

  const handleSelectAccountForResearch = (id: string) => {
    setSelectedAccId(id);
    const acc = state.accounts.find((a) => a.id === id);
    if (!acc) return;
    setResearchInput({
      companyName: acc.companyName,
      industry: acc.industry,
      headquarters: acc.headquarters,
      employeeCount: String(acc.employeeCount),
      annualRevenue: formatCurrency(acc.annualRevenue, currency, true),
      techStack: acc.technologyUsed.join(', '),
      context: acc.notes,
    });
  };

  const runAssistant = async (
    tool: AIAssistantToolId,
    payload: Record<string, unknown>,
    historyTitle: string,
    subjectLabel: string
  ) => {
    setLoading(true);
    setErrorMsg(null);
    setOutput(null);

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool, payload }),
      });

      const data = (await res.json()) as Partial<AIResponseEnvelope> & { error?: string };

      if (!res.ok || data.error || !data.result) {
        throw new Error(data.error || `Server error (${res.status})`);
      }

      const envelope: AIResponseEnvelope = {
        mode: data.mode === 'live' ? 'live' : 'demo',
        model: data.model || 'gemini-4-hydrogen',
        notice: data.notice,
        result: data.result,
      };
      setOutput(envelope);

      if (tool === 'email_generator') {
        setEditableSubject(String(envelope.result.subject || ''));
        setEditableBody(String(envelope.result.body || ''));
      }

      addAIHistory({
        tool,
        title: historyTitle,
        subjectLabel,
        mode: envelope.mode,
        result: envelope.result,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI assistant endpoint.';
      setErrorMsg(msg);
      addToast('error', 'AI Assistant request failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      addToast('success', 'Copied to clipboard');
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      addToast('error', 'Copy failed', 'Clipboard access unavailable in this browser context.');
    }
  };

  const currentOpp = state.opportunities.find((o) => o.id === selectedOppId);

  return (
    <div className="space-y-6">
      {/* Tool Selector Segmented Bar */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200/90 bg-white p-2 dark:border-slate-800 dark:bg-[#111C30]">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                setActiveTool(tool.id);
                setOutput(null);
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {tool.label}
            </button>
          );
        })}
      </div>

      {/* Main 12-Col Workspace: Input + Output + History */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Input Form (5 cols) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-6 xl:col-span-5 dark:border-slate-800 dark:bg-[#111C30]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {TOOLS.find((t) => t.id === activeTool)?.label}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {TOOLS.find((t) => t.id === activeTool)?.description}
          </p>

          <div className="mt-5 space-y-4">
            {/* A. LEAD SCORING INPUT */}
            {activeTool === 'lead_scoring' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Load Existing CRM Lead
                  </label>
                  <select
                    value={selectedLeadId}
                    onChange={(e) => handleSelectLeadForScoring(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">Custom Lead Entry</option>
                    {state.leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.contactName} — {l.companyName} (Current: {l.leadScore}/100)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Contact Name
                    </label>
                    <input
                      value={leadInput.contactName}
                      onChange={(e) => setLeadInput({ ...leadInput, contactName: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Company
                    </label>
                    <input
                      value={leadInput.companyName}
                      onChange={(e) => setLeadInput({ ...leadInput, companyName: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Job Title
                    </label>
                    <input
                      value={leadInput.jobTitle}
                      onChange={(e) => setLeadInput({ ...leadInput, jobTitle: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Industry
                    </label>
                    <input
                      value={leadInput.industry}
                      onChange={(e) => setLeadInput({ ...leadInput, industry: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Company Size
                    </label>
                    <input
                      value={leadInput.companySize}
                      onChange={(e) => setLeadInput({ ...leadInput, companySize: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Est. Budget (INR)
                    </label>
                    <input
                      type="number"
                      value={leadInput.estimatedValue}
                      onChange={(e) =>
                        setLeadInput({ ...leadInput, estimatedValue: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Engagement &amp; Qualification Context
                  </label>
                  <textarea
                    rows={3}
                    value={leadInput.notes}
                    onChange={(e) => setLeadInput({ ...leadInput, notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    runAssistant(
                      'lead_scoring',
                      { ...leadInput, currency },
                      `Lead Score — ${leadInput.companyName || leadInput.contactName}`,
                      leadInput.companyName || 'Lead'
                    )
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
                  {loading ? 'Analyzing Lead...' : 'Generate AI Lead Score'}
                </button>
              </>
            )}

            {/* B. EMAIL GENERATOR INPUT */}
            {activeTool === 'email_generator' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Email Template Type
                  </label>
                  <select
                    value={emailInput.emailType}
                    onChange={(e) => setEmailInput({ ...emailInput, emailType: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {EMAIL_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Prospect Name
                    </label>
                    <input
                      value={emailInput.prospectName}
                      onChange={(e) => setEmailInput({ ...emailInput, prospectName: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Company
                    </label>
                    <input
                      value={emailInput.companyName}
                      onChange={(e) => setEmailInput({ ...emailInput, companyName: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Job Title
                    </label>
                    <input
                      value={emailInput.jobTitle}
                      onChange={(e) => setEmailInput({ ...emailInput, jobTitle: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Product / Solution
                    </label>
                    <input
                      value={emailInput.product}
                      onChange={(e) => setEmailInput({ ...emailInput, product: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Email Objective
                  </label>
                  <textarea
                    rows={3}
                    value={emailInput.objective}
                    onChange={(e) => setEmailInput({ ...emailInput, objective: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    runAssistant(
                      'email_generator',
                      { ...emailInput, senderName: state.settings.profile.name },
                      `${emailInput.emailType} — ${emailInput.companyName}`,
                      emailInput.companyName || 'Prospect'
                    )
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                  {loading ? 'Drafting Email...' : 'Generate B2B Sales Email'}
                </button>
              </>
            )}

            {/* C. SALES STRATEGY INPUT */}
            {activeTool === 'sales_strategy' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Select Pipeline Opportunity
                  </label>
                  <select
                    value={selectedOppId}
                    onChange={(e) => setSelectedOppId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {state.opportunities.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.companyName} — {o.title} ({o.stage}, {o.winProbability}%)
                      </option>
                    ))}
                  </select>
                </div>

                {currentOpp && (
                  <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 text-xs dark:bg-slate-900/60">
                    <div>
                      <dt className="text-slate-500">Deal Value</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(currentOpp.dealValue, currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Win Probability</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-[#2563EB] dark:text-blue-400">
                        {currentOpp.winProbability}%
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Stage</dt>
                      <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                        {currentOpp.stage}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Sponsor</dt>
                      <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                        {currentOpp.contactPerson}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500">Deal Context</dt>
                      <dd className="mt-0.5 leading-relaxed text-slate-700 dark:text-slate-300">
                        {currentOpp.notes}
                      </dd>
                    </div>
                  </dl>
                )}

                <button
                  type="button"
                  disabled={loading || !currentOpp}
                  onClick={() => {
                    if (!currentOpp) return;
                    runAssistant(
                      'sales_strategy',
                      {
                        dealTitle: currentOpp.title,
                        companyName: currentOpp.companyName,
                        stage: currentOpp.stage,
                        dealValue: currentOpp.dealValue,
                        currency,
                        winProbability: currentOpp.winProbability,
                        contactPerson: currentOpp.contactPerson,
                        expectedCloseDate: currentOpp.expectedCloseDate,
                        notes: `${currentOpp.notes} Next steps: ${currentOpp.nextSteps}`,
                      },
                      `Deal Strategy — ${currentOpp.title}`,
                      currentOpp.companyName
                    );
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {loading ? 'Generating Deal Strategy...' : 'Analyze Opportunity & Strategy'}
                </button>
              </>
            )}

            {/* D. MEETING SUMMARY INPUT */}
            {activeTool === 'meeting_summary' && (
              <>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Meeting Details
                  </label>
                  <button
                    type="button"
                    onClick={() => setMeetingInput({ ...meetingInput, notes: SAMPLE_MEETING_NOTES })}
                    className="text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400"
                  >
                    Load sample call notes
                  </button>
                </div>

                <input
                  value={meetingInput.meetingTitle}
                  onChange={(e) => setMeetingInput({ ...meetingInput, meetingTitle: e.target.value })}
                  placeholder="Meeting title"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={meetingInput.accountName}
                    onChange={(e) => setMeetingInput({ ...meetingInput, accountName: e.target.value })}
                    placeholder="Account / Company"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    value={meetingInput.attendees}
                    onChange={(e) => setMeetingInput({ ...meetingInput, attendees: e.target.value })}
                    placeholder="Attendees"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <textarea
                  rows={6}
                  value={meetingInput.notes}
                  onChange={(e) => setMeetingInput({ ...meetingInput, notes: e.target.value })}
                  placeholder="Paste raw client meeting notes, transcript excerpts, or bullet points..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />

                <button
                  type="button"
                  disabled={loading || !meetingInput.notes.trim()}
                  onClick={() =>
                    runAssistant(
                      'meeting_summary',
                      meetingInput,
                      `Meeting Summary — ${meetingInput.accountName || meetingInput.meetingTitle}`,
                      meetingInput.accountName || 'Meeting'
                    )
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                  {loading ? 'Summarizing Notes...' : 'Summarize & Extract Actions'}
                </button>
              </>
            )}

            {/* E. ACCOUNT RESEARCH INPUT */}
            {activeTool === 'account_research' && (
              <>
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-900/70 dark:text-slate-400">
                  Uses only manually entered or CRM-stored company data. No external websites or LinkedIn profiles are scraped.
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Pre-fill from CRM Account
                  </label>
                  <select
                    value={selectedAccId}
                    onChange={(e) => handleSelectAccountForResearch(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">Manual Company Entry</option>
                    {state.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.companyName} ({a.industry})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Company Name
                    </label>
                    <input
                      value={researchInput.companyName}
                      onChange={(e) => setResearchInput({ ...researchInput, companyName: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Industry
                    </label>
                    <input
                      value={researchInput.industry}
                      onChange={(e) => setResearchInput({ ...researchInput, industry: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Headquarters
                    </label>
                    <input
                      value={researchInput.headquarters}
                      onChange={(e) => setResearchInput({ ...researchInput, headquarters: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Employees / Revenue
                    </label>
                    <input
                      value={`${researchInput.employeeCount} · ${researchInput.annualRevenue}`}
                      onChange={(e) => setResearchInput({ ...researchInput, employeeCount: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Known Technology Stack
                    </label>
                    <input
                      value={researchInput.techStack}
                      onChange={(e) => setResearchInput({ ...researchInput, techStack: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Additional Account Context
                  </label>
                  <textarea
                    rows={3}
                    value={researchInput.context}
                    onChange={(e) => setResearchInput({ ...researchInput, context: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="button"
                  disabled={loading || !researchInput.companyName.trim()}
                  onClick={() =>
                    runAssistant(
                      'account_research',
                      researchInput,
                      `Account Brief — ${researchInput.companyName}`,
                      researchInput.companyName
                    )
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}
                  {loading ? 'Building Research Brief...' : 'Generate Account Research Template'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: Structured AI Output Panel (7 cols) */}
        <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-6 xl:col-span-7 dark:border-slate-800 dark:bg-[#111C30]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Intelligence Output
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {output
                  ? output.mode === 'live'
                    ? `Live Google Gemini response (${output.model})`
                    : 'Offline Demo Template — GEMINI_API_KEY not configured on server'
                  : 'Run an analysis to generate actionable sales intelligence'}
              </p>
            </div>
          </div>

          {/* Demo Fallback Transparency Notice */}
          {output?.mode === 'demo' && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Offline Demo Output:</strong> {output.notice}
              </span>
            </div>
          )}

          {/* Error State */}
          {errorMsg && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Unable to generate AI response</p>
                <p className="mt-0.5 text-xs">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#2563EB]" />
              <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                Synthesizing enterprise sales intelligence...
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Evaluating CRM context via server-side Gemini API
              </p>
            </div>
          )}

          {/* Empty State */}
          {!loading && !output && !errorMsg && (
            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
              <Sparkles className="h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                Ready for analysis
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                Configure inputs on the left and run the assistant to generate structured scores,
                B2B emails, deal strategies, meeting readouts, or account briefs.
              </p>
            </div>
          )}

          {/* POPULATED OUTPUT VIEWS */}
          {!loading && output && (
            <div className="mt-5 space-y-5">
              {/* A. Lead Scoring Result */}
              {activeTool === 'lead_scoring' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">AI Qualification Score</p>
                      <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
                        {String(output.result.score ?? 0)}
                        <span className="text-base font-normal text-slate-400"> / 100</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Priority Tier</p>
                      <p
                        className={`mt-1 text-lg font-semibold ${
                          output.result.priority === 'High'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : output.result.priority === 'Medium'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {String(output.result.priority || 'Medium')} Priority
                      </p>
                    </div>
                    {selectedLeadId && (
                      <button
                        type="button"
                        onClick={() => {
                          const scoreNum = Math.min(100, Math.max(0, Number(output.result.score) || 70));
                          updateLead(selectedLeadId, { leadScore: scoreNum });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Apply Score to Lead
                      </button>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Scoring Rationale
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {String(output.result.reason || '')}
                    </p>
                  </div>

                  {Array.isArray(output.result.factors) && (
                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Key Signals Evaluated
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                        {(output.result.factors as string[]).map((f, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/70">
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Recommended Next Action
                    </h4>
                    <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                      {String(output.result.recommendedNextAction || '')}
                    </p>
                  </div>
                </>
              )}

              {/* B. Email Generator Result */}
              {activeTool === 'email_generator' && (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                      Subject Line (Editable)
                    </label>
                    <input
                      value={editableSubject}
                      onChange={(e) => setEditableSubject(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                      Email Body (Editable)
                    </label>
                    <textarea
                      rows={10}
                      value={editableBody}
                      onChange={(e) => setEditableBody(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-relaxed text-slate-800 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        copyText('email', `Subject: ${editableSubject}\n\n${editableBody}`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                    >
                      {copiedKey === 'email' ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Email to Clipboard
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        addActivity({
                          title: `${emailInput.emailType}: ${editableSubject}`,
                          associatedType: 'Lead',
                          associatedName: emailInput.companyName || emailInput.prospectName,
                          type: 'Email',
                          date: getTodayIso(),
                          time: '10:00',
                          timeZone: state.settings.profile.timeZone,
                          assignedTo: state.settings.profile.name,
                          priority: 'Medium',
                          status: 'Completed',
                          notes: editableBody.slice(0, 280),
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Log Email Activity
                    </button>
                  </div>
                </div>
              )}

              {/* C. Sales Strategy Result */}
              {activeTool === 'sales_strategy' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                      <h4 className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Deal Strengths
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                        {((output.result.dealStrengths as string[]) || []).map((item, i) => (
                          <li key={i}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                      <h4 className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                        Potential Risks
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                        {((output.result.potentialRisks as string[]) || []).map((item, i) => (
                          <li key={i}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Customer Requirements
                    </h4>
                    <ul className="mt-1.5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {((output.result.customerRequirements as string[]) || []).map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Recommended Sales Strategy
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {String(output.result.recommendedStrategy || '')}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                      Probability Improvement Levers
                    </h4>
                    <ul className="mt-1.5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {((output.result.probabilityImprovements as string[]) || []).map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Suggested Next Action
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-white">
                        {String(output.result.suggestedNextAction || '')}
                      </p>
                    </div>
                    {currentOpp && (
                      <button
                        type="button"
                        onClick={() =>
                          addDealInteraction(
                            currentOpp.id,
                            `AI Strategy: ${String(output.result.suggestedNextAction || '')}`
                          )
                        }
                        className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                      >
                        Save to Deal Timeline
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* D. Meeting Summary Result */}
              {activeTool === 'meeting_summary' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Executive Summary
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {String(output.result.summary || '')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                      <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Client Requirements
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                        {((output.result.clientRequirements as string[]) || []).map((r, i) => (
                          <li key={i}>• {r}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                      <h4 className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                        Objections Raised
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                        {((output.result.objectionsRaised as string[]) || []).map((o, i) => (
                          <li key={i}>• {o}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Action Items
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          const items = (output.result.actionItems as string[]) || [];
                          items.slice(0, 3).forEach((item) => {
                            addActivity({
                              title: item.slice(0, 90),
                              associatedType: 'Account',
                              associatedName: meetingInput.accountName || 'Enterprise Account',
                              type: 'Task',
                              date: getTodayIso(),
                              time: '15:00',
                              timeZone: state.settings.profile.timeZone,
                              assignedTo: state.settings.profile.name,
                              priority: 'High',
                              status: 'Scheduled',
                              notes: `Extracted from ${meetingInput.meetingTitle}`,
                            });
                          });
                        }}
                        className="text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400"
                      >
                        + Schedule Action Items as Tasks
                      </button>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-800 dark:text-slate-200">
                      {((output.result.actionItems as string[]) || []).map((a, i) => (
                        <li key={i}>• {a}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Follow-up Email Draft
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            'meeting-email',
                            `Subject: ${String(output.result.followUpEmailSubject || '')}\n\n${String(output.result.followUpEmailBody || '')}`
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400"
                      >
                        {copiedKey === 'meeting-email' ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copy Draft
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">
                      Subject: {String(output.result.followUpEmailSubject || '')}
                    </p>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {String(output.result.followUpEmailBody || '')}
                    </pre>
                  </div>
                </div>
              )}

              {/* E. Account Research Result */}
              {activeTool === 'account_research' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Business Overview
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {String(output.result.businessOverview || '')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                      <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Potential Technology Needs
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                        {((output.result.potentialTechNeeds as string[]) || []).map((t, i) => (
                          <li key={i}>• {t}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                      <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Relevant Decision-Makers
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                        {((output.result.relevantDecisionMakers as string[]) || []).map((d, i) => (
                          <li key={i}>• {d}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Potential Sales Opportunities
                    </h4>
                    <ul className="mt-1.5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {((output.result.salesOpportunities as string[]) || []).map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900/60">
                    <h4 className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                      Suggested Outreach Strategy
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {String(output.result.outreachStrategy || '')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Persistent AI Interaction History */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111C30]">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-400" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Recent AI Interaction History ({state.aiHistory.length})
            </h3>
          </div>
          {state.aiHistory.length > 0 && (
            <button
              type="button"
              onClick={clearAIHistory}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear History
            </button>
          )}
        </div>
        {state.aiHistory.length === 0 ? (
          <p className="text-xs text-slate-400">No AI analyses recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.aiHistory.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool(entry.tool);
                    setOutput({
                      mode: entry.mode,
                      model: entry.mode === 'live' ? 'gemini-4-hydrogen' : 'offline-demo-template',
                      notice:
                        entry.mode === 'demo'
                          ? 'Saved from offline demo template session.'
                          : undefined,
                      result: entry.result,
                    });
                    if (entry.tool === 'email_generator') {
                      setEditableSubject(String(entry.result.subject || ''));
                      setEditableBody(String(entry.result.body || ''));
                    }
                  }}
                  className="text-left text-sm font-medium text-slate-800 hover:text-[#2563EB] dark:text-slate-200 dark:hover:text-blue-400"
                >
                  {entry.title}
                </button>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {entry.mode === 'live' ? 'Live Gemini' : 'Demo Mode'} ·{' '}
                  {new Date(entry.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
