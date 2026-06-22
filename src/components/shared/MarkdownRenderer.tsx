import { useState, useEffect, useMemo } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getHighlighter } from '../../services/highlighter';

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [html, setHtml] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    getHighlighter().then((highlighter) => {
      if (cancelled) return;
      const result = highlighter.codeToHtml(code.trim(), {
        lang: lang || 'text',
        theme: 'github-dark',
      });
      if (!cancelled) setHtml(result);
    });
    return () => { cancelled = true; };
  }, [code, lang]);

  if (!html) {
    return (
      <pre className="my-3 rounded-lg bg-zinc-800 p-4 overflow-x-auto">
        <code className="text-sm text-zinc-300 font-mono">{code}</code>
      </pre>
    );
  }

  return (
    <div
      className="my-3 [&_pre]:rounded-lg [&_pre]:p-4 [&_pre]:overflow-x-auto [&_code]:text-sm [&_code]:font-mono"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function InlineCode({ children }: { children?: React.ReactNode }) {
  return (
    <code className="px-1.5 py-0.5 rounded bg-zinc-700 text-zinc-200 text-sm font-mono">
      {children}
    </code>
  );
}

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const components = useMemo(() => ({
    code({ className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || '');
      const code = String(children).replace(/\n$/, '');

      // Inline code (no language class)
      if (!match) {
        return <InlineCode>{code}</InlineCode>;
      }

      // Code block with language
      return <CodeBlock code={code} lang={match[1]} />;
    },
    // Style other markdown elements
    p: ({ children }: any) => <p className="my-2 leading-relaxed">{children}</p>,
    ul: ({ children }: any) => <ul className="my-2 pl-5 list-disc space-y-1">{children}</ul>,
    ol: ({ children }: any) => <ol className="my-2 pl-5 list-decimal space-y-1">{children}</ol>,
    li: ({ children }: any) => <li className="text-sm">{children}</li>,
    h1: ({ children }: any) => <h1 className="text-lg font-bold mt-4 mb-2">{children}</h1>,
    h2: ({ children }: any) => <h2 className="text-base font-bold mt-3 mb-1.5">{children}</h2>,
    h3: ({ children }: any) => <h3 className="text-sm font-semibold mt-3 mb-1">{children}</h3>,
    blockquote: ({ children }: any) => (
      <blockquote className="border-l-3 border-orange-500 pl-3 my-2 text-zinc-400 italic">
        {children}
      </blockquote>
    ),
    a: ({ href, children }: any) => (
      <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
        {children}
      </a>
    ),
    table: ({ children }: any) => (
      <div className="overflow-x-auto my-3">
        <table className="min-w-full border-collapse border border-zinc-700 text-sm">{children}</table>
      </div>
    ),
    th: ({ children }: any) => (
      <th className="border border-zinc-700 px-3 py-1.5 bg-zinc-800 font-semibold text-left">{children}</th>
    ),
    td: ({ children }: any) => (
      <td className="border border-zinc-700 px-3 py-1.5">{children}</td>
    ),
    hr: () => <hr className="my-4 border-zinc-700" />,
  }), []);

  return (
    <Markdown remarkPlugins={[remarkGfm]} components={components}>
      {content}
    </Markdown>
  );
}
