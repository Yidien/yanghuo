import type { SearchResult } from '../../types';

export async function searchOpenAlex(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per_page=5`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.results || []).map((r: any) => ({
      title: r.title,
      url: r.doi ? `https://doi.org/${r.doi}` : (r.primary_location?.landing_page_url || r.id),
      snippet: (r.abstract_inverted_index
        ? 'Abstract available' // OpenAlex returns inverted index format
        : '') || `${r.publication_date || ''} ${r.primary_location?.source?.display_name || ''}`,
      source: 'paper' as const,
    }));
  } catch (e) {
    console.warn('OpenAlex search failed:', e);
    return [];
  }
}
