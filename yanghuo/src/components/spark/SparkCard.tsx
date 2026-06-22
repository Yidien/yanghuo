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
  searchQuery?: string;
}

export function SparkCard({ spark, onClick, searchQuery }: SparkCardProps) {
  return (
    <div
      className="p-4 bg-zinc-900 border-b border-zinc-700 hover:border-l-2 hover:border-l-orange-500 hover:bg-zinc-950 cursor-pointer transition-colors"
      onClick={() => onClick(spark.id)}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold text-zinc-100 truncate">
          {highlightText(spark.title, searchQuery || '')}
        </h3>
        <div className="flex items-center gap-1.5 shrink-0">
          <SparkTypeBadge type={spark.type} />
          <SparkStatusBadge status={spark.status} />
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
        <span>{new Date(spark.createdAt).toLocaleDateString()}</span>
        {spark.tags.length > 0 && (
          <div className="flex gap-1">
            {spark.tags.slice(0, 3).map(tag => (
              <span key={tag} className="px-1.5 py-0.5 bg-zinc-800 rounded text-zinc-300">
                {highlightText(tag, searchQuery || '')}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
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