import type { SearchResult } from '../../types';

export async function searchGitHub(query: string, apiKey?: string): Promise<SearchResult[]> {
  try {
    const headers: Record<string, string> = { 'Accept': 'application/vnd.github.v3+json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=5&sort=stars`;
    const response = await fetch(url, { headers });
    if (!response.ok) return [];
    const data = await response.json();
    return (data.items || []).map((r: any) => ({
      title: r.full_name,
      url: r.html_url,
      snippet: `${r.description || ''} (⭐${r.stargazers_count}, 🔀${r.forks_count})`,
      source: 'code' as const,
    }));
  } catch (e) {
    console.warn('GitHub search failed:', e);
    return [];
  }
}
