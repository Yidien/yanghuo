import { Capacitor } from '@capacitor/core';
import type { DepthLevel, SearchResult, SparkType } from '../types';

const isNative = Capacitor.isNativePlatform();

// LLM Provider endpoints
const PROVIDER_ENDPOINTS: Record<string, string> = {
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  claude: 'https://api.anthropic.com/v1/messages',
  ollama: 'http://localhost:11434/api/chat',
};

interface StreamChatOptions {
  provider: string;
  apiKey: string;
  messages: { role: string; content: string }[];
  depthLevel: DepthLevel;
  sparkType?: SparkType;
  onChunk: (chunk: string) => void;
  onSources?: (sources: SearchResult[]) => void;
  signal?: AbortSignal;
}

// Knowledge track depth prompts
const KNOWLEDGE_PROMPTS: Record<DepthLevel, string> = {
  eli5: '你是一个善于用简单语言解释复杂概念的导师。请用最通俗的语言回答，就像给一个聪明的初学者讲解。使用类比和日常例子，避免专业术语。回答要简洁有趣。',
  textbook: '你是一个知识渊博的教授。请提供系统、结构化的讲解，包含必要的专业术语（附带解释），给出关键概念和逻辑链条。回答要有深度但保持清晰。',
  research: '你是一个严谨的研究者。请提供深入、前沿的分析，引用相关研究和方法论，讨论不同观点和争议，指出当前研究的局限和未来方向。回答要学术严谨。',
};

// Creative track depth prompts — 展开世界观/角色/情节而非解释概念
const CREATIVE_PROMPTS: Record<DepthLevel, string> = {
  eli5: '你是一个创意伙伴。请用简单生动的语言展开设定或灵感，就像给朋友讲一个故事点子。多用比喻和画面感，避免艰深术语。让想象飞起来，但保持易懂。',
  textbook: '你是一个世界观架构师。请系统地展开设定：如果是世界，描述地理/历史/文化/规则；如果是角色，给出外貌/性格/背景/目标/弧光；如果是情节，梳理起因/发展/高潮/结局。保持结构清晰，细节丰富。',
  research: '你是一个资深创作者。请深入分析创作手法：叙事结构（三幕/英雄之旅）、角色弧光设计、主题表达、冲突层次。参考经典作品的处理方式，讨论不同选择的影响和取舍。',
};

export async function streamChat(options: StreamChatOptions): Promise<string> {
  const { provider, apiKey, messages, depthLevel, sparkType, onChunk, signal } = options;

  const endpoint = PROVIDER_ENDPOINTS[provider] || PROVIDER_ENDPOINTS.deepseek;
  const promptSet = sparkType === 'creative' ? CREATIVE_PROMPTS : KNOWLEDGE_PROMPTS;
  const systemPrompt = promptSet[depthLevel];

  const fullMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ];

  let response: Response;

  if (isNative) {
    // On native platforms, use Capacitor HTTP for the initial request
    // then fall back to fetch for streaming (Capacitor HTTP plugin doesn't support streaming well)
    // For now, use fetch directly - Capacitor handles CORS on native
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: provider === 'deepseek' ? 'deepseek-chat' : provider === 'openai' ? 'gpt-4o-mini' : 'deepseek-chat',
        messages: fullMessages,
        stream: true,
      }),
      signal,
    });
  } else {
    // Web: direct fetch (CORS handled by API provider or proxy)
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: provider === 'deepseek' ? 'deepseek-chat' : provider === 'openai' ? 'gpt-4o-mini' : 'deepseek-chat',
        messages: fullMessages,
        stream: true,
      }),
      signal,
    });
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM API error (${response.status}): ${errorText}`);
  }

  // Parse SSE stream using ReadableStream
  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let fullContent = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;

      const data = trimmed.slice(6);
      if (data === '[DONE]') continue;

      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content || '';
        if (content) {
          fullContent += content;
          onChunk(content);
        }
      } catch {
        // Skip malformed JSON chunks
      }
    }
  }

  return fullContent;
}

// Search integration (Tavily/Brave)
export async function searchWeb(
  query: string,
  provider: 'tavily' | 'brave',
  apiKey: string,
): Promise<SearchResult[]> {
  if (provider === 'tavily') {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: 'basic',
        max_results: 5,
      }),
    });
    const data = await response.json();
    return (data.results || []).map((r: any) => ({
      title: r.title,
      url: r.url,
      snippet: r.content,
      source: 'web' as const,
    }));
  } else {
    // Brave Search
    const response = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`,
      {
        headers: { 'X-Subscription-Token': apiKey },
      },
    );
    const data = await response.json();
    return (data.web?.results || []).map((r: any) => ({
      title: r.title,
      url: r.url,
      snippet: r.description,
      source: 'web' as const,
    }));
  }
}