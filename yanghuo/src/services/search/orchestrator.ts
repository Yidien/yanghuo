import type { DepthLevel, SearchResult, SparkType } from '../../types';
import { useSettingsStore } from '../../stores/settingsStore';
import { searchTavily } from './tavily';
import { searchBrave } from './brave';
import { searchWikipedia } from './wikipedia';
import { searchBaiduBaike } from './baiduBaike';
import { searchSemanticScholar } from './semanticScholar';
import { searchAlphaXiv } from './alphaXiv';
import { searchArxiv } from './arxiv';
import { searchOpenAlex } from './openAlex';
import { searchCORE } from './core';
import { searchStackExchange } from './stackExchange';
import { searchHackerNews } from './hackerNews';
import { searchReddit } from './reddit';
import { searchGitHub } from './github';

type SourceType = SearchResult['source'];

interface TimedResult {
  results: SearchResult[];
  source: string;
  sourceType: SourceType;
  ok: boolean;
}

const TIMEOUT_MS = 3000;

const SOURCE_WEIGHTS: Record<SourceType, number> = {
  paper: 1.2,
  knowledge: 1.1,
  web: 1.0,
  community: 0.9,
  code: 0.8,
  compute: 0.7,
};

function scoreResult(query: string, result: SearchResult): number {
  const q = query.toLowerCase();
  const words = q.split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return SOURCE_WEIGHTS[result.source] || 1.0;
  const title = result.title.toLowerCase();
  const snippet = result.snippet.toLowerCase();
  let score = 0;
  for (const word of words) {
    if (title.includes(word)) score += 3;
    if (snippet.includes(word)) score += 1;
  }
  score *= SOURCE_WEIGHTS[result.source] || 1.0;
  return score;
}

async function runWithTimeout(
  fn: () => Promise<SearchResult[]>,
  source: string,
  sourceType: SourceType,
): Promise<TimedResult> {
  try {
    const result = await Promise.race([
      fn(),
      new Promise<SearchResult[]>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)
      ),
    ]);
    return { results: result, source, sourceType, ok: true };
  } catch {
    return { results: [], source, sourceType, ok: false };
  }
}

export async function orchestrateSearch(
  query: string,
  depth: DepthLevel,
  enabledSources?: Set<SourceType>,
  sparkType?: SparkType,
): Promise<{
  allResults: SearchResult[];
  contextText: string;
}> {
  const settings = useSettingsStore.getState().settings;
  const tasks: Promise<TimedResult>[] = [];
  const isCreative = sparkType === 'creative';

  const isEnabled = (type: SourceType) => !enabledSources || enabledSources.has(type);

  const add = (fn: () => Promise<SearchResult[]>, source: string, sourceType: SourceType) => {
    if (!isEnabled(sourceType)) return;
    tasks.push(runWithTimeout(fn, source, sourceType));
  };

  // Common sources for both tracks
  if (settings.tavilyApiKey) {
    add(() => searchTavily(query, settings.tavilyApiKey), 'Tavily', 'web');
  }
  if (settings.braveApiKey) {
    add(() => searchBrave(query, settings.braveApiKey), 'Brave', 'web');
  }
  add(() => searchWikipedia(query), 'Wikipedia', 'knowledge');
  add(() => searchBaiduBaike(query), '百度百科', 'knowledge');
  add(() => searchStackExchange(query), 'StackExchange', 'community');

  if (isCreative) {
    // Creative track: lean toward community/web/code, skip academic papers
    add(() => searchHackerNews(query), 'HackerNews', 'community');
    add(() => searchReddit(query), 'Reddit', 'community');
    add(() => searchGitHub(query), 'GitHub', 'code');
  } else {
    // Knowledge track: add papers at textbook/research depth
    if (depth === 'textbook' || depth === 'research') {
      add(() => searchSemanticScholar(query), 'SemanticScholar', 'paper');
      add(() => searchAlphaXiv(query), 'alphaXiv', 'paper');
      add(() => searchGitHub(query), 'GitHub', 'code');
    }

    if (depth === 'research') {
      add(() => searchArxiv(query), 'arXiv', 'paper');
      add(() => searchOpenAlex(query), 'OpenAlex', 'paper');
      add(() => searchCORE(query), 'CORE', 'paper');
      add(() => searchHackerNews(query), 'HackerNews', 'community');
      add(() => searchReddit(query), 'Reddit', 'community');
    }
  }

  // Run all searches in parallel
  const timedResults = await Promise.all(tasks);
  const allResults: SearchResult[] = [];
  let contextText = '';

  for (const tr of timedResults) {
    if (tr.results.length > 0) {
      allResults.push(...tr.results);
      contextText += `\n[${tr.source}] ${tr.results.length} results\n`;
      contextText += tr.results.map(r => `- ${r.title}: ${r.snippet.slice(0, 200)}`).join('\n') + '\n';
    }
  }

  // Sort by relevance score (keyword match × source weight)
  const scored = allResults.map(r => ({ result: r, score: scoreResult(query, r) }));
  scored.sort((a, b) => b.score - a.score);
  const sortedResults = scored.map(s => s.result);

  return { allResults: sortedResults, contextText };
}
