import { useState } from 'react';
import type { ArchiveResult } from '../../types';
import { useDiscussionStore } from '../../stores/discussionStore';

interface ArchiveButtonProps {
  discussionId: string;
  messageCount: number;
}

export function ArchiveButton({ discussionId, messageCount }: ArchiveButtonProps) {
  const archiveDiscussion = useDiscussionStore(s => s.archiveDiscussion);
  const [archiving, setArchiving] = useState(false);
  const [result, setResult] = useState<ArchiveResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  if (messageCount === 0) return null;

  const handleArchive = async () => {
    setArchiving(true);
    setError(null);
    try {
      const res = await archiveDiscussion(discussionId);
      if (res) {
        setResult(res);
        setShowPreview(true);
      } else {
        setError('归档失败：无对话内容');
      }
    } catch (e) {
      setError((e as Error).message || '归档失败');
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={handleArchive}
        disabled={archiving}
        className="px-2.5 py-1 rounded-full text-xs font-medium transition-colors bg-orange-500/15 text-orange-400 border border-orange-500/30 hover:bg-orange-500/25 disabled:opacity-50"
        title="归档对话核心知识点"
      >
        {archiving ? (
          <span className="flex items-center gap-1">
            <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            归档中...
          </span>
        ) : (
          '归档'
        )}
      </button>

      {/* Error toast */}
      {error && (
        <div className="absolute top-full right-0 mt-2 px-3 py-2 bg-red-500/15 border border-red-500/30 rounded-lg text-xs text-red-400 z-20 whitespace-nowrap"
          onClick={() => setError(null)}>
          {error}
        </div>
      )}

      {/* Result preview modal */}
      {showPreview && result && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={(e) => { if (e.target === e.currentTarget) setShowPreview(false); }}>
          <div className="bg-warm-800 border border-orange-500/30 rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-orange-400">归档完成</h3>
              <button
                onClick={() => setShowPreview(false)}
                className="text-zinc-500 hover:text-zinc-300 text-xl leading-none"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <span className="text-zinc-500 text-xs">标题</span>
                <p className="text-zinc-100 font-medium mt-0.5">{result.title}</p>
              </div>

              <div>
                <span className="text-zinc-500 text-xs">摘要</span>
                <p className="text-zinc-300 mt-0.5 leading-relaxed">{result.summary}</p>
              </div>

              {result.keyPoints.length > 0 && (
                <div>
                  <span className="text-zinc-500 text-xs">关键点</span>
                  <ul className="mt-1 space-y-1">
                    {result.keyPoints.map((kp, i) => (
                      <li key={i} className="text-zinc-400 flex gap-2">
                        <span className="text-orange-500 shrink-0">{i + 1}.</span>
                        <span>{kp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.sources.length > 0 && (
                <div>
                  <span className="text-zinc-500 text-xs">来源</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {result.sources.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 bg-zinc-700 rounded-full text-xs text-zinc-300">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setShowPreview(false)}
              className="mt-5 w-full py-2 bg-orange-500 text-white rounded-xl text-sm font-medium hover:bg-orange-400 transition-colors"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
