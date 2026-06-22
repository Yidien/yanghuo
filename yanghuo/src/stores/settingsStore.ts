import { create } from 'zustand';
import type { Settings } from '../types';
import { getDb } from '../db/client';
import { settings } from '../db/schema';
import { eq } from 'drizzle-orm';

const DEFAULT_SETTINGS: Settings = {
  llmProvider: 'deepseek',
  deepseekApiKey: '',
  openaiApiKey: '',
  claudeApiKey: '',
  ollamaBaseUrl: 'http://localhost:11434',
  tavilyApiKey: '',
  braveApiKey: '',
  defaultDepthLevel: 'textbook',
};

async function loadSetting(key: string): Promise<string | null> {
  try {
    const db = getDb();
    const rows = await db.select().from(settings).where(eq(settings.key, key));
    return rows[0]?.value ?? null;
  } catch {
    return null;
  }
}

async function saveSetting(key: string, value: string): Promise<void> {
  try {
    const db = getDb();
    await db.insert(settings).values({ key, value }).onConflictDoUpdate({
      target: settings.key,
      set: { value },
    });
  } catch (e) {
    console.error('Failed to save setting:', key, e);
  }
}

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  loadSettings: () => Promise<void>;
  updateSettings: (partial: Partial<Settings>) => Promise<void>;
  getActiveApiKey: () => string;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: { ...DEFAULT_SETTINGS },
  loaded: false,

  loadSettings: async () => {
    const keys = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];
    const loaded = { ...DEFAULT_SETTINGS };
    for (const key of keys) {
      const val = await loadSetting(key);
      if (val !== null) {
        (loaded as any)[key] = val;
      }
    }
    set({ settings: loaded, loaded: true });
  },

  updateSettings: async (partial) => {
    const current = get().settings;
    const merged = { ...current, ...partial };
    set({ settings: merged });
    for (const [key, value] of Object.entries(partial)) {
      await saveSetting(key, String(value));
    }
  },

  getActiveApiKey: () => {
    const s = get().settings;
    switch (s.llmProvider) {
      case 'deepseek': return s.deepseekApiKey;
      case 'openai': return s.openaiApiKey;
      case 'claude': return s.claudeApiKey;
      default: return '';
    }
  },
}));