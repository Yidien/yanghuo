import { useMemo, useCallback, useState, useRef, useEffect } from 'react';
import Graph from 'react-force-graph-2d';
import { useSparkStore } from '../../stores/sparkStore';
import type { Spark, SparkRelation, SparkStatus, SparkType } from '../../types';

interface GraphNode {
  id: string;
  name: string;
  type: SparkType;
  status: SparkStatus;
  val: number;
}

interface GraphLink {
  source: string;
  target: string;
  relationType: string;
  label: string;
}

interface ContextMenu {
  x: number;
  y: number;
  nodeId: string;
}

const RELATION_LABELS: Record<string, string> = {
  derived_from: '衍生自',
  related_to: '相关于',
  contrasts_with: '对比于',
  narrative_cause: '叙事因果',
  character_relation: '角色关系',
  setting_dependency: '设定依赖',
};

const TYPE_COLORS: Record<SparkType, string> = {
  knowledge: '#60a5fa',
  creative: '#c084fc',
};

const STATUS_VALUES: Record<SparkStatus, number> = {
  ember: 1,
  small_fire: 2,
  bonfire: 3,
};

const TYPE_LABELS: Record<SparkType, string> = {
  knowledge: '知识',
  creative: '创意',
};

const STATUS_LABELS: Record<SparkStatus, string> = {
  ember: '微火',
  small_fire: '小火',
  bonfire: '篝火',
};

interface GraphViewProps {
  onSelectSpark?: (id: string) => void;
  onDeleteSpark?: (id: string) => void;
  onRelateSpark?: (id: string) => void;
  currentSparkId?: string;
}

export function GraphView({ onSelectSpark, onDeleteSpark, onRelateSpark, currentSparkId }: GraphViewProps) {
  const { sparks, relations, selectSpark, importSparks } = useSparkStore();
  const [filterType, setFilterType] = useState<SparkType | undefined>(undefined);
  const [filterStatus, setFilterStatus] = useState<SparkStatus | undefined>(undefined);
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }, []);

  const handleExportPng = useCallback(() => {
    const canvas = graphRef.current?.canvas as HTMLCanvasElement | undefined;
    if (!canvas) {
      showToast('导出失败：图谱未就绪');
      return;
    }
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `yanghuo-graph-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
      showToast('PNG 已导出');
    } catch (e) {
      console.error('PNG export failed:', e);
      showToast('导出失败');
    }
  }, [showToast]);

  const handleExportJson = useCallback(() => {
    const exportData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      sparks,
      relations,
    };
    const json = JSON.stringify(exportData, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yanghuo-graph-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${sparks.length} 个火花 · ${relations.length} 个关联`);
  }, [sparks, relations, showToast]);

  const handleImportClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleImportFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const importedSparks: Spark[] = Array.isArray(data.sparks) ? data.sparks : [];
      const importedRelations: SparkRelation[] = Array.isArray(data.relations) ? data.relations : [];
      if (importedSparks.length === 0) {
        showToast('文件中没有火花数据');
        return;
      }
      const result = await importSparks(importedSparks, importedRelations);
      showToast(`已导入 ${result.sparksCount} 个火花 · ${result.relationsCount} 个关联`);
    } catch (err) {
      console.error('Import failed:', err);
      showToast('导入失败：文件格式错误');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [importSparks, showToast]);

  const graphData = useMemo(() => {
    let filteredSparks = sparks;
    if (filterType) filteredSparks = filteredSparks.filter(s => s.type === filterType);
    if (filterStatus) filteredSparks = filteredSparks.filter(s => s.status === filterStatus);

    const filteredIds = new Set(filteredSparks.map(s => s.id));

    const nodes: GraphNode[] = filteredSparks.map(s => ({
      id: s.id,
      name: s.title,
      type: s.type,
      status: s.status,
      val: STATUS_VALUES[s.status],
    }));

    const links: GraphLink[] = relations
      .filter(r => filteredIds.has(r.fromSparkId) && filteredIds.has(r.toSparkId))
      .map(r => ({
        source: r.fromSparkId,
        target: r.toSparkId,
        relationType: r.relationType,
        label: RELATION_LABELS[r.relationType] || r.relationType,
      }));

    return { nodes, links };
  }, [sparks, relations, filterType, filterStatus]);

  const handleNodeClick = useCallback((node: any) => {
    if (onSelectSpark) onSelectSpark(node.id);
    else selectSpark(node.id);
  }, [onSelectSpark, selectSpark]);

  const handleNodeRightClick = useCallback((node: any, e: any) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
  }, []);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  useEffect(() => {
    if (!contextMenu) return;
    const handler = () => closeContextMenu();
    window.addEventListener('click', handler);
    window.addEventListener('scroll', handler, true);
    return () => {
      window.removeEventListener('click', handler);
      window.removeEventListener('scroll', handler, true);
    };
  }, [contextMenu, closeContextMenu]);

  const handleEdit = () => {
    if (contextMenu) {
      if (onSelectSpark) onSelectSpark(contextMenu.nodeId);
      else selectSpark(contextMenu.nodeId);
    }
    closeContextMenu();
  };

  const handleDelete = () => {
    if (contextMenu && onDeleteSpark) onDeleteSpark(contextMenu.nodeId);
    closeContextMenu();
  };

  const handleRelate = () => {
    if (contextMenu && onRelateSpark) onRelateSpark(contextMenu.nodeId);
    closeContextMenu();
  };

  const nodeCanvasObject = useCallback((node: any, ctx: any, globalScale: number) => {
    const radius = STATUS_VALUES[node.status as SparkStatus] * 2 + 2;
    const isCurrent = node.id === currentSparkId;
    const color = isCurrent ? '#f97316' : TYPE_COLORS[node.type as SparkType] || '#f97316';

    if (isCurrent) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, radius + 4, 0, 2 * Math.PI);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();

    if (globalScale > 1.5) {
      const fontSize = 12 / globalScale;
      ctx.font = `${fontSize}px 'Noto Sans SC', sans-serif`;
      ctx.fillStyle = '#f4f4f5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(node.name, node.x, node.y + radius + 3);
    }
  }, [currentSparkId]);

  if (sparks.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <p className="text-6xl mb-4">🔥</p>
          <h2 className="text-xl font-medium text-zinc-200">还没有火花</h2>
          <p className="text-zinc-500 mt-2">创建几个火花后，这里会显示关联图谱</p>
        </div>
      </div>
    );
  }

  const typeOptions: (SparkType | undefined)[] = [undefined, 'knowledge', 'creative'];
  const statusOptions: (SparkStatus | undefined)[] = [undefined, 'ember', 'small_fire', 'bonfire'];

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-zinc-950"
      onContextMenu={(e) => e.preventDefault()}
    >
      <Graph
        ref={graphRef}
        graphData={graphData}
        backgroundColor="#09090b"
        nodeRelSize={6}
        nodeLabel={(node: any) => node.name}
        nodeCanvasObject={nodeCanvasObject}
        nodeCanvasObjectMode={() => 'replace'}
        linkColor={() => '#3f3f46'}
        linkWidth={1}
        linkDirectionalArrowLength={4}
        linkDirectionalArrowRelPos={5}
        linkLabel={(link: any) => link.label}
        onNodeClick={handleNodeClick}
        onNodeRightClick={handleNodeRightClick}
        onBackgroundClick={closeContextMenu}
        cooldownTicks={100}
      />

      {/* Filter panel */}
      <div className="absolute top-3 right-3 bg-zinc-900/95 border border-zinc-700 rounded-lg p-3 backdrop-blur-sm space-y-2 z-10 max-w-[200px]">
        <div>
          <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wide mb-1.5">类型</p>
          <div className="flex gap-1 flex-wrap">
            {typeOptions.map(opt => (
              <button
                key={opt || 'all'}
                onClick={() => setFilterType(opt)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                  filterType === opt
                    ? 'bg-orange-500 text-white'
                    : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                }`}
              >
                {opt ? TYPE_LABELS[opt] : '全部'}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wide mb-1.5">状态</p>
          <div className="flex gap-1 flex-wrap">
            {statusOptions.map(opt => (
              <button
                key={opt || 'all'}
                onClick={() => setFilterStatus(opt)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                  filterStatus === opt
                    ? 'bg-orange-500 text-white'
                    : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                }`}
              >
                {opt ? STATUS_LABELS[opt] : '全部'}
              </button>
            ))}
          </div>
        </div>
        <div className="pt-2 border-t border-zinc-800 text-[10px] text-zinc-500 space-y-0.5">
          <p>滚轮缩放 · 拖拽平移</p>
          <p>点击节点查看详情</p>
          <p>右键节点更多操作</p>
        </div>
        <div className="pt-2 border-t border-zinc-800 grid grid-cols-2 gap-1">
          <button
            onClick={handleExportPng}
            className="px-2 py-1 rounded text-[11px] font-medium bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors"
          >
            导出 PNG
          </button>
          <button
            onClick={handleExportJson}
            className="px-2 py-1 rounded text-[11px] font-medium bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors"
          >
            导出 JSON
          </button>
          <button
            onClick={handleImportClick}
            className="col-span-2 px-2 py-1 rounded text-[11px] font-medium bg-orange-500/15 text-orange-400 border border-orange-500/30 hover:bg-orange-500/25 transition-colors"
          >
            导入 JSON
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportFile}
          className="hidden"
        />
      </div>

      {/* Context menu */}
      {contextMenu && (
        <div
          className="fixed z-50 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl py-1 min-w-[120px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={handleEdit}
            className="w-full text-left px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            查看详情
          </button>
          <button
            onClick={handleRelate}
            className="w-full text-left px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            添加关联
          </button>
          <div className="h-px bg-zinc-700 my-0.5" />
          <button
            onClick={handleDelete}
            className="w-full text-left px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
          >
            删除
          </button>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-100 shadow-lg z-20 animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
}
