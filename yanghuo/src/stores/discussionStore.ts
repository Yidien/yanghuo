import { create } from 'zustand';
import type { Discussion, ChatMessage, DepthLevel, SearchResult, ArchiveResult } from '../types';
import { getDb, generateId, now } from '../db/client';
import { discussions } from '../db/schema';
import { eq } from 'drizzle-orm';
import { streamChat, searchWeb } from '../services/llm';
import { buildFullLocalContext } from '../services/localContext';
import { useSettingsStore } from './settingsStore';
import { useSparkStore } from './sparkStore';

interface DiscussionState {
  discussions: Discussion[];
  currentDiscussion: Discussion | null;
  streaming: boolean;
  streamingContent: string;
  localContextEnabled: boolean;
  loadDiscussions: (sparkId: string) => Promise<void>;
  createDiscussion: (sparkId: string, title: string) => Promise<Discussion>;
  selectDiscussion: (id: string) => void;
  sendMessage: (message: string, depthLevel: DepthLevel) => Promise<void>;
  archiveDiscussion: (id: string) => Promise<ArchiveResult | null>;
  setLocalContextEnabled: (enabled: boolean) => void;
}

export const useDiscussionStore = create<DiscussionState>((set, get) => ({
  discussions: [],
  currentDiscussion: null,
  streaming: false,
  streamingContent: '',
  localContextEnabled: true,

  loadDiscussions: async (sparkId) => {
    try {
      const db = getDb();
      const rows = await db.select().from(discussions)
        .where(eq(discussions.sparkId, sparkId));
      set({ discussions: rows as Discussion[] });
    } catch (e) {
      console.error('Failed to load discussions:', e);
    }
  },

  createDiscussion: async (sparkId, title) => {
    const discussion: Discussion = {
      id: generateId(),
      sparkId,
      title,
      messages: [],
      archived: false,
      createdAt: now(),
      updatedAt: now(),
    };
    try {
      const db = getDb();
      await db.insert(discussions).values(discussion);
      set({ discussions: [discussion, ...get().discussions], currentDiscussion: discussion });
    } catch (e) {
      console.error('Failed to save discussion:', e);
      // Still set currentDiscussion so sendMessage can proceed
      set({ discussions: [discussion, ...get().discussions], currentDiscussion: discussion });
    }
    return discussion;
  },

  selectDiscussion: (id) => {
    const discussion = get().discussions.find(d => d.id === id) || null;
    set({ currentDiscussion: discussion });
  },

  sendMessage: async (message, depthLevel) => {
    const { currentDiscussion } = get();
    if (!currentDiscussion) return;

    const settings = useSettingsStore.getState().settings;
    const apiKey = useSettingsStore.getState().getActiveApiKey();
    if (!apiKey) {
      const userMsg: ChatMessage = {
        role: 'user',
        content: message,
        depthLevel,
        timestamp: now(),
      };
      const errorMsg: ChatMessage = {
        role: 'assistant',
        content: '⚠️ 请先在设置中配置 API Key',
        timestamp: now(),
      };
      const updated = {
        ...currentDiscussion,
        messages: [...currentDiscussion.messages, userMsg, errorMsg],
        updatedAt: now(),
      };
      set({ currentDiscussion: updated });
      return;
    }

    // Add user message
    const userMsg: ChatMessage = {
      role: 'user',
      content: message,
      depthLevel,
      timestamp: now(),
    };
    const updatedMessages = [...currentDiscussion.messages, userMsg];
    set({
      currentDiscussion: { ...currentDiscussion, messages: updatedMessages, updatedAt: now() },
      streaming: true,
      streamingContent: '',
    });

    try {
      // Search if API key available
      let searchResults: SearchResult[] = [];
      if (settings.tavilyApiKey) {
        try {
          searchResults = await searchWeb(message, 'tavily', settings.tavilyApiKey);
        } catch { /* search failure non-blocking */ }
      } else if (settings.braveApiKey) {
        try {
          searchResults = await searchWeb(message, 'brave', settings.braveApiKey);
        } catch { /* search failure non-blocking */ }
      }

      // Build context
      const contextParts: string[] = [];
      let usedSparkIds: string[] = [];

      // Local knowledge base context (Phase 2.3 + 2.4)
      if (get().localContextEnabled) {
        try {
          const sparkId = useSparkStore.getState().currentSpark?.id;
          if (sparkId) {
            const localResult = await buildFullLocalContext(message, sparkId);
            if (localResult.systemContext) {
              contextParts.push(localResult.systemContext);
              usedSparkIds = localResult.usedSparkIds;
            }
          }
        } catch (e) {
          console.warn('Local context build failed (non-critical):', e);
        }
      }

      // External search results
      if (searchResults.length > 0) {
        contextParts.push('参考资料：\n' + searchResults.map(r => `- ${r.title}: ${r.snippet}`).join('\n'));
      }
      const contextPrefix = contextParts.length > 0 ? contextParts.join('\n\n') + '\n\n用户问题：' : '';

      const chatMessages = updatedMessages.map(m => ({
        role: m.role,
        content: m.content,
      }));

      let fullContent = '';
      await streamChat({
        provider: settings.llmProvider,
        apiKey,
        messages: [{ role: 'system', content: contextPrefix }, ...chatMessages],
        depthLevel,
        onChunk: (chunk) => {
          fullContent += chunk;
          set({ streamingContent: fullContent });
        },
      });

      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: fullContent,
        depthLevel,
        timestamp: now(),
        sources: searchResults,
        localSparkIds: usedSparkIds.length > 0 ? usedSparkIds : undefined,
      };

      const finalMessages = [...updatedMessages, assistantMsg];
      const finalDiscussion = { ...currentDiscussion, messages: finalMessages, updatedAt: now() };
      set({ currentDiscussion: finalDiscussion, streaming: false, streamingContent: '' });

      // Persist
      try {
        const db = getDb();
        await db.update(discussions)
          .set({ messages: finalMessages as any, updatedAt: now() })
          .where(eq(discussions.id, currentDiscussion.id));
      } catch (e) {
        console.error('Failed to persist discussion:', e);
      }
    } catch (e) {
      console.error('Chat error:', e);
      const errorMsg: ChatMessage = {
        role: 'assistant',
        content: `❌ 请求失败: ${(e as Error).message}`,
        timestamp: now(),
      };
      const finalDiscussion = {
        ...currentDiscussion,
        messages: [...updatedMessages, errorMsg],
        updatedAt: now(),
      };
      set({ currentDiscussion: finalDiscussion, streaming: false, streamingContent: '' });
    }
  },

  archiveDiscussion: async (id) => {
    // Archive: extract core content via LLM
    // Will be implemented in Phase 4
    return null;
  },

  setLocalContextEnabled: (enabled) => set({ localContextEnabled: enabled }),
}));