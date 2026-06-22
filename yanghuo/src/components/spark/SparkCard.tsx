import { useState } from 'react';
import type { Spark, SparkType } from '../../types';
import { SparkStatusBadge, SparkTypeBadge } from './SparkStatusBadge';

function highlightText(text: string, query: string): string | React.ReactNode {
  if (!query) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    regex.test(part)
      ? <mark key={i} className="bg-orange-500/20 text-orange-400 rounded px-0.5">{part}</mark>
      : part
  );
}

interface SparkCardProps {
  spark: Spark;
  onClick: (id: string) => void;
  onDelete?: (id: string) => void;
  searchQuery?: string;
}

export function SparkCard({ spark, onClick, onDelete, searchQuery }: SparkCardProps) {
  const [showConfirm, setShowConfirm] = useState(false);

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowConfirm(true);
  };

  const handleConfirmDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) onDelete(spark.id);
    setShowConfirm(false);
  };

  return (
    <>
      <div
        className="p-4 bg-zinc-900 border-b border-zinc-700 hover:border-l-2 hover:border-l-orange-500 hover:bg-zinc-950 cursor-pointer transition-colors group"
        onClick={() => onClick(spark.id)}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-zinc-100 truncate">
              {searchQuery ? highlightText(spark.title, searchQuery) : spark.title}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <SparkTypeBadge type={spark.type} />
            <SparkStatusBadge status={spark.status} />
            {onDelete && (
              <button
                onClick={handleDelete}
                className="w-5 h-5 flex items-center justify-center rounded opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-all"
                title="删除火花"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
          <span>{new Date(spark.createdAt).toLocaleDateString()}</span>
          {spark.tags.length > 0 && (
            <div className="flex gap-1">
              {spark.tags.slice(0, 3).map(tag => (
                <span key={tag} className="px-1.5 py-0.5 bg-zinc-800 rounded text-zinc-300">
                  {searchQuery ? highlightText(tag, searchQuery) : tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delete confirmation modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={(e) => { e.stopPropagation(); setShowConfirm(false); }}>
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 max-w-sm w-full mx-4 animate-fade-in"
            onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-zinc-100 mb-2">确认删除</h3>
            <p className="text-sm text-zinc-400 mb-1">
              确定要删除 <span className="text-orange-400 font-medium">{spark.title}</span> 吗？
            </p>
            <p className="text-xs text-zinc-500 mb-5">
              删除后可在 30 天内恢复，之后将被永久清除
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={(e) => { e.stopPropagation(); setShowConfirm(false); }}
                className="px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 rounded-lg transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-medium bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 rounded-lg transition-colors"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface QuickInputProps {
  onSubmit: (title: string, type: SparkType) => void;
}

export function QuickInput({ onSubmit }: QuickInputProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<SparkType>('knowledge');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit(title.trim(), type);
    setTitle('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="记录一个想法..."
        className="w-full px-3 py-2 border border-zinc-700 rounded-lg focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none text-sm bg-zinc-800 text-zinc-100 placeholder-zinc-500"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setType('knowledge')}
          className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            type === 'knowledge' ? 'bg-blue-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          知识
        </button>
        <button
          type="button"
          onClick={() => setType('creative')}
          className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            type === 'creative' ? 'bg-purple-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          创意
        </button>
        <button
          type="submit"
          className="px-4 py-1.5 bg-orange-500 text-white rounded-lg text-xs font-medium hover:bg-orange-400 transition-colors shrink-0"
        >
          创建
        </button>
      </div>
    </form>
  );
}
