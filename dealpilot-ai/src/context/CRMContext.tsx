import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  Account,
  Activity,
  AIHistoryItem,
  AppSettings,
  CRMState,
  Lead,
  NavSection,
  Opportunity,
  PipelineStage,
  Stakeholder,
  ToastMessage,
} from '../types/crm.ts';
import {
  isSupabaseConfigured,
  loadLocalState,
  resetLocalState,
  saveLocalState,
  syncLoadFromSupabase,
  syncSaveToSupabase,
} from '../lib/storage.ts';
import { generateId, getTodayIso } from '../utils/formatters.ts';

interface CRMContextValue {
  state: CRMState;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  selectedRecordId: string | null;
  setSelectedRecordId: (id: string | null) => void;
  navigateToRecord: (nav: NavSection, recordId?: string) => void;
  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  supabaseEnabled: boolean;

  // Leads
  addLead: (lead: Omit<Lead, 'id' | 'createdAt'>) => Lead;
  updateLead: (id: string, updates: Partial<Lead>) => void;
  deleteLead: (id: string) => void;
  importLeads: (leads: Omit<Lead, 'id' | 'createdAt'>[]) => number;
  convertLead: (
    leadId: string,
    options: { createAccount: boolean; createOpportunity: boolean; stage?: PipelineStage }
  ) => void;

  // Accounts & Stakeholders
  addAccount: (account: Omit<Account, 'id' | 'createdAt'>) => Account;
  updateAccount: (id: string, updates: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  addStakeholder: (stakeholder: Omit<Stakeholder, 'id'>) => Stakeholder;
  updateStakeholder: (id: string, updates: Partial<Stakeholder>) => void;
  deleteStakeholder: (id: string) => void;

  // Opportunities
  addOpportunity: (opp: Omit<Opportunity, 'id' | 'createdAt' | 'interactions'>) => Opportunity;
  updateOpportunity: (id: string, updates: Partial<Opportunity>) => void;
  moveOpportunityStage: (id: string, newStage: PipelineStage) => void;
  addDealInteraction: (oppId: string, note: string) => void;
  deleteOpportunity: (id: string) => void;

  // Activities
  addActivity: (activity: Omit<Activity, 'id'>) => Activity;
  updateActivity: (id: string, updates: Partial<Activity>) => void;
  toggleActivityComplete: (id: string) => void;
  deleteActivity: (id: string) => void;

  // AI History
  addAIHistory: (entry: Omit<AIHistoryItem, 'id' | 'createdAt'>) => void;
  clearAIHistory: () => void;

  // Settings & Data Management
  updateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  resetDemoData: () => void;
  importFullBackup: (backup: CRMState) => void;
}

const CRMContext = createContext<CRMContextValue | null>(null);

const STAGE_PROBABILITY_DEFAULTS: Record<PipelineStage, number> = {
  'New Lead': 15,
  Qualified: 30,
  'Discovery Meeting': 50,
  'Proposal Sent': 70,
  Negotiation: 85,
  'Closed Won': 100,
  'Closed Lost': 0,
};

export function CRMProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CRMState>(() => loadLocalState());
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const supabaseEnabled = isSupabaseConfigured();

  // Apply light/dark theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  // Optional Supabase hydration on mount
  useEffect(() => {
    if (!supabaseEnabled) return;
    let cancelled = false;
    syncLoadFromSupabase().then((remote) => {
      if (!cancelled && remote) {
        setState(remote);
        saveLocalState(remote);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [supabaseEnabled]);

  // Persist to localStorage (and Supabase if configured)
  useEffect(() => {
    saveLocalState(state);
    if (supabaseEnabled) {
      const timer = setTimeout(() => {
        void syncSaveToSupabase(state);
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [state, supabaseEnabled]);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateId('TST');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigateToRecord = useCallback((nav: NavSection, recordId?: string) => {
    setActiveNav(nav);
    setSelectedRecordId(recordId ?? null);
  }, []);

  // --- Leads ---
  const addLead = useCallback(
    (leadData: Omit<Lead, 'id' | 'createdAt'>): Lead => {
      const newLead: Lead = {
        ...leadData,
        id: generateId('LD'),
        createdAt: getTodayIso(),
      };
      setState((prev) => ({
        ...prev,
        leads: [newLead, ...prev.leads],
        activities: [
          {
            id: generateId('ACT'),
            title: `New lead added: ${newLead.companyName} (${newLead.contactName})`,
            associatedType: 'Lead',
            associatedId: newLead.id,
            associatedName: newLead.companyName,
            type: 'Task',
            date: getTodayIso(),
            time: '09:30',
            timeZone: prev.settings.profile.timeZone,
            assignedTo: newLead.assignedRep,
            priority: newLead.leadScore >= 80 ? 'High' : 'Medium',
            status: 'Completed',
            notes: `Added via ${newLead.leadSource}.`,
          },
          ...prev.activities,
        ],
      }));
      addToast('success', 'Lead created', `${newLead.contactName} at ${newLead.companyName} added.`);
      return newLead;
    },
    [addToast]
  );

  const updateLead = useCallback(
    (id: string, updates: Partial<Lead>) => {
      setState((prev) => ({
        ...prev,
        leads: prev.leads.map((l) => (l.id === id ? { ...l, ...updates } : l)),
      }));
      addToast('success', 'Lead updated');
    },
    [addToast]
  );

  const deleteLead = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        leads: prev.leads.filter((l) => l.id !== id),
      }));
      addToast('info', 'Lead deleted');
    },
    [addToast]
  );

  const importLeads = useCallback(
    (imported: Omit<Lead, 'id' | 'createdAt'>[]): number => {
      if (imported.length === 0) return 0;
      const today = getTodayIso();
      const created: Lead[] = imported.map((item) => ({
        ...item,
        id: generateId('LD'),
        createdAt: today,
      }));
      setState((prev) => ({
        ...prev,
        leads: [...created, ...prev.leads],
      }));
      addToast('success', `Imported ${created.length} leads`, 'Records added to your lead directory.');
      return created.length;
    },
    [addToast]
  );

  const convertLead = useCallback(
    (
      leadId: string,
      options: { createAccount: boolean; createOpportunity: boolean; stage?: PipelineStage }
    ) => {
      setState((prev) => {
        const lead = prev.leads.find((l) => l.id === leadId);
        if (!lead) return prev;

        let accounts = prev.accounts;
        let stakeholders = prev.stakeholders;
        let accountId = prev.accounts.find(
          (a) => a.companyName.toLowerCase() === lead.companyName.toLowerCase()
        )?.id;

        if (options.createAccount && !accountId) {
          accountId = generateId('ACC');
          const newAcc: Account = {
            id: accountId,
            companyName: lead.companyName,
            industry: lead.industry,
            website: `https://${lead.companyName.toLowerCase().replace(/[^a-z0-9]/g, '')}.example.com`,
            headquarters: lead.country,
            country: lead.country,
            employeeCount: lead.companySize.includes('1,000') ? 1500 : 450,
            annualRevenue: Math.max(lead.estimatedDealValue * 180, 1200000000),
            technologyUsed: ['Cloud Infrastructure', 'Enterprise CRM'],
            accountOwner: lead.assignedRep,
            status: 'Active',
            relationshipHealth: 'Good',
            notes: lead.notes,
            createdAt: getTodayIso(),
          };
          accounts = [newAcc, ...accounts];
          stakeholders = [
            {
              id: generateId('STK'),
              accountId,
              name: lead.contactName,
              designation: lead.jobTitle,
              email: lead.email,
              phone: lead.phone,
              influenceLevel: 'High',
              decisionAuthority: 'Champion',
            },
            ...stakeholders,
          ];
        }

        let opportunities = prev.opportunities;
        if (options.createOpportunity) {
          const targetStage = options.stage || 'Qualified';
          const newOpp: Opportunity = {
            id: generateId('OPP'),
            title: `${lead.companyName} Enterprise Platform Opportunity`,
            accountId,
            companyName: lead.companyName,
            dealValue: lead.estimatedDealValue,
            contactPerson: lead.contactName,
            expectedCloseDate: lead.nextFollowUpDate || getTodayIso(),
            winProbability: STAGE_PROBABILITY_DEFAULTS[targetStage],
            owner: lead.assignedRep,
            stage: targetStage,
            createdAt: getTodayIso(),
            notes: lead.notes,
            nextSteps: 'Schedule executive discovery meeting and technical scoping.',
            interactions: [
              {
                id: generateId('INT'),
                date: getTodayIso(),
                author: prev.settings.profile.name,
                note: `Converted from Lead ${lead.id} (${lead.contactName}).`,
              },
            ],
          };
          opportunities = [newOpp, ...opportunities];
        }

        const leads = prev.leads.map((l) =>
          l.id === leadId ? { ...l, status: 'Converted' as const } : l
        );

        return {
          ...prev,
          leads,
          accounts,
          stakeholders,
          opportunities,
        };
      });
      addToast('success', 'Lead converted', 'Account and/or sales opportunity created successfully.');
    },
    [addToast]
  );

  // --- Accounts & Stakeholders ---
  const addAccount = useCallback(
    (accData: Omit<Account, 'id' | 'createdAt'>): Account => {
      const newAcc: Account = {
        ...accData,
        id: generateId('ACC'),
        createdAt: getTodayIso(),
      };
      setState((prev) => ({
        ...prev,
        accounts: [newAcc, ...prev.accounts],
      }));
      addToast('success', 'Account created', `${newAcc.companyName} added to enterprise accounts.`);
      return newAcc;
    },
    [addToast]
  );

  const updateAccount = useCallback(
    (id: string, updates: Partial<Account>) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === id ? { ...a, ...updates } : a)),
      }));
      addToast('success', 'Account updated');
    },
    [addToast]
  );

  const deleteAccount = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
        stakeholders: prev.stakeholders.filter((s) => s.accountId !== id),
      }));
      addToast('info', 'Account deleted');
    },
    [addToast]
  );

  const addStakeholder = useCallback(
    (stkData: Omit<Stakeholder, 'id'>): Stakeholder => {
      const created: Stakeholder = { ...stkData, id: generateId('STK') };
      setState((prev) => ({
        ...prev,
        stakeholders: [created, ...prev.stakeholders],
      }));
      addToast('success', 'Stakeholder added', `${created.name} linked to account.`);
      return created;
    },
    [addToast]
  );

  const updateStakeholder = useCallback(
    (id: string, updates: Partial<Stakeholder>) => {
      setState((prev) => ({
        ...prev,
        stakeholders: prev.stakeholders.map((s) => (s.id === id ? { ...s, ...updates } : s)),
      }));
      addToast('success', 'Stakeholder updated');
    },
    [addToast]
  );

  const deleteStakeholder = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        stakeholders: prev.stakeholders.filter((s) => s.id !== id),
      }));
      addToast('info', 'Stakeholder removed');
    },
    [addToast]
  );

  // --- Opportunities ---
  const addOpportunity = useCallback(
    (oppData: Omit<Opportunity, 'id' | 'createdAt' | 'interactions'>): Opportunity => {
      const created: Opportunity = {
        ...oppData,
        id: generateId('OPP'),
        createdAt: getTodayIso(),
        closedAt:
          oppData.stage === 'Closed Won' || oppData.stage === 'Closed Lost'
            ? getTodayIso()
            : undefined,
        interactions: [
          {
            id: generateId('INT'),
            date: getTodayIso(),
            author: oppData.owner,
            note: `Opportunity created in ${oppData.stage} stage.`,
          },
        ],
      };
      setState((prev) => ({
        ...prev,
        opportunities: [created, ...prev.opportunities],
      }));
      addToast('success', 'Opportunity created', `${created.title} added to pipeline.`);
      return created;
    },
    [addToast]
  );

  const updateOpportunity = useCallback(
    (id: string, updates: Partial<Opportunity>) => {
      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) => {
          if (o.id !== id) return o;
          const nextStage = updates.stage ?? o.stage;
          const closedAt =
            nextStage === 'Closed Won' || nextStage === 'Closed Lost'
              ? o.closedAt ?? getTodayIso()
              : undefined;
          return { ...o, ...updates, closedAt };
        }),
      }));
      addToast('success', 'Opportunity updated');
    },
    [addToast]
  );

  const moveOpportunityStage = useCallback(
    (id: string, newStage: PipelineStage) => {
      setState((prev) => {
        const opp = prev.opportunities.find((o) => o.id === id);
        if (!opp || opp.stage === newStage) return prev;
        const updatedProb =
          newStage === 'Closed Won'
            ? 100
            : newStage === 'Closed Lost'
              ? 0
              : STAGE_PROBABILITY_DEFAULTS[newStage];

        const activityTitle =
          newStage === 'Closed Won'
            ? `Deal successfully closed: ${opp.companyName}`
            : `Deal moved to ${newStage}: ${opp.companyName}`;

        return {
          ...prev,
          opportunities: prev.opportunities.map((o) =>
            o.id === id
              ? {
                  ...o,
                  stage: newStage,
                  winProbability: updatedProb,
                  closedAt:
                    newStage === 'Closed Won' || newStage === 'Closed Lost'
                      ? getTodayIso()
                      : undefined,
                  interactions: [
                    {
                      id: generateId('INT'),
                      date: getTodayIso(),
                      author: prev.settings.profile.name,
                      note: `Stage moved from ${o.stage} to ${newStage} (${updatedProb}% probability).`,
                    },
                    ...o.interactions,
                  ],
                }
              : o
          ),
          activities: [
            {
              id: generateId('ACT'),
              title: activityTitle,
              associatedType: 'Opportunity',
              associatedId: opp.id,
              associatedName: opp.companyName,
              type: newStage === 'Proposal Sent' ? 'Proposal Submission' : 'Follow-up',
              date: getTodayIso(),
              time: '12:00',
              timeZone: prev.settings.profile.timeZone,
              assignedTo: opp.owner,
              priority: newStage === 'Negotiation' || newStage === 'Closed Won' ? 'High' : 'Medium',
              status: 'Completed',
              notes: `${opp.title} transitioned to ${newStage}.`,
            },
            ...prev.activities,
          ],
        };
      });
      addToast('info', 'Pipeline updated', `Deal moved to ${newStage}.`);
    },
    [addToast]
  );

  const addDealInteraction = useCallback(
    (oppId: string, note: string) => {
      if (!note.trim()) return;
      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id === oppId
            ? {
                ...o,
                interactions: [
                  {
                    id: generateId('INT'),
                    date: getTodayIso(),
                    author: prev.settings.profile.name,
                    note: note.trim(),
                  },
                  ...o.interactions,
                ],
              }
            : o
        ),
      }));
      addToast('success', 'Note logged');
    },
    [addToast]
  );

  const deleteOpportunity = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.filter((o) => o.id !== id),
      }));
      addToast('info', 'Opportunity deleted');
    },
    [addToast]
  );

  // --- Activities ---
  const addActivity = useCallback(
    (actData: Omit<Activity, 'id'>): Activity => {
      const created: Activity = { ...actData, id: generateId('ACT') };
      setState((prev) => ({
        ...prev,
        activities: [created, ...prev.activities],
      }));
      addToast('success', 'Activity scheduled', created.title);
      return created;
    },
    [addToast]
  );

  const updateActivity = useCallback(
    (id: string, updates: Partial<Activity>) => {
      setState((prev) => ({
        ...prev,
        activities: prev.activities.map((a) => (a.id === id ? { ...a, ...updates } : a)),
      }));
      addToast('success', 'Activity updated');
    },
    [addToast]
  );

  const toggleActivityComplete = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        activities: prev.activities.map((a) =>
          a.id === id
            ? { ...a, status: a.status === 'Completed' ? 'Scheduled' : 'Completed' }
            : a
        ),
      }));
    },
    []
  );

  const deleteActivity = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        activities: prev.activities.filter((a) => a.id !== id),
      }));
      addToast('info', 'Activity removed');
    },
    [addToast]
  );

  // --- AI History ---
  const addAIHistory = useCallback((entry: Omit<AIHistoryItem, 'id' | 'createdAt'>) => {
    const item: AIHistoryItem = {
      ...entry,
      id: generateId('AIH'),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      aiHistory: [item, ...prev.aiHistory].slice(0, 30),
    }));
  }, []);

  const clearAIHistory = useCallback(() => {
    setState((prev) => ({ ...prev, aiHistory: [] }));
    addToast('info', 'AI interaction history cleared');
  }, [addToast]);

  // --- Settings ---
  const updateSettings = useCallback((updater: (prev: AppSettings) => AppSettings) => {
    setState((prev) => ({
      ...prev,
      settings: updater(prev.settings),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = resetLocalState();
    setState(fresh);
    addToast('success', 'Demo data restored', 'All sample leads, accounts, deals, and activities reset.');
  }, [addToast]);

  const importFullBackup = useCallback(
    (backup: CRMState) => {
      setState(backup);
      addToast('success', 'Workspace backup restored');
    },
    [addToast]
  );

  return (
    <CRMContext.Provider
      value={{
        state,
        activeNav,
        setActiveNav,
        selectedRecordId,
        setSelectedRecordId,
        navigateToRecord,
        toasts,
        addToast,
        dismissToast,
        supabaseEnabled,
        addLead,
        updateLead,
        deleteLead,
        importLeads,
        convertLead,
        addAccount,
        updateAccount,
        deleteAccount,
        addStakeholder,
        updateStakeholder,
        deleteStakeholder,
        addOpportunity,
        updateOpportunity,
        moveOpportunityStage,
        addDealInteraction,
        deleteOpportunity,
        addActivity,
        updateActivity,
        toggleActivityComplete,
        deleteActivity,
        addAIHistory,
        clearAIHistory,
        updateSettings,
        resetDemoData,
        importFullBackup,
      }}
    >
      {children}
    </CRMContext.Provider>
  );
}

export function useCRM() {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error('useCRM must be used within CRMProvider');
  return ctx;
}
