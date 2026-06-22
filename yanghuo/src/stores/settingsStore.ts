import { create } from 'zustand';
import type { Settings } from '../types';
import { getDb } from '../db/client';
import { settings } from '../db/schema';
import { eq } from 'drizzle-orm';
import { encryptKey, decryptKey } from '../services/crypto';

const ENCRYPTED_FIELDS = new Set(['deepseekApiKey', 'openaiApiKey', 'claudeApiKey', 'tavilyApiKey', 'braveApiKey']);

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
    const val = rows[0]?.value ?? null;
    if (val !== null && ENCRYPTED_FIELDS.has(key)) {
      return await decryptKey(val);
    }
    return val;
  } catch {
    return null;
  }
}

async function saveSetting(key: string, value: string): Promise<void> {
  try {
    const db = getDb();
    let storedValue = value;
    if (ENCRYPTED_FIELDS.has(key) && value) {
      storedValue = await encryptKey(value);
    }
    await db.insert(settings).values({ key, value: storedValue }).onConflictDoUpdate({
      target: settings.key,
      set: { value: storedValue },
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