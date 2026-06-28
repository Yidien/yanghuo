import { create } from 'zustand';
import type { Discussion, ChatMessage, DepthLevel, SearchResult, ArchiveResult } from '../types';
import { executeSQL, querySQL, generateId, now } from '../db/client';
import { streamChat } from '../services/llm';
import { orchestrateSearch } from '../services/search/orchestrator';
import { buildFullLocalContext } from '../services/localContext';
import { archiveDiscussionMessages } from '../services/archive';
import { useSettingsStore } from './settingsStore';
import { useSparkStore } from './sparkStore';

type SourceType = SearchResult['source'];

const ALL_SOURCE_TYPES: SourceType[] = ['web', 'paper', 'knowledge', 'community', 'code', 'compute'];

const DEFAULT_SOURCE_FILTER: Record<SourceType, boolean> = {
  web: true,
  paper: true,
  knowledge: true,
  community: true,
  code: true,
  compute: true,
};

interface DiscussionState {
  discussions: Discussion[];
  currentDiscussion: Discussion | null;
  streaming: boolean;
  streamingContent: string;
  localContextEnabled: boolean;
  sourceFilter: Record<SourceType, boolean>;
  loadDiscussions: (sparkId: string) => Promise<void>;
  createDiscussion: (sparkId: string, title: string) => Promise<Discussion>;
  selectDiscussion: (id: string) => void;
  sendMessage: (message: string, depthLevel: DepthLevel) => Promise<void>;
  archiveDiscussion: (id: string, roundCount?: number, customPrompt?: string) => Promise<ArchiveResult | null>;
  setLocalContextEnabled: (enabled: boolean) => void;
  toggleSourceFilter: (type: SourceType) => void;
}

export const useDiscussionStore = create<DiscussionState>((set, get) => ({
  discussions: [],
  currentDiscussion: null,
  streaming: false,
  streamingContent: '',
  localContextEnabled: true,
  sourceFilter: { ...DEFAULT_SOURCE_FILTER },

  loadDiscussions: async (sparkId) => {
    try {
      const rows = await querySQL<any>(
        'SELECT * FROM discussions WHERE spark_id = ? ORDER BY updated_at DESC',
        [sparkId]
      );
      const currentBelongsToSpark = get().currentDiscussion?.sparkId === sparkId;
      set({
        discussions: rows.map(row => ({
          id: row.id,
          sparkId: row.spark_id,
          title: row.title,
          messages: JSON.parse(row.messages || '[]'),
          archived: Boolean(row.archived),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })) as Discussion[],
        currentDiscussion: currentBelongsToSpark ? get().currentDiscussion : null,
      });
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
      await executeSQL(
        'INSERT INTO discussions (id, spark_id, title, messages, archived, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [discussion.id, discussion.sparkId, discussion.title, '[]', 0, discussion.createdAt, discussion.updatedAt]
      );
      set({ discussions: [discussion, ...get().discussions], currentDiscussion: discussion });
    } catch (e) {
      console.error('Failed to save discussion:', e);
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
      // Orchestrate multi-source search (Phase 3 + 8.3)
      let searchResults: SearchResult[] = [];
      const sparkType = useSparkStore.getState().currentSpark?.type;
      try {
        const enabledSources = new Set<SourceType>(
          ALL_SOURCE_TYPES.filter(t => get().sourceFilter[t])
        );
        const { allResults } = await orchestrateSearch(message, depthLevel, enabledSources, sparkType);
        searchResults = allResults;
      } catch { /* search failure non-blocking */ }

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
        sparkType,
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
        await executeSQL(
          'UPDATE discussions SET messages = ?, updated_at = ? WHERE id = ?',
          [JSON.stringify(finalMessages), now(), currentDiscussion.id]
        );
      } catch (e) {
        console.error('Failed to persist discussion:', e);
      }

      // Persist search results as content_cards (Phase P0-1: 想法→内容链路)
      if (searchResults.length > 0) {
        try {
          const inserted = await useSparkStore.getState().addSearchResults(
            currentDiscussion.sparkId,
            searchResults,
          );
          if (inserted > 0) {
            console.log(`Persisted ${inserted} new content cards from search`);
          }
        } catch (e) {
          console.warn('Failed to persist search results (non-critical):', e);
        }
      }
    } catch (e) {
      let errorContent: string;
      const errMsg = (e as Error).message || '未知错误';

      if (errMsg.includes('429') || errMsg.includes('Too Many')) {
        errorContent = '请求太频繁，请稍后再试';
      } else if (errMsg.includes('401') || errMsg.includes('API key')) {
        errorContent = 'API Key 无效，请在设置中更新';
      } else if (errMsg.includes('Content Exists Risk') || errMsg.includes('content_filter') || (errMsg.includes('400') && errMsg.includes('invalid_request_error'))) {
        // DeepSeek/OpenAI 内容审核拒绝 — 触发安全过滤，非代码 bug
        errorContent = '该话题触发了内容安全审核，请换个角度提问或调整措辞后重试';
      } else if (errMsg.includes('timeout') || errMsg.includes('AbortError')) {
        errorContent = '请求超时，请检查网络后重试';
      } else if (errMsg.includes('Failed to fetch') || errMsg.includes('NetworkError')) {
        errorContent = '网络连接已断开，请检查网络';
      } else if (errMsg.includes('fetch')) {
        errorContent = '网络连接已断开，请检查网络';
      } else {
        errorContent = `请求失败: ${errMsg}`;
      }

      const errorMsg: ChatMessage = {
        role: 'assistant',
        content: errorContent,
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

  archiveDiscussion: async (id, roundCount?: number, customPrompt?: string) => {
    const discussion = get().discussions.find(d => d.id === id);
    if (!discussion || discussion.messages.length === 0) return null;

    try {
      const result = await archiveDiscussionMessages(
        discussion.sparkId,
        discussion.messages,
        roundCount,
        customPrompt,
      );

      if (result) {
        // Mark discussion as archived (historical flag — allows re-archiving but shows badge)
        try {
          await executeSQL(
            'UPDATE discussions SET archived = ?, updated_at = ? WHERE id = ?',
            [1, now(), id]
          );
        } catch (e) {
          console.error('Failed to mark discussion archived:', e);
        }

        // Update local state — keep archived flag, allow re-archiving
        set({
          discussions: get().discussions.map(d =>
            d.id === id ? { ...d, archived: true } : d,
          ),
        });

        // Trigger spark status promotion (new content card added)
        useSparkStore.getState().updateSparkStatus(discussion.sparkId);

        return result;
      }
    } catch (e) {
      console.error('Archive failed:', e);
      throw e;
    }

    return null;
  },

  setLocalContextEnabled: (enabled) => set({ localContextEnabled: enabled }),

  toggleSourceFilter: (type) => set((state) => ({
    sourceFilter: { ...state.sourceFilter, [type]: !state.sourceFilter[type] },
  })),
}));