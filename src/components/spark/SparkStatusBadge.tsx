import type { SparkStatus, SparkType } from '../../types';

const statusConfig: Record<SparkStatus, { label: string; color: string }> = {
  ember: { label: '微火', color: 'text-amber-500 bg-amber-50' },
  small_fire: { label: '小火', color: 'text-orange-500 bg-orange-50' },
  bonfire: { label: '篝火', color: 'text-red-500 bg-red-50' },
};

const typeConfig: Record<SparkType, { label: string; color: string }> = {
  knowledge: { label: '知识', color: 'text-blue-500 bg-blue-50' },
  creative: { label: '创意', color: 'text-purple-500 bg-purple-50' },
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