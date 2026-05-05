import { useState, useEffect } from 'react';
import { Select } from '@/components/ui/Select';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import type { SubscriptionPlan } from '../services/adminService';
import toast from 'react-hot-toast';

interface Props {
  restaurantId: string;
  currentPlanName?: string;
}

export function SubscriptionEditor({ restaurantId, currentPlanName }: Props) {
  const { t } = useTranslation();
  const plans = useAdminStore((s) => s.plans);
  const fetchPlans = useAdminStore((s) => s.fetchPlans);
  const updateSubscription = useAdminStore((s) => s.updateSubscription);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (plans.length === 0) {
      void fetchPlans();
    }
  }, [plans.length, fetchPlans]);

  // Set selected to current plan on load
  useEffect(() => {
    if (plans.length > 0 && currentPlanName) {
      const current = plans.find(
        (p: SubscriptionPlan) => p.name.toLowerCase() === currentPlanName.toLowerCase()
      );
      if (current) {
        setSelectedPlanId(current.id);
      }
    }
  }, [plans, currentPlanName]);

  const handleUpdate = async () => {
    if (!selectedPlanId) {
      return;
    }
    setIsUpdating(true);
    try {
      await updateSubscription(restaurantId, selectedPlanId);
      toast.success(t('admin.subscription.toast.updated'));
    } catch {
      toast.error(t('admin.subscription.toast.updateError'));
    } finally {
      setIsUpdating(false);
    }
  };

  const selectedPlan = plans.find((p: SubscriptionPlan) => p.id === selectedPlanId);
  const isSamePlan = selectedPlan?.name.toLowerCase() === currentPlanName?.toLowerCase();

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="plan-select" className="block text-sm font-medium text-gray-700 mb-1">
          {t('admin.subscription.planLabel')}
        </label>
        <Select
          id="plan-select"
          value={selectedPlanId}
          onChange={(e) => {
            setSelectedPlanId(e.target.value);
          }}
        >
          <option value="">{t('admin.subscription.selectPlan')}</option>
          {plans.map((plan: SubscriptionPlan) => (
            <option key={plan.id} value={plan.id}>
              {plan.displayName || plan.name} — ${plan.price}/mo
            </option>
          ))}
        </Select>
      </div>

      {selectedPlan && (
        <div className="bg-gray-50 rounded-lg p-4 text-sm space-y-1">
          <p>
            <span className="font-medium">{t('admin.subscription.maxStaff')}:</span>{' '}
            {selectedPlan.maxStaff}
          </p>
          <p>
            <span className="font-medium">{t('admin.subscription.maxTables')}:</span>{' '}
            {selectedPlan.maxTables}
          </p>
          {selectedPlan.features.length > 0 && (
            <p>
              <span className="font-medium">{t('admin.subscription.features')}:</span>{' '}
              {selectedPlan.features.join(', ')}
            </p>
          )}
        </div>
      )}

      <button
        onClick={handleUpdate}
        disabled={isUpdating || !selectedPlanId || isSamePlan}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
      >
        {isUpdating ? t('admin.subscription.updating') : t('admin.subscription.updatePlan')}
      </button>
    </div>
  );
}

export default SubscriptionEditor;
