import { useMemo, useCallback } from 'react';
import Graph from 'react-force-graph-2d';
import { useSparkStore } from '../../stores/sparkStore';
import type { SparkStatus, SparkType } from '../../types';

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

interface GraphViewProps {
  onSelectSpark?: (id: string) => void;
  filterType?: SparkType;
  filterStatus?: SparkStatus;
}

export function GraphView({ onSelectSpark, filterType, filterStatus }: GraphViewProps) {
  const { sparks, relations, selectSpark } = useSparkStore();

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
    if (onSelectSpark) {
      onSelectSpark(node.id);
    } else {
      selectSpark(node.id);
    }
  }, [onSelectSpark, selectSpark]);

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

  return (
    <div className="w-full h-full bg-zinc-950">
      <Graph
        graphData={graphData}
        backgroundColor="#09090b"
        nodeRelSize={4}
        nodeLabel="name"
        nodeColor={(node: any) => TYPE_COLORS[node.type as SparkType] || '#f97316'}
        linkColor={() => '#3f3f46'}
        linkWidth={1}
        linkDirectionalArrowLength={4}
        linkDirectionalArrowRelPos={5}
        linkLabel={(link: any) => link.label}
        onNodeClick={handleNodeClick}
        cooldownTicks={100}
      />
    </div>
  );
}
