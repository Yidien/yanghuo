import type { SearchResult } from '../../types';

export async function searchHackerNews(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=5&tags=story`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.hits || []).map((r: any) => ({
      title: r.title,
      url: r.url || `https://news.ycombinator.com/item?id=${r.objectID}`,
      snippet: r.points ? `${r.points} points | ${r.num_comments || 0} comments${r.story_text ? ' — ' + r.story_text.slice(0, 200) : ''}` : '',
      source: 'community' as const,
    }));
  } catch (e) {
    console.warn('HackerNews search failed:', e);
    return [];
  }
}
