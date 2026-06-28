import { useState, useEffect, useCallback, useRef } from 'react';
import type { ContentCard } from '../../types';
import { useSparkStore } from '../../stores/sparkStore';
import { useDiscussionStore } from '../../stores/discussionStore';
import { DiscussionView } from '../discussion/DiscussionView';
import { NoteEditor } from '../notes/NoteEditor';
import { MarkdownRenderer } from '../shared/MarkdownRenderer';
import { executeSQL, querySQL, generateId, now } from '../../db/client';

const STATUS_LABELS: Record<string, string> = {
  ember: '余烬',
  small_fire: '小火',
  bonfire: '篝火',
};

const SOURCE_LABELS: Record<string, string> = {
  web: '网页',
  paper: '论文',
  knowledge: '百科',
  community: '社区',
  code: '代码',
  compute: '计算',
  discussion_archive: '对话归档',
  manual: '笔记',
};

export function SparkDetail() {
  const { currentSpark } = useSparkStore();
  const {
    discussions, currentDiscussion, loadDiscussions,
    createDiscussion, selectDiscussion,
  } = useDiscussionStore();
  const streaming = useDiscussionStore(s => s.streaming);
  const [noteHtml, setNoteHtml] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [references, setReferences] = useState<ContentCard[]>([]);
  const [activeTab, setActiveTab] = useState<'discussions' | 'notes' | 'references'>('discussions');
  const [creatingDiscussion, setCreatingDiscussion] = useState(false);
  const [selectedRef, setSelectedRef] = useState<ContentCard | null>(null);
  const prevStreamingRef = useRef(false);

  const loadReferences = useCallback(async () => {
    if (!currentSpark) return;
    try {
      const rows = await querySQL<any>(
        'SELECT * FROM content_cards WHERE spark_id = ? ORDER BY created_at DESC',
        [currentSpark.id]
      );
      setReferences(rows.map(row => ({
        id: row.id,
        sparkId: row.spark_id,
        title: row.title,
        summary: row.summary || '',
        content: row.content,
        sourceType: row.source_type,
        sourceUrl: row.source_url,
        depthLevel: row.depth_level || undefined,
        createdAt: row.created_at,
      })) as ContentCard[]);
    } catch (e) {
      console.error('Failed to load references:', e);
    }
  }, [currentSpark?.id]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- loaders are async, setState happens after await */
    if (currentSpark) {
      loadReferences();
      loadDiscussions(currentSpark.id);
    }
    setNoteHtml('');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [currentSpark?.id, loadReferences, loadDiscussions]);

  // Refresh references when a streaming response completes (new content cards persisted)
  useEffect(() => {
    if (prevStreamingRef.current && !streaming && currentSpark) {
      loadReferences();
    }
    prevStreamingRef.current = streaming;
  }, [streaming, currentSpark, loadReferences]);

  // Refresh references when any discussion gets archived (archive creates a content_card)
  const archivedCount = discussions.filter(d => d.archived).length;
  useEffect(() => {
    if (currentSpark) {
      loadReferences();
    }
  }, [archivedCount, currentSpark, loadReferences]);

  if (!currentSpark) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <p className="text-6xl mb-4">🔥</p>
          <h2 className="text-xl font-medium text-zinc-200">选择一个火花</h2>
          <p className="text-zinc-500 mt-2">或创建一个新的想法</p>
        </div>
      </div>
    );
  }

  const handleNoteSave = async () => {
    if (!noteHtml.trim() || !currentSpark) return;
    setNoteSaving(true);
    try {
      const id = `note-${Date.now()}`;
      const plainText = noteHtml.replace(/<[^>]+>/g, '').trim();
      await executeSQL(
        'INSERT INTO content_cards (id, spark_id, title, summary, content, source_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, currentSpark.id, plainText.slice(0, 50), plainText.slice(0, 150), noteHtml, 'manual', now()]
      );
      setNoteHtml('');
      await loadReferences();
      useSparkStore.getState().updateSparkStatus(currentSpark.id);
    } catch (e) {
      console.error('Failed to save note:', e);
    } finally {
      setNoteSaving(false);
    }
  };

  const handleNewDiscussion = async () => {
    setCreatingDiscussion(true);
    try {
      await createDiscussion(currentSpark.id, `对话 ${discussions.length + 1}`);
    } catch { /* handled in store */ }
    finally { setCreatingDiscussion(false); }
  };

  const handleExport = async () => {
    if (!currentSpark) return;
    try {
      // Load relations
      const rels = await querySQL<any>(
        'SELECT * FROM spark_relations WHERE from_spark_id = ? OR to_spark_id = ?',
        [currentSpark.id, currentSpark.id]
      );
      // Load content cards
      const cards = await querySQL<any>(
        'SELECT * FROM content_cards WHERE spark_id = ?',
        [currentSpark.id]
      );
      // Load discussions
      const discs = await querySQL<any>(
        'SELECT * FROM discussions WHERE spark_id = ?',
        [currentSpark.id]
      );

      const exportData = {
        exportedAt: new Date().toISOString(),
        spark: currentSpark,
        relations: rels,
        contentCards: cards,
        discussions: discs,
      };

      const json = JSON.stringify(exportData, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `yanghuo-${currentSpark.title.replace(/[/\\?%*:|"<>]/g, '_')}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export failed:', e);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Header — fixed top, pinned above all content */}
      <div
        className="fixed top-0 h-[64px] px-4 border-b border-zinc-700 bg-zinc-950 z-40 flex items-center justify-between overflow-hidden"
        style={{ left: '320px', right: 0 }}
      >
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-zinc-100">{currentSpark.title}</h2>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
            currentSpark.type === 'knowledge' ? 'bg-blue-500/15 text-blue-400' : 'bg-purple-500/15 text-purple-400'
          }`}>
            {currentSpark.type === 'knowledge' ? '知识' : '创意'}
          </span>
          <span className="px-2 py-0.5 rounded-full text-xs text-zinc-400 bg-zinc-800">
            {STATUS_LABELS[currentSpark.status] || currentSpark.status}
          </span>
        </div>
        <button
          onClick={handleExport}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 rounded-lg transition-colors border border-zinc-700"
          title="导出火花数据"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          导出
        </button>
      </div>

      {/* Content area: two-column layout — fixed below header */}
      <div
        className="fixed top-[64px] bottom-0 flex overflow-hidden"
        style={{ left: '320px', right: 0 }}
      >
        {/* Left panel: discussions / notes / references */}
        <div className="w-96 border-r border-zinc-700 flex flex-col shrink-0 min-h-0 h-full">
          {/* Tab switcher */}
          <div className="flex border-b border-zinc-700 shrink-0">
            <button
              onClick={() => setActiveTab('discussions')}
              className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'discussions'
                  ? 'text-orange-400 border-b-2 border-orange-500 bg-orange-500/5'
                  : 'text-zinc-400 hover:text-zinc-300'
              }`}
            >
              讨论 ({discussions.length})
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'notes'
                  ? 'text-orange-400 border-b-2 border-orange-500 bg-orange-500/5'
                  : 'text-zinc-400 hover:text-zinc-300'
              }`}
            >
              笔记
            </button>
            <button
              onClick={() => setActiveTab('references')}
              className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'references'
                  ? 'text-orange-400 border-b-2 border-orange-500 bg-orange-500/5'
                  : 'text-zinc-400 hover:text-zinc-300'
              }`}
            >
              资料 ({references.length})
            </button>
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === 'discussions' ? (
              <div className="flex flex-col h-full">
                <div className="p-3 border-b border-zinc-800 shrink-0">
                  <button
                    onClick={handleNewDiscussion}
                    disabled={creatingDiscussion}
                    className="w-full py-2 rounded-lg text-sm font-medium bg-orange-500/15 text-orange-400 border border-orange-500/30 hover:bg-orange-500/25 disabled:opacity-50 transition-colors"
                  >
                    {creatingDiscussion ? '创建中...' : '+ 新对话'}
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto">
                  {discussions.length === 0 ? (
                    <div className="text-center text-zinc-500 py-8">
                      <p className="text-sm">暂无对话</p>
                      <p className="text-xs mt-1">创建一个新对话开始探索</p>
                    </div>
                  ) : (
                    discussions.map(disc => (
                      <button
                        key={disc.id}
                        onClick={() => selectDiscussion(disc.id)}
                        className={`w-full text-left px-4 py-3 border-b border-zinc-800 transition-colors ${
                          currentDiscussion?.id === disc.id
                            ? 'bg-orange-500/10 border-l-2 border-l-orange-500'
                            : 'hover:bg-zinc-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-sm font-medium ${
                            currentDiscussion?.id === disc.id ? 'text-orange-400' : 'text-zinc-200'
                          }`}>{disc.title}</span>
                          {disc.archived && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-orange-500/10 text-orange-400">
                              已归档
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 mt-1">
                          {disc.messages.length} 条消息 · {new Date(disc.updatedAt).toLocaleDateString('zh-CN')}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : activeTab === 'notes' ? (
              <div className="flex-1 flex flex-col">
                <NoteEditor
                  content={noteHtml}
                  onContentChange={setNoteHtml}
                  onSave={handleNoteSave}
                  saving={noteSaving}
                  placeholder="在这里写笔记..."
                />
              </div>
            ) : (
              <div className="p-4 space-y-3 overflow-y-auto h-full">
                {references.length === 0 ? (
                  <div className="text-center text-zinc-500 py-8">
                    <p className="text-sm">暂无参考资料</p>
                    <p className="text-xs mt-1">对话归档后会自动出现在这里</p>
                  </div>
                ) : (
                  references.map(ref => (
                    <button
                      key={ref.id}
                      onClick={() => setSelectedRef(ref)}
                      className="w-full text-left p-3 rounded-xl border border-zinc-700 bg-zinc-800/50 hover:border-orange-500/30 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          ref.sourceType === 'discussion_archive' ? 'bg-orange-500/10 text-orange-400' :
                          ref.sourceType === 'manual' ? 'bg-green-500/10 text-green-400' :
                          ref.sourceType === 'web' ? 'bg-blue-500/10 text-blue-400' :
                          ref.sourceType === 'paper' ? 'bg-purple-500/10 text-purple-400' :
                          ref.sourceType === 'community' ? 'bg-amber-500/10 text-amber-400' :
                          ref.sourceType === 'code' ? 'bg-zinc-500/10 text-zinc-400' :
                          ref.sourceType === 'compute' ? 'bg-orange-500/10 text-orange-400' :
                          'bg-zinc-500/10 text-zinc-400'
                        }`}>
                          {SOURCE_LABELS[ref.sourceType] || ref.sourceType}
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          {new Date(ref.createdAt).toLocaleDateString('zh-CN')}
                        </span>
                      </div>
                      <h4 className="text-sm font-medium text-zinc-200">{ref.title}</h4>
                      {ref.summary && (
                        <p className="text-xs text-zinc-400 mt-1 line-clamp-3">{ref.summary}</p>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right panel: discussion — DiscussionView uses fixed positioning itself */}
        <DiscussionView />
      </div>

      {/* Reference detail modal */}
      {selectedRef && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60"
          onClick={() => setSelectedRef(null)}
        >
          <div
            className="bg-zinc-900 border border-zinc-700 rounded-2xl max-w-2xl w-full mx-4 max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-700 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                    selectedRef.sourceType === 'discussion_archive' ? 'bg-orange-500/10 text-orange-400' :
                    selectedRef.sourceType === 'manual' ? 'bg-green-500/10 text-green-400' :
                    selectedRef.sourceType === 'web' ? 'bg-blue-500/10 text-blue-400' :
                    selectedRef.sourceType === 'paper' ? 'bg-purple-500/10 text-purple-400' :
                    selectedRef.sourceType === 'community' ? 'bg-amber-500/10 text-amber-400' :
                    'bg-zinc-500/10 text-zinc-400'
                  }`}>
                    {SOURCE_LABELS[selectedRef.sourceType] || selectedRef.sourceType}
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    {new Date(selectedRef.createdAt).toLocaleString('zh-CN')}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-zinc-100">{selectedRef.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={async () => {
                    if (!currentSpark) return;
                    if (!confirm('确定删除这条参考资料吗？')) return;
                    await useSparkStore.getState().deleteContentCard(selectedRef.id, currentSpark.id);
                    setSelectedRef(null);
                    await loadReferences();
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-red-400 border border-red-500/30 rounded-lg hover:bg-red-500/10 transition-colors"
                  title="删除参考资料"
                >
                  删除
                </button>
                <button
                  onClick={() => setSelectedRef(null)}
                  className="text-zinc-500 hover:text-zinc-300 text-xl leading-none"
                >
                  &times;
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {selectedRef.summary && (
                <div className="mb-4">
                  <p className="text-xs text-zinc-500 mb-1">摘要</p>
                  <div className="text-sm text-zinc-300 leading-relaxed">
                    <MarkdownRenderer content={selectedRef.summary} />
                  </div>
                </div>
              )}
              {selectedRef.sourceType === 'discussion_archive' && (() => {
                try {
                  const data = JSON.parse(selectedRef.content);
                  return data.keyPoints && data.keyPoints.length > 0 ? (
                    <div className="mb-4">
                      <p className="text-xs text-zinc-500 mb-1">关键点</p>
                      <ul className="space-y-1">
                        {data.keyPoints.map((kp: string, i: number) => (
                          <li key={i} className="text-sm text-zinc-400 flex gap-2">
                            <span className="text-orange-500 shrink-0">{i + 1}.</span>
                            <span>{kp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null;
                } catch { return null; }
              })()}
              <div>
                <p className="text-xs text-zinc-500 mb-1">完整内容</p>
                {selectedRef.sourceType === 'discussion_archive' ? (
                  <div className="space-y-3">
                    {(() => {
                      try {
                        const data = JSON.parse(selectedRef.content);
                        return (data.messages || []).map((m: any, i: number) => (
                          <div key={i} className={`p-3 rounded-xl ${
                            m.role === 'user'
                              ? 'bg-orange-500/10 border border-orange-500/20'
                              : 'bg-zinc-800 border border-zinc-700'
                          }`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-medium text-zinc-500">
                                {m.role === 'user' ? '用户' : '助手'}
                              </span>
                              {m.depthLevel && (
                                <span className="text-[10px] text-zinc-600">
                                  · {m.depthLevel === 'eli5' ? '小白' : m.depthLevel === 'textbook' ? '教科书' : '研究'}
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-zinc-300 leading-relaxed">
                              <MarkdownRenderer content={m.content} />
                            </div>
                          </div>
                        ));
                      } catch {
                        return (
                          <div className="text-sm text-zinc-400 leading-relaxed">
                            <MarkdownRenderer content={selectedRef.content} />
                          </div>
                        );
                      }
                    })()}
                  </div>
                ) : (
                  <div className="text-sm text-zinc-400 leading-relaxed">
                    <MarkdownRenderer content={selectedRef.content} />
                  </div>
                )}
              </div>
            </div>
            {selectedRef.sourceUrl && (
              <div className="px-5 py-3 border-t border-zinc-700 shrink-0">
                <a
                  href={selectedRef.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-400 hover:underline truncate block"
                >
                  来源：{selectedRef.sourceUrl}
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
