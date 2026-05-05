import { useEffect, useState, useCallback } from 'react';
import { Select } from '@/components/ui/Select';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import { RoleBadge } from '../components/RoleBadge';
import { CreateUserModal } from '../components/CreateUserModal';

export function UserListPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const users = useAdminStore((s) => s.users);
  const total = useAdminStore((s) => s.userTotal);
  const isLoading = useAdminStore((s) => s.isLoading);
  const fetchUsers = useAdminStore((s) => s.fetchUsers);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const pageSize = 20;

  const loadData = useCallback(() => {
    void fetchUsers({
      page,
      pageSize,
      role: roleFilter || undefined,
      search: search || undefined,
    });
  }, [fetchUsers, page, pageSize, roleFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRoleChange = (role: string) => {
    setRoleFilter(role);
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('admin.users.title')}</h1>
          <p className="text-sm text-gray-500 mt-1">{t('admin.users.subtitle')}</p>
        </div>
        <button
          onClick={() => {
            setShowCreateModal(true);
          }}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          {t('admin.users.createUser')}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder={t('admin.users.searchPlaceholder')}
          value={search}
          onChange={(e) => {
            handleSearch(e.target.value);
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm w-full sm:w-72"
        />
        <Select
          value={roleFilter}
          onChange={(e) => {
            handleRoleChange(e.target.value);
          }}
        >
          <option value="">{t('admin.users.allRoles')}</option>
          <option value="owner">{t('admin.roles.owner')}</option>
          <option value="manager">{t('admin.roles.manager')}</option>
          <option value="staff">{t('admin.roles.staff')}</option>
          <option value="kitchen">{t('admin.roles.kitchen')}</option>
          <option value="cashier">{t('admin.roles.cashier')}</option>
        </Select>
      </div>

      {/* Table */}
      {isLoading && users.length === 0 ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('admin.users.colUser')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('admin.users.colRole')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('admin.users.colStatus')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('admin.users.colRestaurants')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('admin.users.colCreated')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {users.map((user) => (
                <tr
                  key={user.id}
                  onClick={() => {
                    navigate(`/admin/users/${user.id}`);
                  }}
                  className="hover:bg-gray-50 cursor-pointer"
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {user.firstName} {user.lastName}
                    </div>
                    <div className="text-sm text-gray-500">{user.email}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RoleBadge role={user.role} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                        user.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {user.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {user.restaurantCount}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500">
                    {t('admin.users.noFound')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-3 bg-gray-50 border-t border-gray-200">
              <span className="text-sm text-gray-500">
                {t('admin.pagination.showing', {
                  from: (page - 1) * pageSize + 1,
                  to: Math.min(page * pageSize, total),
                  total,
                })}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                  }}
                  disabled={page === 1}
                  className="px-3 py-1 text-sm border rounded-md disabled:opacity-50 hover:bg-gray-100"
                >
                  {t('admin.pagination.previous')}
                </button>
                <button
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                  }}
                  disabled={page === totalPages}
                  className="px-3 py-1 text-sm border rounded-md disabled:opacity-50 hover:bg-gray-100"
                >
                  {t('admin.pagination.next')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <CreateUserModal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
        }}
        onCreated={loadData}
      />
    </div>
  );
}

export default UserListPage;
