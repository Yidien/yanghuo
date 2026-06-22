import type { SearchResult } from '../../types';

export async function searchArxiv(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=5&sortBy=relevance`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const text = await response.text();

    // Parse Atom XML
    const results: SearchResult[] = [];
    const entries = text.split('<entry>').slice(1);
    for (const entry of entries) {
      const titleMatch = entry.match(/<title[^>]*>([^<]+)<\/title>/);
      const idMatch = entry.match(/<id[^>]*>([^<]+)<\/id>/);
      const summaryMatch = entry.match(/<summary[^>]*>([^<]+)<\/summary>/);

      if (titleMatch) {
        results.push({
          title: titleMatch[1].trim(),
          url: idMatch?.[1]?.trim() || '',
          snippet: summaryMatch?.[1]?.trim().slice(0, 300) || '',
          source: 'paper',
        });
      }
    }
    return results;
  } catch (e) {
    console.warn('arXiv search failed:', e);
    return [];
  }
}
