import { createHighlighterCore, createJavaScriptRegexEngine } from 'react-shiki/core';

let highlighterPromise: ReturnType<typeof createHighlighterCore> | null = null;

export function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighterCore({
      themes: ['github-dark', 'github-light'],
      langs: [
        'javascript',
        'typescript',
        'tsx',
        'jsx',
        'python',
        'bash',
        'json',
        'css',
        'html',
        'sql',
        'yaml',
        'markdown',
        'text',
      ],
      engine: createJavaScriptRegexEngine(),
    });
  }
  return highlighterPromise;
}
