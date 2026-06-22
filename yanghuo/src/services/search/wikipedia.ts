import type { SearchResult } from '../../types';

export async function searchWikipedia(query: string): Promise<SearchResult[]> {
  try {
    // Search Wikipedia (English)
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*&srlimit=5`;
    const response = await fetch(searchUrl);
    if (!response.ok) return [];
    const data = await response.json();
    const results: SearchResult[] = [];

    for (const r of (data.query?.search || [])) {
      const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, '_'))}`;
      results.push({
        title: r.title,
        url: pageUrl,
        snippet: r.snippet?.replace(/<[^>]+>/g, '') || '',
        source: 'knowledge',
      });
    }

    // Also search Chinese Wikipedia
    try {
      const zhUrl = `https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*&srlimit=3`;
      const zhResp = await fetch(zhUrl);
      if (zhResp.ok) {
        const zhData = await zhResp.json();
        for (const r of (zhData.query?.search || [])) {
          results.push({
            title: `${r.title} (中文)`,
            url: `https://zh.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, '_'))}`,
            snippet: r.snippet?.replace(/<[^>]+>/g, '') || '',
            source: 'knowledge',
          });
        }
      }
    } catch { /* zh wiki failure non-blocking */ }

    return results;
  } catch (e) {
    console.warn('Wikipedia search failed:', e);
    return [];
  }
}
