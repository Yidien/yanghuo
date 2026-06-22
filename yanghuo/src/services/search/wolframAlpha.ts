import type { SearchResult } from '../../types';

export async function searchWolframAlpha(query: string, apiKey: string): Promise<SearchResult[]> {
  if (!apiKey) return [];
  try {
    const url = `https://api.wolframalpha.com/v2/query?input=${encodeURIComponent(query)}&appid=${apiKey}&output=json&format=plaintext&includepodid=Result`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    const pods = data.queryresult?.pods || [];
    const results: SearchResult[] = [];
    for (const pod of pods) {
      for (const sub of (pod.subpods || [])) {
        if (sub.plaintext) {
          results.push({
            title: pod.title || '计算',
            url: `https://www.wolframalpha.com/input?i=${encodeURIComponent(query)}`,
            snippet: sub.plaintext.slice(0, 500),
            source: 'compute',
          });
        }
      }
    }
    return results.slice(0, 3);
  } catch (e) {
    console.warn('WolframAlpha search failed:', e);
    return [];
  }
}
