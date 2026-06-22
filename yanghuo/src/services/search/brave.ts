import type { SearchResult } from '../../types';

export async function searchBrave(query: string, apiKey: string): Promise<SearchResult[]> {
  if (!apiKey) return [];
  try {
    const response = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`,
      { headers: { 'X-Subscription-Token': apiKey } },
    );
    if (!response.ok) return [];
    const data = await response.json();
    return (data.web?.results || []).map((r: any) => ({
      title: r.title,
      url: r.url,
      snippet: r.description || '',
      source: 'web' as const,
    }));
  } catch (e) {
    console.warn('Brave search failed:', e);
    return [];
  }
}
