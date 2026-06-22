import type { SearchResult } from '../../types';

export async function searchAlphaXiv(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://api.alphaxiv.com/v2/papers?query=${encodeURIComponent(query)}&limit=5`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.papers || data.results || []).map((r: any) => ({
      title: r.title,
      url: r.url || `https://arxiv.org/abs/${r.id}`,
      snippet: r.abstract?.slice(0, 300) || r.summary || '',
      source: 'paper' as const,
    }));
  } catch (e) {
    console.warn('alphaXiv search failed:', e);
    return [];
  }
}
