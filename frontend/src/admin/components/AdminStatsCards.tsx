import { useTranslation } from 'react-i18next';
import type { DashboardStats } from '../services/adminService';

interface Props {
  stats: DashboardStats;
}

export function AdminStatsCards({ stats }: Props) {
  const { t } = useTranslation();

  const cards = [
    {
      label: t('admin.stats.totalRestaurants'),
      value: stats.totalRestaurants,
      color: 'bg-indigo-500',
    },
    { label: t('admin.stats.active'), value: stats.activeRestaurants, color: 'bg-green-500' },
    { label: t('admin.stats.suspended'), value: stats.suspendedRestaurants, color: 'bg-red-500' },
    { label: t('admin.stats.pending'), value: stats.pendingRestaurants, color: 'bg-amber-500' },
    { label: t('admin.stats.totalUsers'), value: stats.totalUsers, color: 'bg-blue-500' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card) => (
        <div key={card.label} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${card.color}`} />
            <p className="text-sm text-gray-500">{card.label}</p>
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">{card.value}</p>
        </div>
      ))}
    </div>
  );
}

export default AdminStatsCards;
