import type { SearchResult } from '../../types';

export async function searchCORE(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://api.core.ac.uk/v3/search/works?q=${encodeURIComponent(query)}&limit=5`;
    const response = await fetch(url, {
      headers: { 'Authorization': 'Bearer n8b7q3r2a1' } // CORE demo key
    });
    if (!response.ok) return [];
    const data = await response.json();
    return (data.results || []).map((r: any) => ({
      title: r.title,
      url: r.downloadUrl || r.links?.[0]?.url || `https://core.ac.uk/works/${r.id}`,
      snippet: r.abstract?.slice(0, 300) || r.description || '',
      source: 'paper' as const,
    }));
  } catch (e) {
    console.warn('CORE search failed:', e);
    return [];
  }
}
