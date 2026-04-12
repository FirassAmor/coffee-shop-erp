import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import { RestaurantStatusBadge } from '../components/RestaurantStatusBadge';
import { RestaurantAccessBadge } from '../components/RestaurantAccessBadge';
import { SubscriptionBadge } from '../components/SubscriptionBadge';
import { SubscriptionEditor } from '../components/SubscriptionEditor';
import { StaffTable } from '../components/StaffTable';
import { AddStaffModal } from '../components/AddStaffModal';
import { SuspendModal } from '../components/SuspendModal';
import { EditRestaurantModal } from '../components/EditRestaurantModal';
import { AccessScheduleEditor } from '../components/AccessScheduleEditor';
import { BackIconButton } from '../../components/ui/BackIconButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import toast from 'react-hot-toast';

type Tab = 'overview' | 'staff' | 'subscription';

export function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const restaurant = useAdminStore((s) => s.selectedRestaurant);
  const staff = useAdminStore((s) => s.staff);
  const isLoading = useAdminStore((s) => s.isLoading);
  const fetchRestaurant = useAdminStore((s) => s.fetchRestaurant);
  const fetchStaff = useAdminStore((s) => s.fetchStaff);
  const suspendRestaurant = useAdminStore((s) => s.suspendRestaurant);
  const activateRestaurant = useAdminStore((s) => s.activateRestaurant);
  const deleteRestaurant = useAdminStore((s) => s.deleteRestaurant);
  const addStaff = useAdminStore((s) => s.addStaff);
  const createImpersonationToken = useAdminStore((s) => s.createImpersonationToken);

  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAccessScheduleModal, setShowAccessScheduleModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (id) {
      void fetchRestaurant(id);
      void fetchStaff(id);
    }
  }, [id, fetchRestaurant, fetchStaff]);

  const handleActivate = async () => {
    if (!id) {
      return;
    }
    try {
      await activateRestaurant(id);
      toast.success(t('admin.restaurants.toast.activated'));
    } catch {
      toast.error(t('admin.restaurants.toast.activateError'));
    }
  };

  const handleDelete = async () => {
    if (!id || !restaurant) {
      return;
    }
    try {
      await deleteRestaurant(id);
      toast.success(t('admin.restaurants.toast.deleted'));
      navigate('/admin/restaurants');
    } catch {
      toast.error(t('admin.restaurants.toast.deleteError'));
    } finally {
      setShowDeleteConfirm(false);
    }
  };

  const handleImpersonate = async (_targetUserId: string) => {
    if (!id) {
      return;
    }
    try {
      const token = await createImpersonationToken(id);
      // Open ERP in new tab with impersonation token
      window.open(`/login?impersonate=${token}`, '_blank');
      toast.success(t('admin.restaurants.toast.impersonationOpened'));
    } catch {
      toast.error(t('admin.restaurants.toast.impersonationError'));
    }
  };

  const handleAddStaff = async (data: {
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    password: string;
  }) => {
    if (!id) {
      return;
    }
    await addStaff(id, data);
    toast.success(t('admin.restaurants.toast.staffAdded'));
  };

  if (isLoading && !restaurant) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (!restaurant) {
    return <div className="text-center py-12 text-gray-500">{t('admin.restaurants.notFound')}</div>;
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: t('admin.restaurants.tabOverview') },
    { key: 'staff', label: t('admin.restaurants.tabStaff') },
    { key: 'subscription', label: t('admin.restaurants.tabSubscription') },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <BackIconButton
            onClick={() => {
              navigate('/admin/restaurants');
            }}
            className="mb-2"
          />
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            {restaurant.name}
            <RestaurantStatusBadge status={restaurant.status} />
            <RestaurantAccessBadge
              status={restaurant.status}
              activeFrom={restaurant.activeFrom}
              activeUntil={restaurant.activeUntil}
            />
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {restaurant.slug} &middot; Created {new Date(restaurant.createdAt).toLocaleDateString()}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setShowEditModal(true);
            }}
            className="px-4 py-2 text-sm font-medium text-indigo-600 bg-white border border-indigo-300 rounded-lg hover:bg-indigo-50"
          >
            {t('admin.restaurants.edit')}
          </button>
          <button
            onClick={() => {
              setShowAccessScheduleModal(true);
            }}
            className="px-4 py-2 text-sm font-medium text-indigo-600 bg-white border border-indigo-300 rounded-lg hover:bg-indigo-50"
          >
            {t('admin.restaurants.setAccessSchedule')}
          </button>
          <button
            onClick={() => {
              void handleImpersonate(restaurant.owner?.id ?? '');
            }}
            className="px-4 py-2 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
          >
            {t('admin.restaurants.impersonate')}
          </button>
          {restaurant.status === 'suspended' ? (
            <button
              onClick={handleActivate}
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700"
            >
              {t('admin.restaurants.activate')}
            </button>
          ) : (
            <button
              onClick={() => {
                setShowSuspendModal(true);
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
            >
              {t('admin.restaurants.suspend')}
            </button>
          )}
          <button
            onClick={() => {
              setShowDeleteConfirm(true);
            }}
            className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50"
          >
            {t('admin.restaurants.delete')}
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
            <h2 className="text-lg font-semibold text-gray-900">
              {t('admin.restaurants.infoTitle')}
            </h2>
            <dl className="space-y-3">
              <InfoRow label={t('admin.restaurants.labelName')} value={restaurant.name} />
              <InfoRow label={t('admin.restaurants.labelSlug')} value={restaurant.slug} />
              <InfoRow label={t('admin.restaurants.labelEmail')} value={restaurant.email || '-'} />
              <InfoRow label={t('admin.restaurants.labelPhone')} value={restaurant.phone || '-'} />
              <InfoRow
                label={t('admin.restaurants.labelAddress')}
                value={
                  typeof restaurant.address === 'string'
                    ? restaurant.address || '-'
                    : [
                        restaurant.address.line1,
                        restaurant.address.city,
                        restaurant.address.country,
                      ]
                        .filter(Boolean)
                        .join(', ') || '-'
                }
              />
            </dl>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">
              {t('admin.restaurants.ownerTitle')}
            </h2>
            {restaurant.owner ? (
              <dl className="space-y-3">
                <InfoRow
                  label={t('admin.restaurants.labelName')}
                  value={`${restaurant.owner.firstName} ${restaurant.owner.lastName}`}
                />
                <InfoRow label={t('admin.restaurants.labelEmail')} value={restaurant.owner.email} />
              </dl>
            ) : (
              <p className="text-sm text-gray-500">{t('admin.restaurants.noOwner')}</p>
            )}

            <h2 className="text-lg font-semibold text-gray-900 pt-4">
              {t('admin.restaurants.subscriptionTitle')}
            </h2>
            {restaurant.subscription ? (
              <dl className="space-y-3">
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">{t('admin.restaurants.labelPlan')}</dt>
                  <dd>
                    <SubscriptionBadge planName={restaurant.subscription.planName} />
                  </dd>
                </div>
                <InfoRow
                  label={t('admin.restaurants.labelStatus')}
                  value={restaurant.subscription.status}
                />
                <InfoRow
                  label={t('admin.restaurants.labelStartDate')}
                  value={new Date(restaurant.subscription.startDate).toLocaleDateString()}
                />
              </dl>
            ) : (
              <p className="text-sm text-gray-500">{t('admin.restaurants.noSubscription')}</p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'staff' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900">{t('admin.staff.title')}</h2>
            <button
              onClick={() => {
                setShowAddStaffModal(true);
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              {t('admin.staff.addStaff')}
            </button>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <StaffTable
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              restaurantId={id!}
              staff={staff}
              onImpersonate={handleImpersonate}
            />
          </div>
        </div>
      )}

      {activeTab === 'subscription' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 max-w-lg">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {t('admin.restaurants.manageSubscription')}
          </h2>
          <SubscriptionEditor
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            restaurantId={id!}
            currentPlanName={restaurant.subscription?.planName}
          />
        </div>
      )}

      {/* Modals */}
      <SuspendModal
        restaurantName={restaurant.name}
        isOpen={showSuspendModal}
        onClose={() => {
          setShowSuspendModal(false);
        }}
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        onConfirm={(reason) => suspendRestaurant(id!, reason)}
      />

      <AddStaffModal
        isOpen={showAddStaffModal}
        onClose={() => {
          setShowAddStaffModal(false);
        }}
        onSubmit={(data) => handleAddStaff(data)}
      />

      {/* eslint-disable-next-line @typescript-eslint/no-unnecessary-condition */}
      {restaurant && (
        <EditRestaurantModal
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
          }}
          restaurant={restaurant}
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          onSaved={() => fetchRestaurant(id!)}
        />
      )}

      <AccessScheduleEditor
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        restaurantId={id!}
        restaurantName={restaurant.name}
        currentActiveFrom={restaurant.activeFrom}
        currentActiveUntil={restaurant.activeUntil}
        isOpen={showAccessScheduleModal}
        onClose={() => {
          setShowAccessScheduleModal(false);
        }}
        onSaved={() => {
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          void fetchRestaurant(id!);
          toast.success(t('admin.restaurants.toast.accessScheduleUpdated'));
        }}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        title={t('admin.restaurants.deleteTitle')}
        description={t('admin.restaurants.deleteDescription', { name: restaurant.name })}
        confirmLabel={t('admin.restaurants.delete')}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => {
          setShowDeleteConfirm(false);
        }}
      />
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

export default RestaurantDetailPage;
