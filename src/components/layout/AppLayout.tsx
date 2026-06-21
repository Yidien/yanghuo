import { useState, useEffect } from 'react';
import { useSparkStore } from '../../stores/sparkStore';
import { SparkList } from '../spark/SparkList';
import { RelateModal } from '../spark/RelateModal';
import { SettingsPage } from '../settings/SettingsPage';
import { DiscussionView } from '../discussion/DiscussionView';

type View = 'home' | 'settings';

const RELATION_LABELS: Record<string, string> = {
  derived_from: '衍生自',
  related_to: '相关于',
  contrasts_with: '对比于',
  narrative_cause: '叙事因果',
  character_relation: '角色关系',
  setting_dependency: '设定依赖',
};

export function AppLayout() {
  const { currentSpark, selectSpark, loadSparks, loadRelations, relations, getRelationsForSpark, removeRelation, sparks } = useSparkStore();
  const [view, setView] = useState<View>('home');
  const [showRelateModal, setShowRelateModal] = useState(false);

  useEffect(() => {
    loadSparks();
    loadRelations();
  }, [loadSparks, loadRelations]);

  const currentRelations = currentSpark ? getRelationsForSpark(currentSpark.id) : [];

  const getSparkTitle = (id: string) => sparks.find(s => s.id === id)?.title || '未知火花';

  return (
    <div className="flex h-screen bg-warm-50">
      {/* 侧边栏 */}
      <aside className="w-80 border-r border-warm-200 bg-warm-50 flex flex-col shrink-0">
        <div className="p-4 border-b border-warm-200 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-warm-900 tracking-tight">🔥 养火</h1>
            <p className="text-xs text-warm-500 mt-0.5">捕捉念头，养大火</p>
          </div>
          <button
            onClick={() => setView(view === 'settings' ? 'home' : 'settings')}
            className="p-2 rounded-lg hover:bg-warm-100 text-warm-500 transition-colors"
            title="设置"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-hidden">
          <SparkList onSelectSpark={(id) => { selectSpark(id); setView('home'); }} />
        </div>
      </aside>

      {/* 主区域 */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {view === 'settings' ? (
          <div className="flex-1 overflow-y-auto">
            <SettingsPage />
          </div>
        ) : currentSpark ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Spark header with relation button */}
            <div className="p-4 border-b border-warm-200 bg-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-semibold text-warm-900">{currentSpark.title}</h2>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  currentSpark.type === 'knowledge' ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600'
                }`}>
                  {currentSpark.type === 'knowledge' ? '知识' : '创意'}
                </span>
              </div>
              <button
                onClick={() => setShowRelateModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-warm-600 hover:bg-warm-100 rounded-lg transition-colors border border-warm-200"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="12" x2="6" y2="12"/><line x1="12" y1="18" x2="12" y2="6"/>
                </svg>
                关联
              </button>
            </div>

            {/* Relations list */}
            {currentRelations.length > 0 && (
              <div className="px-4 py-2 border-b border-warm-100 bg-warm-50 shrink-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-warm-500 shrink-0">关联：</span>
                  {currentRelations.map(rel => {
                    const otherId = rel.fromSparkId === currentSpark.id ? rel.toSparkId : rel.fromSparkId;
                    const direction = rel.fromSparkId === currentSpark.id ? '→' : '←';
                    return (
                      <span key={rel.id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-warm-200 rounded-full text-xs">
                        <span className="text-warm-400">{RELATION_LABELS[rel.relationType] || rel.relationType}</span>
                        <span className="text-warm-400">{direction}</span>
                        <button
                          onClick={() => selectSpark(otherId)}
                          className="text-accent hover:underline font-medium"
                        >
                          {getSparkTitle(otherId)}
                        </button>
                        <button
                          onClick={() => removeRelation(rel.id)}
                          className="ml-0.5 text-warm-400 hover:text-red-500 transition-colors"
                          title="删除关联"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                          </svg>
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Discussion view */}
            <div className="flex-1 overflow-hidden">
              <DiscussionView />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-6xl mb-4">🔥</p>
              <h2 className="text-xl font-medium text-warm-700">选择一个火花</h2>
              <p className="text-warm-400 mt-2">或创建一个新的想法</p>
            </div>
          </div>
        )}
      </main>

      {/* Relate modal */}
      {showRelateModal && currentSpark && (
        <RelateModal
          sparkId={currentSpark.id}
          onClose={() => setShowRelateModal(false)}
        />
      )}
    </div>
  );
}