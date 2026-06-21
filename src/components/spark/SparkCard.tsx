import { useState } from 'react';
import type { Spark, SparkType } from '../../types';
import { SparkStatusBadge, SparkTypeBadge } from './SparkStatusBadge';

interface SparkCardProps {
  spark: Spark;
  onClick: (id: string) => void;
}

export function SparkCard({ spark, onClick }: SparkCardProps) {
  return (
    <div
      className="p-4 bg-white border-b border-warm-200 hover:border-l-2 hover:border-l-accent hover:bg-warm-50 cursor-pointer transition-colors"
      onClick={() => onClick(spark.id)}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold text-warm-900 truncate">{spark.title}</h3>
        <div className="flex items-center gap-1.5 shrink-0">
          <SparkTypeBadge type={spark.type} />
          <SparkStatusBadge status={spark.status} />
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-warm-500">
        <span>{new Date(spark.createdAt).toLocaleDateString()}</span>
        {spark.tags.length > 0 && (
          <div className="flex gap-1">
            {spark.tags.slice(0, 3).map(tag => (
              <span key={tag} className="px-1.5 py-0.5 bg-warm-100 rounded text-warm-600">#{tag}</span>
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
        className="w-full px-3 py-2 border border-warm-300 rounded-lg focus:ring-2 focus:ring-accent/30 focus:border-accent outline-none text-sm bg-white"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setType('knowledge')}
          className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            type === 'knowledge' ? 'bg-blue-500 text-white' : 'bg-warm-200 text-warm-600 hover:bg-warm-300'
          }`}
        >
          知识
        </button>
        <button
          type="button"
          onClick={() => setType('creative')}
          className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            type === 'creative' ? 'bg-purple-500 text-white' : 'bg-warm-200 text-warm-600 hover:bg-warm-300'
          }`}
        >
          创意
        </button>
        <button
          type="submit"
          className="px-4 py-1.5 bg-accent text-white rounded-lg text-xs font-medium hover:bg-accent-hover transition-colors shrink-0"
        >
          创建
        </button>
      </div>
    </form>
  );
}