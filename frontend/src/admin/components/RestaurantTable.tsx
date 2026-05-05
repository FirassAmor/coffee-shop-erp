import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Restaurant } from '../services/adminService';
import { RestaurantStatusBadge } from './RestaurantStatusBadge';
import { RestaurantAccessBadge } from './RestaurantAccessBadge';
import { SubscriptionBadge } from './SubscriptionBadge';

interface Props {
  restaurants: Restaurant[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function RestaurantTable({ restaurants, total, page, pageSize, onPageChange }: Props) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {t('admin.restaurants.colName')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {t('admin.restaurants.colOwner')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {t('admin.restaurants.colStatus')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {t('admin.restaurants.colAccess')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {t('admin.restaurants.colPlan')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {t('admin.restaurants.colCreated')}
              </th>
              <th scope="col" className="px-6 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {restaurants.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                  {t('admin.restaurants.noFound')}
                </td>
              </tr>
            ) : (
              restaurants.map((r) => (
                <tr
                  key={r.id}
                  className="hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => {
                    navigate(`/admin/restaurants/${r.id}`);
                  }}
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{r.name}</p>
                      <p className="text-xs text-gray-500">{r.slug}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {r.owner ? `${r.owner.firstName} ${r.owner.lastName}` : '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RestaurantStatusBadge status={r.status} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RestaurantAccessBadge
                      status={r.status}
                      activeFrom={r.activeFrom}
                      activeUntil={r.activeUntil}
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <SubscriptionBadge planName={r.subscription?.planName ?? 'free'} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <span className="text-indigo-600 text-sm font-medium">
                      {t('admin.restaurants.view')}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200 bg-gray-50">
          <p className="text-sm text-gray-600">
            {t('admin.pagination.showing', {
              from: (page - 1) * pageSize + 1,
              to: Math.min(page * pageSize, total),
              total,
            })}
          </p>
          <div className="flex gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPageChange(page - 1);
              }}
              disabled={page <= 1}
              className="px-3 py-1.5 text-sm rounded-md border border-gray-300 bg-white text-gray-700 disabled:opacity-50 hover:bg-gray-50"
            >
              {t('admin.pagination.previous')}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPageChange(page + 1);
              }}
              disabled={page >= totalPages}
              className="px-3 py-1.5 text-sm rounded-md border border-gray-300 bg-white text-gray-700 disabled:opacity-50 hover:bg-gray-50"
            >
              {t('admin.pagination.next')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default RestaurantTable;
