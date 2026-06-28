import type { ChatMessage, ArchiveResult } from '../types';
import { executeSQL, generateId, now } from '../db/client';
import { useSettingsStore } from '../stores/settingsStore';

const ARCHIVE_PROMPT = `你是一个知识提炼助手。请从以下对话记录中提取核心知识点。

要求：
1. 返回严格的JSON格式，不要markdown代码块，不要额外文字
2. 格式：{"title":"知识点标题","summary":"一段完整的概述","keyPoints":["要点1","要点2","要点3"],"sources":["来源1","来源2"]}
3. title: 精炼的知识点标题（≤20字）
4. summary: 完整概述，包含关键概念和逻辑链条（≤500字）
5. keyPoints: 3-7个核心要点，简洁
6. sources: 对话中提到的外部来源名称列表

对话记录：
`;

const ARCHIVE_FALLBACK_PROMPT = `从以下对话提取标题和摘要，返回JSON: {"title":"标题","summary":"摘要","keyPoints":[],"sources":[]}

对话：
`;

interface ArchiveJson {
  title: string;
  summary: string;
  keyPoints: string[];
  sources: string[];
}

function parseArchiveJson(raw: string): ArchiveJson {
  // Try direct parse
  try {
    const parsed = JSON.parse(raw);
    return {
      title: parsed.title || '未命名知识点',
      summary: parsed.summary || raw.slice(0, 300),
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.slice(0, 7) : [],
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
    };
  } catch { /* not valid JSON */ }

  // Try extract from markdown code block
  const codeMatch = raw.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (codeMatch) {
    try {
      const parsed = JSON.parse(codeMatch[1]);
      return {
        title: parsed.title || '未命名知识点',
        summary: parsed.summary || codeMatch[1].slice(0, 300),
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.slice(0, 7) : [],
        sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      };
    } catch { /* fall through */ }
  }

  // Try extract JSON object from text
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        title: parsed.title || '未命名知识点',
        summary: parsed.summary || jsonMatch[0].slice(0, 300),
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.slice(0, 7) : [],
        sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      };
    } catch { /* fall through */ }
  }

  // Fallback: use raw text as summary, generate title from first line
  const firstLine = raw.split('\n')[0].slice(0, 50);
  return {
    title: firstLine || '未命名知识点',
    summary: raw.slice(0, 500),
    keyPoints: [],
    sources: [],
  };
}

function getEndpoint(provider: string): string {
  const endpoints: Record<string, string> = {
    deepseek: 'https://api.deepseek.com/v1/chat/completions',
    openai: 'https://api.openai.com/v1/chat/completions',
    claude: 'https://api.anthropic.com/v1/messages',
    ollama: 'http://localhost:11434/api/chat',
  };
  return endpoints[provider] || endpoints.deepseek;
}

async function callLLM(prompt: string, apiKey: string, provider: string): Promise<string> {
  const endpoint = getEndpoint(provider);

  // Estimate token count — truncate dialogue if too long to fit in context window
  const maxPromptChars = 50000;
  const trimmedPrompt = prompt.length > maxPromptChars
    ? prompt.slice(0, maxPromptChars) + '\n\n[...对话过长，已截断...]'
    : prompt;

  // Use Tauri HTTP on native (bypasses CORS), browser fetch on web
  const { isTauriRuntime } = await import('./platform');
  const useTauri = await isTauriRuntime();

  let response: Response;
  if (useTauri) {
    const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http');
    response = await tauriFetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: provider === 'deepseek' ? 'deepseek-chat' : provider === 'openai' ? 'gpt-4o-mini' : 'deepseek-chat',
        messages: [{ role: 'user', content: trimmedPrompt }],
        stream: false,
        max_tokens: 4000,
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(60000),
    });
  } else {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: provider === 'deepseek' ? 'deepseek-chat' : provider === 'openai' ? 'gpt-4o-mini' : 'deepseek-chat',
        messages: [{ role: 'user', content: trimmedPrompt }],
        stream: false,
        max_tokens: 4000,
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(60000),
    });
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Archive LLM error (${response.status}): ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

export async function archiveDiscussionMessages(
  sparkId: string,
  messages: ChatMessage[],
  recentRoundCount?: number,
  customPrompt?: string,
): Promise<ArchiveResult | null> {
  if (messages.length === 0) return null;

  const settings = useSettingsStore.getState().settings;
  const apiKey = useSettingsStore.getState().getActiveApiKey();
  if (!apiKey) {
    throw new Error('请先在设置中配置 API Key');
  }

  // Use all messages by default; recentRoundCount only applied if explicitly passed
  let selectedMessages = messages;
  if (recentRoundCount && recentRoundCount > 0) {
    // Take last N rounds (a round = user + assistant pair)
    const userMsgs = messages.filter(m => m.role === 'user');
    const roundCount = Math.min(recentRoundCount, userMsgs.length);
    const cutoffUserTimestamp = userMsgs[userMsgs.length - roundCount]?.timestamp;
    if (cutoffUserTimestamp) {
      const cutoffIdx = messages.findIndex(m => m.timestamp === cutoffUserTimestamp);
      if (cutoffIdx > 0) {
        selectedMessages = messages.slice(cutoffIdx);
      }
    }
  }

  // Build dialogue text — full content, no truncation
  let dialogueText = '';
  for (const msg of selectedMessages) {
    if (msg.role === 'user') {
      dialogueText += `用户: ${msg.content}\n`;
    } else if (msg.role === 'assistant') {
      dialogueText += `助手: ${msg.content}\n`;
    }
    if (msg.sources && msg.sources.length > 0) {
      dialogueText += `  来源: ${msg.sources.map(s => s.title).join('; ')}\n`;
    }
    dialogueText += '\n';
  }

  // Build full archive content (all original messages + extracted key points, JSON for fidelity)
  const fullContent = JSON.stringify({
    archivedAt: new Date().toISOString(),
    title: archiveJson.title,
    summary: archiveJson.summary,
    keyPoints: archiveJson.keyPoints,
    sources: archiveJson.sources,
    messageCount: selectedMessages.length,
    messages: selectedMessages.map(m => ({
      role: m.role,
      content: m.content,
      depthLevel: m.depthLevel,
      timestamp: m.timestamp,
      sources: m.sources,
      localSparkIds: m.localSparkIds,
    })),
  }, null, 2);

  let archiveJson: ArchiveJson;
  const userInstruction = customPrompt?.trim()
    ? `\n\n用户额外要求（请在归档时重点考虑）：\n${customPrompt.trim()}\n`
    : '';
  try {
    const prompt = ARCHIVE_PROMPT + userInstruction + dialogueText;
    const raw = await callLLM(prompt, apiKey, settings.llmProvider);
    archiveJson = parseArchiveJson(raw);
  } catch (firstError) {
    console.warn('Primary archive prompt failed, trying fallback:', firstError);
    try {
      const fallbackPrompt = ARCHIVE_FALLBACK_PROMPT + userInstruction + dialogueText;
      const raw = await callLLM(fallbackPrompt, apiKey, settings.llmProvider);
      archiveJson = parseArchiveJson(raw);
    } catch {
      // Ultimate fallback: extract from dialogue text itself
      const lastUser = selectedMessages.filter(m => m.role === 'user').pop();
      archiveJson = {
        title: lastUser?.content.slice(0, 50) || '对话归档',
        summary: dialogueText.slice(0, 500),
        keyPoints: [],
        sources: [],
      };
    }
  }

  // Store in content_cards — content field holds full dialogue JSON
  const card = {
    id: generateId(),
    sparkId,
    title: archiveJson.title,
    summary: archiveJson.summary,
    content: fullContent,
    sourceType: 'discussion_archive' as const,
    depthLevel: undefined,
    sourceUrl: undefined,
    createdAt: now(),
  };

  try {
    await executeSQL(
      'INSERT INTO content_cards (id, spark_id, title, summary, content, source_type, source_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [card.id, card.sparkId, card.title, card.summary, card.content, card.sourceType, card.sourceUrl, card.createdAt]
    );
  } catch (e) {
    console.error('Failed to save archive content card:', e);
    throw new Error('归档保存失败', { cause: e });
  }

  return {
    title: archiveJson.title,
    summary: archiveJson.summary,
    keyPoints: archiveJson.keyPoints,
    sources: archiveJson.sources,
    discussionId: '',
  };
}
