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

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: provider === 'deepseek' ? 'deepseek-chat' : provider === 'openai' ? 'gpt-4o-mini' : 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }],
      stream: false,
      max_tokens: 2000,
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`Archive LLM error (${response.status})`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

export async function archiveDiscussionMessages(
  sparkId: string,
  messages: ChatMessage[],
  recentRoundCount?: number,
): Promise<ArchiveResult | null> {
  if (messages.length === 0) return null;

  const settings = useSettingsStore.getState().settings;
  const apiKey = useSettingsStore.getState().getActiveApiKey();
  if (!apiKey) {
    throw new Error('请先在设置中配置 API Key');
  }

  // Get last N user-assistant pairs
  const userMsgs = messages.filter(m => m.role === 'user');
  const assistMsgs = messages.filter(m => m.role === 'assistant');

  const roundCount = recentRoundCount || Math.min(userMsgs.length, 5);
  const selectedUsers = userMsgs.slice(-roundCount);
  const selectedAssists = assistMsgs.slice(-roundCount);

  // Build dialogue text
  let dialogueText = '';
  for (let i = 0; i < selectedUsers.length; i++) {
    dialogueText += `用户: ${selectedUsers[i].content}\n`;
    if (selectedAssists[i]) {
      dialogueText += `助手: ${selectedAssists[i].content.slice(0, 800)}\n`;
    }
    dialogueText += '\n';
  }

  let archiveJson: ArchiveJson;
  try {
    const prompt = ARCHIVE_PROMPT + dialogueText;
    const raw = await callLLM(prompt, apiKey, settings.llmProvider);
    archiveJson = parseArchiveJson(raw);
  } catch (firstError) {
    console.warn('Primary archive prompt failed, trying fallback:', firstError);
    try {
      const fallbackPrompt = ARCHIVE_FALLBACK_PROMPT + dialogueText;
      const raw = await callLLM(fallbackPrompt, apiKey, settings.llmProvider);
      archiveJson = parseArchiveJson(raw);
    } catch {
      // Ultimate fallback: extract from dialogue text itself
      archiveJson = {
        title: selectedUsers[selectedUsers.length - 1]?.content.slice(0, 50) || '对话归档',
        summary: dialogueText.slice(0, 500),
        keyPoints: [],
        sources: [],
      };
    }
  }

  // Store in content_cards
  const card = {
    id: generateId(),
    sparkId,
    title: archiveJson.title,
    summary: archiveJson.summary,
    content: dialogueText,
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
