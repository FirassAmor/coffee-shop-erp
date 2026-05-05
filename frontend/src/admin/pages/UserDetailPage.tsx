import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import { RoleBadge } from '../components/RoleBadge';
import { EditUserModal } from '../components/EditUserModal';
import { AssignRestaurantsModal } from '../components/AssignRestaurantsModal';
import { BackIconButton } from '../../components/ui/BackIconButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import toast from 'react-hot-toast';

type Tab = 'overview' | 'restaurants';

export function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const selectedUser = useAdminStore((s) => s.selectedUser);
  const isLoading = useAdminStore((s) => s.isLoading);
  const fetchUser = useAdminStore((s) => s.fetchUser);
  const deleteUser = useAdminStore((s) => s.deleteUser);

  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (id) {
      void fetchUser(id);
    }
  }, [id, fetchUser]);

  const handleDelete = async () => {
    if (!id || !selectedUser) {
      return;
    }
    try {
      await deleteUser(id);
      toast.success(t('admin.users.toast.deleted'));
      navigate('/admin/users');
    } catch {
      toast.error(t('admin.users.toast.deleteError'));
    } finally {
      setShowDeleteConfirm(false);
    }
  };

  if (isLoading && !selectedUser) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (!selectedUser) {
    return <div className="text-center py-12 text-gray-500">{t('admin.users.notFound')}</div>;
  }

  const { user, restaurants } = selectedUser;
  const restaurantList = restaurants;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: t('admin.users.tabOverview') },
    {
      key: 'restaurants',
      label: t('admin.users.tabRestaurants', { count: restaurantList.length }),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <BackIconButton
            onClick={() => {
              navigate('/admin/users');
            }}
            className="mb-2"
          />
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            {user.firstName} {user.lastName}
            <RoleBadge role={user.role} />
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                user.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}
            >
              {user.status}
            </span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {user.email} &middot; Created {new Date(user.createdAt).toLocaleDateString()}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setShowEditModal(true);
            }}
            className="px-4 py-2 text-sm font-medium text-indigo-600 bg-white border border-indigo-300 rounded-lg hover:bg-indigo-50"
          >
            {t('admin.users.edit')}
          </button>
          <button
            onClick={() => {
              setShowDeleteConfirm(true);
            }}
            className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50"
          >
            {t('admin.users.delete')}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key);
              }}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">{t('admin.users.infoTitle')}</h2>
            <dl className="space-y-3">
              <InfoRow label={t('admin.users.labelFirstName')} value={user.firstName} />
              <InfoRow label={t('admin.users.labelLastName')} value={user.lastName} />
              <InfoRow label={t('admin.users.labelEmail')} value={user.email} />
              <InfoRow label={t('admin.users.labelPhone')} value={user.phone ?? '-'} />
              <InfoRow label={t('admin.users.labelRole')} value={user.role} />
              <InfoRow label={t('admin.users.labelStatus')} value={user.status} />
              <InfoRow
                label={t('admin.users.labelLastLogin')}
                value={
                  user.lastLoginAt
                    ? new Date(user.lastLoginAt).toLocaleString()
                    : t('admin.users.never')
                }
              />
            </dl>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">
              {t('admin.users.restaurantAssignments')}
            </h2>
            {restaurantList.length > 0 ? (
              <ul className="space-y-2">
                {restaurantList.map((r) => (
                  <li
                    key={r.restaurantId}
                    className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"
                  >
                    <span
                      className="text-sm font-medium text-indigo-600 hover:underline cursor-pointer"
                      onClick={() => {
                        navigate(`/admin/restaurants/${r.restaurantId}`);
                      }}
                    >
                      {r.restaurantName}
                    </span>
                    <RoleBadge role={r.role} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">{t('admin.users.noRestaurantsAssigned')}</p>
            )}
            <button
              onClick={() => {
                setShowAssignModal(true);
              }}
              className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
            >
              {t('admin.users.manageAssignments')}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'restaurants' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900">
              {t('admin.users.restaurantAssignments')}
            </h2>
            <button
              onClick={() => {
                setShowAssignModal(true);
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              {t('admin.users.manageAssignments')}
            </button>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('admin.users.colRestaurants')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('admin.users.colRole')}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {restaurantList.map((r) => (
                  <tr
                    key={r.restaurantId}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => {
                      navigate(`/admin/restaurants/${r.restaurantId}`);
                    }}
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {r.restaurantName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <RoleBadge role={r.role} />
                    </td>
                  </tr>
                ))}
                {restaurantList.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-6 py-12 text-center text-sm text-gray-500">
                      {t('admin.users.noRestaurantsAssigned')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      <EditUserModal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
        }}
        user={user}
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        onSaved={() => fetchUser(id!)}
      />

      <AssignRestaurantsModal
        isOpen={showAssignModal}
        onClose={() => {
          setShowAssignModal(false);
        }}
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        userId={id!}
        currentAssignments={restaurantList}
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        onSaved={() => fetchUser(id!)}
      />

      {/* eslint-disable-next-line @typescript-eslint/no-unnecessary-condition */}
      {selectedUser && (
        <ConfirmDialog
          open={showDeleteConfirm}
          title={t('admin.users.deleteTitle')}
          description={t('admin.users.deleteDescription', {
            name: `${selectedUser.user.firstName} ${selectedUser.user.lastName}`,
          })}
          confirmLabel={t('admin.users.delete')}
          variant="danger"
          onConfirm={handleDelete}
          onCancel={() => {
            setShowDeleteConfirm(false);
          }}
        />
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="text-sm font-medium text-gray-900">{value}</dd>
    </div>
  );
}

export default UserDetailPage;
