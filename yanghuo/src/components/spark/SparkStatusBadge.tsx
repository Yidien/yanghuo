import type { SparkStatus, SparkType } from '../../types';

const statusConfig: Record<SparkStatus, { label: string; color: string }> = {
  ember: { label: '微火', color: 'text-amber-400 bg-zinc-800' },
  small_fire: { label: '小火', color: 'text-orange-400 bg-zinc-800' },
  bonfire: { label: '篝火', color: 'text-red-400 bg-zinc-800' },
};

const typeConfig: Record<SparkType, { label: string; color: string }> = {
  knowledge: { label: '知识', color: 'text-blue-400 bg-zinc-800' },
  creative: { label: '创意', color: 'text-purple-400 bg-zinc-800' },
};

interface SparkStatusBadgeProps {
  status: SparkStatus;
}

export function SparkStatusBadge({ status }: SparkStatusBadgeProps) {
  const config = statusConfig[status];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
      {config.label}
    </span>
  );
}

interface SparkTypeBadgeProps {
  type: SparkType;
}

export function SparkTypeBadge({ type }: SparkTypeBadgeProps) {
  const config = typeConfig[type];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
      {config.label}
    </span>
  );
}