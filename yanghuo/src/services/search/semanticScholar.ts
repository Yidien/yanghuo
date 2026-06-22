import type { SearchResult } from '../../types';

export async function searchSemanticScholar(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=5&fields=title,url,abstract,venue,year`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.data || []).map((r: any) => ({
      title: r.title,
      url: r.url || `https://www.semanticscholar.org/paper/${r.paperId}`,
      snippet: r.abstract?.slice(0, 300) || `${r.venue || ''} ${r.year || ''}`,
      source: 'paper' as const,
    }));
  } catch (e) {
    console.warn('Semantic Scholar search failed:', e);
    return [];
  }
}
