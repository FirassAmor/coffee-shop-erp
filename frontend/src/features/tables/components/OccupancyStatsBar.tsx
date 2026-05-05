import { useTranslation } from 'react-i18next';
import type { OccupancyStats } from '@/types';

interface OccupancyStatsBarProps {
  stats: OccupancyStats | null;
  loading: boolean;
}

interface StatCardProps {
  label: string;
  value: string | number;
  color: string;
}

function StatCard({ label, value, color }: StatCardProps) {
  return (
    <div className={`rounded-lg border px-4 py-3 ${color}`}>
      <p className="text-xs font-medium opacity-75">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
}

function StatCardSkeleton() {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
      <div className="h-3 w-16 animate-pulse rounded bg-gray-200 mb-2" />
      <div className="h-6 w-10 animate-pulse rounded bg-gray-200" />
    </div>
  );
}

export function OccupancyStatsBar({ stats, loading }: OccupancyStatsBarProps) {
  const { t } = useTranslation();

  if (loading && !stats) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {Array.from({ length: 7 }).map((_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (!stats) {
    return null;
  }

  const cards: StatCardProps[] = [
    {
      label: t('tables.statsTotal'),
      value: stats.totalTables,
      color: 'bg-white border-gray-200 text-gray-900',
    },
    {
      label: t('tables.available'),
      value: stats.availableTables,
      color: 'bg-green-50 border-green-200 text-green-900',
    },
    {
      label: t('tables.occupied'),
      value: stats.occupiedTables,
      color: 'bg-red-50 border-red-200 text-red-900',
    },
    {
      label: t('tables.cleaning'),
      value: stats.cleaningTables,
      color: 'bg-orange-50 border-orange-200 text-orange-900',
    },
    {
      label: t('tables.reserved'),
      value: stats.reservedTables,
      color: 'bg-yellow-50 border-yellow-200 text-yellow-900',
    },
    {
      label: t('tables.statsOccupancy'),
      value: `${Math.round(stats.occupancyRate)}%`,
      color: 'bg-blue-50 border-blue-200 text-blue-900',
    },
  ];

  if (stats.avgSessionMinutes > 0) {
    cards.push({
      label: t('tables.statsAvgSession'),
      value: `${Math.round(stats.avgSessionMinutes)}m`,
      color: 'bg-purple-50 border-purple-200 text-purple-900',
    });
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
      {cards.map((card) => (
        <StatCard key={card.label} {...card} />
      ))}
    </div>
  );
}
