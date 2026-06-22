import type { SearchResult } from '../../types';

export async function searchBaiduBaike(query: string): Promise<SearchResult[]> {
  try {
    // Baidu Baike search via public API
    const url = `https://baike.baidu.com/api/search?word=${encodeURIComponent(query)}&pn=0&rn=5`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.list || []).map((item: any) => ({
      title: item.name || item.title,
      url: `https://baike.baidu.com/item/${encodeURIComponent(item.name || item.title)}`,
      snippet: item.des || '',
      source: 'knowledge' as const,
    }));
  } catch (e) {
    console.warn('Baidu Baike search failed:', e);
    return [];
  }
}
