import type { SearchResult } from '../../types';

export async function searchTavily(query: string, apiKey: string): Promise<SearchResult[]> {
  if (!apiKey) return [];
  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: apiKey, query, search_depth: 'basic', max_results: 5 }),
    });
    if (!response.ok) return [];
    const data = await response.json();
    return (data.results || []).map((r: any) => ({
      title: r.title,
      url: r.url,
      snippet: r.content || r.snippet || '',
      source: 'web' as const,
    }));
  } catch (e) {
    console.warn('Tavily search failed:', e);
    return [];
  }
}
