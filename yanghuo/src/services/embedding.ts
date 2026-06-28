import { useSettingsStore } from '../stores/settingsStore';

const EMBEDDING_ENDPOINTS: Record<string, string> = {
  deepseek: 'https://api.deepseek.com/v1/embeddings',
  openai: 'https://api.openai.com/v1/embeddings',
  ollama: 'http://localhost:11434/api/embeddings',
};

const EMBEDDING_MODELS: Record<string, string> = {
  deepseek: 'deepseek-embedding',
  openai: 'text-embedding-3-small',
  ollama: 'nomic-embed-text',
};

const MAX_RETRIES = 3;
const REQUEST_TIMEOUT_MS = 15000;
const MAX_INPUT_CHARS = 8000;

export function isEmbeddingAvailable(): boolean {
  const s = useSettingsStore.getState().settings;
  if (s.llmProvider === 'claude') return false;
  if (s.llmProvider === 'ollama') return true;
  const key = s.llmProvider === 'deepseek' ? s.deepseekApiKey : s.openaiApiKey;
  return !!key;
}

export interface EmbeddingResult {
  vector: number[];
  provider: string;
}

export async function generateEmbedding(text: string): Promise<EmbeddingResult | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const settings = useSettingsStore.getState().settings;
  const provider = settings.llmProvider;

  if (provider === 'claude') return null;

  const endpoint = EMBEDDING_ENDPOINTS[provider];
  const model = EMBEDDING_MODELS[provider];
  if (!endpoint || !model) return null;

  const apiKey = provider === 'deepseek'
    ? settings.deepseekApiKey
    : provider === 'openai'
      ? settings.openaiApiKey
      : '';

  if (provider !== 'ollama' && !apiKey) return null;

  const inputText = trimmed.slice(0, MAX_INPUT_CHARS);

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      let response: Response;

      if (provider === 'ollama') {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, prompt: inputText }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      } else {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
          },
          body: JSON.stringify({ model, input: inputText }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      }

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Embedding API ${response.status}: ${errText.slice(0, 200)}`);
      }

      const data = await response.json();
      const embedding = provider === 'ollama' ? data.embedding : data.data?.[0]?.embedding;
      if (Array.isArray(embedding) && embedding.length > 0) {
        return { vector: embedding, provider };
      }
      throw new Error('Invalid embedding response shape');
    } catch (e) {
      lastError = e as Error;
      if (attempt < MAX_RETRIES - 1) {
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }

  console.warn(`Embedding generation failed after ${MAX_RETRIES} retries:`, lastError?.message);
  return null;
}

export async function generateEmbeddingForSpark(
  title: string,
  tags: string[],
): Promise<EmbeddingResult | null> {
  const text = tags.length > 0 ? `${title}\n${tags.join(' ')}` : title;
  return generateEmbedding(text);
}

export function getCurrentEmbeddingProvider(): string {
  return useSettingsStore.getState().settings.llmProvider;
}
