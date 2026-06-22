import { useState, useMemo } from 'react';
import type { Spark, RelationType } from '../../types';
import { useSparkStore } from '../../stores/sparkStore';

const KNOWLEDGE_RELATIONS: { value: RelationType; label: string; description: string }[] = [
  { value: 'derived_from', label: '衍生自', description: '这个想法从另一个火花发展而来' },
  { value: 'related_to', label: '相关于', description: '两个火花有概念上的关联' },
  { value: 'contrasts_with', label: '对比于', description: '两个火花有对比或对立关系' },
];

const CREATIVE_RELATIONS: { value: RelationType; label: string; description: string }[] = [
  { value: 'narrative_cause', label: '叙事因果', description: '一个事件导致另一个事件' },
  { value: 'character_relation', label: '角色关系', description: '角色之间的关联' },
  { value: 'setting_dependency', label: '设定依赖', description: '一个设定依赖于另一个设定' },
];

interface RelateModalProps {
  sparkId: string;
  onClose: () => void;
}

export function RelateModal({ sparkId, onClose }: RelateModalProps) {
  const { sparks, addRelation, getRelationsForSpark } = useSparkStore();
  const [searchText, setSearchText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [relationType, setRelationType] = useState<RelationType | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const currentSpark = sparks.find(s => s.id === sparkId);
  const existingRelations = getRelationsForSpark(sparkId);
  const relatedIds = new Set(existingRelations.flatMap(r => [r.fromSparkId, r.toSparkId]));

  const availableSparks = useMemo(() => {
    return sparks.filter(s => {
      if (s.id === sparkId) return false;
      if (relatedIds.has(s.id)) return false;
      if (searchText) {
        const q = searchText.toLowerCase();
        return s.title.toLowerCase().includes(q) || s.tags.some(t => t.toLowerCase().includes(q));
      }
      return true;
    });
  }, [sparks, sparkId, relatedIds, searchText]);

  const relationOptions = currentSpark?.type === 'creative' ? CREATIVE_RELATIONS : KNOWLEDGE_RELATIONS;

  const handleSubmit = async () => {
    if (!selectedId || !relationType) return;
    setSubmitting(true);
    try {
      await addRelation(sparkId, selectedId, relationType);
      onClose();
    } catch (e) {
      console.error('Failed to add relation:', e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-zinc-900 rounded-xl border border-zinc-700 shadow-lg w-full max-w-md mx-4 max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-700 flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-100">关联火花</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-500 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-zinc-800">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="搜索火花..."
            className="bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-lg focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 w-full px-3 py-2 text-sm"
          />
        </div>

        {/* Spark list */}
        <div className="flex-1 overflow-y-auto p-2">
          {availableSparks.length === 0 ? (
            <p className="text-center text-zinc-500 text-sm py-8">
              {searchText ? '没有匹配的火花' : '没有可关联的火花'}
            </p>
          ) : (
            availableSparks.map(spark => (
              <button
                key={spark.id}
                onClick={() => setSelectedId(selectedId === spark.id ? null : spark.id)}
                className={`w-full text-left p-3 rounded-lg mb-1 transition-colors ${
                  selectedId === spark.id
                    ? 'bg-orange-500/10 border border-orange-500/30'
                    : 'hover:bg-zinc-800 border border-transparent'
                }`}
              >
                <p className="text-sm font-medium text-zinc-100 truncate">{spark.title}</p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {spark.type === 'knowledge' ? '知识' : '创意'} · {spark.tags.slice(0, 3).join(', ') || '无标签'}
                </p>
              </button>
            ))
          )}
        </div>

        {/* Relation type selector */}
        {selectedId && (
          <div className="p-3 border-t border-zinc-700">
            <p className="text-xs font-medium text-zinc-400 mb-2">选择关联类型</p>
            <div className="space-y-1">
              {relationOptions.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setRelationType(opt.value)}
                  className={`w-full text-left p-2 rounded-lg text-sm transition-colors ${
                    relationType === opt.value
                      ? 'bg-orange-500/10 border border-orange-500/30'
                      : 'hover:bg-zinc-800 border border-transparent'
                  }`}
                >
                  <span className="font-medium text-zinc-100">{opt.label}</span>
                  <span className="text-zinc-500 ml-2">{opt.description}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="p-3 border-t border-zinc-700 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-zinc-400 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={!selectedId || !relationType || submitting}
            className="px-4 py-2 text-sm font-medium bg-orange-500 text-white rounded-lg hover:bg-orange-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? '创建中...' : '创建关联'}
          </button>
        </div>
      </div>
    </div>
  );
}
