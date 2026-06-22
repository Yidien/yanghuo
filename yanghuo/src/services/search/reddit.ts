import type { SearchResult } from '../../types';

export async function searchReddit(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&limit=5&sort=relevance`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.data?.children || []).map((c: any) => {
      const r = c.data;
      return {
        title: r.title,
        url: `https://reddit.com${r.permalink}`,
        snippet: r.selftext?.slice(0, 300) || `r/${r.subreddit} — ${r.score} upvotes`,
        source: 'community' as const,
      };
    });
  } catch (e) {
    console.warn('Reddit search failed:', e);
    return [];
  }
}
