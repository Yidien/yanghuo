import type { DepthLevel, SearchResult } from '../../types';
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
import { searchWolframAlpha } from './wolframAlpha';

type SearchFn = (query: string) => Promise<SearchResult[]>;
type KeyedSearchFn = (query: string, apiKey: string) => Promise<SearchResult[]>;

interface TimedResult {
  results: SearchResult[];
  source: string;
  ok: boolean;
}

const TIMEOUT_MS = 3000;

async function runWithTimeout(fn: () => Promise<SearchResult[]>, source: string): Promise<TimedResult> {
  try {
    const result = await Promise.race([
      fn(),
      new Promise<SearchResult[]>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)
      ),
    ]);
    return { results: result, source, ok: true };
  } catch (e) {
    return { results: [], source, ok: false };
  }
}

export async function orchestrateSearch(query: string, depth: DepthLevel): Promise<{
  allResults: SearchResult[];
  contextText: string;
}> {
  const settings = useSettingsStore.getState().settings;
  const tasks: Promise<TimedResult>[] = [];

  const add = (fn: () => Promise<SearchResult[]>, source: string) => {
    tasks.push(runWithTimeout(fn, source));
  };

  // ELI5 / 小白: simple, accessible sources
  if (settings.tavilyApiKey) {
    add(() => searchTavily(query, settings.tavilyApiKey), 'Tavily');
  }
  if (settings.braveApiKey) {
    add(() => searchBrave(query, settings.braveApiKey), 'Brave');
  }
  add(() => searchWikipedia(query), 'Wikipedia');
  add(() => searchBaiduBaike(query), '百度百科');
  add(() => searchStackExchange(query), 'StackExchange');

  // 教科书 / Textbook: adds papers
  if (depth === 'textbook' || depth === 'research') {
    add(() => searchSemanticScholar(query), 'SemanticScholar');
    add(() => searchAlphaXiv(query), 'alphaXiv');
    add(() => searchGitHub(query, settings.llmProvider === 'github' ? undefined : undefined), 'GitHub');
    if (settings.llmProvider) {
      // Wolfram only available with API key from settings for now
    }
  }

  // 研究 / Research: adds more academic + community sources
  if (depth === 'research') {
    add(() => searchArxiv(query), 'arXiv');
    add(() => searchOpenAlex(query), 'OpenAlex');
    add(() => searchCORE(query), 'CORE');
    add(() => searchHackerNews(query), 'HackerNews');
    add(() => searchReddit(query), 'Reddit');
    // WolframAlpha at research level too
    const wfaKey = settings.llmProvider; // placeholder — would need dedicated WFA key field
    if (wfaKey) {
      add(() => searchWolframAlpha(query, ''), 'WolframAlpha');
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

  return { allResults, contextText };
}
