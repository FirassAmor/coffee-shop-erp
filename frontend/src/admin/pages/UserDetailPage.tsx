import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAdminStore } from '../store/adminStore';
import { RoleBadge } from '../components/RoleBadge';
import { EditUserModal } from '../components/EditUserModal';
import { AssignRestaurantsModal } from '../components/AssignRestaurantsModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import toast from 'react-hot-toast';

type Tab = 'overview' | 'restaurants';

export function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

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
      toast.success('User deleted');
      navigate('/admin/users');
    } catch {
      toast.error('Failed to delete user');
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
    return <div className="text-center py-12 text-gray-500">User not found</div>;
  }

  const { user, restaurants } = selectedUser;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'restaurants', label: `Restaurants (${restaurants.length || 0})` },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <button
            onClick={() => {
              navigate('/admin/users');
            }}
            className="text-sm text-gray-500 hover:text-gray-700 mb-2 inline-flex items-center gap-1"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back to users
          </button>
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
            Edit
          </button>
          <button
            onClick={() => {
              setShowDeleteConfirm(true);
            }}
            className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50"
          >
            Delete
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
            <h2 className="text-lg font-semibold text-gray-900">User Info</h2>
            <dl className="space-y-3">
              <InfoRow label="First Name" value={user.firstName} />
              <InfoRow label="Last Name" value={user.lastName} />
              <InfoRow label="Email" value={user.email} />
              <InfoRow label="Phone" value={user.phone ?? '-'} />
              <InfoRow label="Role" value={user.role} />
              <InfoRow label="Status" value={user.status} />
              <InfoRow
                label="Last Login"
                value={user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Never'}
              />
            </dl>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">Restaurant Assignments</h2>
            {restaurants.length > 0 ? (
              <ul className="space-y-2">
                {restaurants.map((r) => (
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
              <p className="text-sm text-gray-500">No restaurants assigned</p>
            )}
            <button
              onClick={() => {
                setShowAssignModal(true);
              }}
              className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
            >
              Manage Assignments
            </button>
          </div>
        </div>
      )}

      {activeTab === 'restaurants' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900">Restaurant Assignments</h2>
            <button
              onClick={() => {
                setShowAssignModal(true);
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              Manage Assignments
            </button>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Restaurant
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Role
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {restaurants.map((r) => (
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
                {restaurants.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-6 py-12 text-center text-sm text-gray-500">
                      No restaurants assigned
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
        currentAssignments={restaurants}
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        onSaved={() => fetchUser(id!)}
      />

      {/* eslint-disable-next-line @typescript-eslint/no-unnecessary-condition */}
      {selectedUser && (
        <ConfirmDialog
          open={showDeleteConfirm}
          title="Delete User"
          description={`Delete user "${selectedUser.user.firstName} ${selectedUser.user.lastName}"? This cannot be undone.`}
          confirmLabel="Delete"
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
