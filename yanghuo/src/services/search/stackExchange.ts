import type { SearchResult } from '../../types';

export async function searchStackExchange(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://api.stackexchange.com/2.3/search?order=desc&sort=relevance&intitle=${encodeURIComponent(query)}&site=stackoverflow&filter=withbody&pagesize=5`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.items || []).map((r: any) => ({
      title: r.title,
      url: r.link,
      snippet: r.body_markdown ? r.body_markdown.slice(0, 300).replace(/<[^>]+>/g, '') : '',
      source: 'community' as const,
    }));
  } catch (e) {
    console.warn('StackExchange search failed:', e);
    return [];
  }
}
