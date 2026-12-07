import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CRMState } from '../types/crm.ts';
import { createSeedState } from '../data/seedData.ts';

const STORAGE_KEY = 'dealpilot_ai_crm_state_v1';
const SUPABASE_TABLE = 'dealpilot_workspaces';
const WORKSPACE_ROW_ID = 'default_enterprise_workspace';

let supabaseClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  return Boolean(url && key && url.startsWith('https://'));
}

function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseClient) {
    supabaseClient = createClient(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string
    );
  }
  return supabaseClient;
}

export function loadLocalState(): CRMState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<CRMState>;
    const seed = createSeedState();
    return {
      leads: Array.isArray(parsed.leads) ? parsed.leads : seed.leads,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : seed.accounts,
      stakeholders: Array.isArray(parsed.stakeholders) ? parsed.stakeholders : seed.stakeholders,
      opportunities: Array.isArray(parsed.opportunities) ? parsed.opportunities : seed.opportunities,
      activities: Array.isArray(parsed.activities) ? parsed.activities : seed.activities,
      aiHistory: Array.isArray(parsed.aiHistory) ? parsed.aiHistory : seed.aiHistory,
      settings: parsed.settings ? { ...seed.settings, ...parsed.settings } : seed.settings,
    };
  } catch {
    return createSeedState();
  }
}

export function saveLocalState(state: CRMState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function syncLoadFromSupabase(): Promise<CRMState | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from(SUPABASE_TABLE)
      .select('payload')
      .eq('id', WORKSPACE_ROW_ID)
      .maybeSingle();
    if (error || !data?.payload) return null;
    return data.payload as CRMState;
  } catch {
    return null;
  }
}

export async function syncSaveToSupabase(state: CRMState): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from(SUPABASE_TABLE).upsert({
      id: WORKSPACE_ROW_ID,
      payload: state,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export function resetLocalState(): CRMState {
  const seed = createSeedState();
  saveLocalState(seed);
  return seed;
}
