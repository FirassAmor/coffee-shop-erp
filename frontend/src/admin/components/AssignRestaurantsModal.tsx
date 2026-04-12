import { useState, useEffect } from 'react';
import { Select } from '@/components/ui/Select';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import type { UserRestaurantAssignment } from '../services/adminService';
import toast from 'react-hot-toast';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  currentAssignments: UserRestaurantAssignment[];
  onSaved: () => void;
}

const STAFF_ROLES = ['OWNER', 'MANAGER', 'STAFF', 'KITCHEN', 'CASHIER'];

interface AssignmentRow {
  restaurantId: string;
  restaurantName: string;
  role: string;
}

export function AssignRestaurantsModal({
  isOpen,
  onClose,
  userId,
  currentAssignments,
  onSaved,
}: Props) {
  const assignUserRestaurants = useAdminStore((s) => s.assignUserRestaurants);
  const restaurants = useAdminStore((s) => s.restaurants);
  const fetchRestaurants = useAdminStore((s) => s.fetchRestaurants);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { t } = useTranslation();
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);

  useEffect(() => {
    if (isOpen) {
      void fetchRestaurants({ pageSize: 100 });
      setAssignments(
        currentAssignments.map((a) => ({
          restaurantId: a.restaurantId,
          restaurantName: a.restaurantName,
          role: a.role,
        }))
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const addRow = () => {
    setAssignments((prev) => [...prev, { restaurantId: '', restaurantName: '', role: 'STAFF' }]);
  };

  const removeRow = (index: number) => {
    setAssignments((prev) => prev.filter((_, i) => i !== index));
  };

  const updateRow = (index: number, field: keyof AssignmentRow, value: string) => {
    setAssignments((prev) =>
      prev.map((row, i) => {
        if (i !== index) {
          return row;
        }
        if (field === 'restaurantId') {
          const restaurant = restaurants.find((r) => r.id === value);
          return { ...row, restaurantId: value, restaurantName: restaurant?.name ?? '' };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = assignments.filter((a) => a.restaurantId);
    setIsSubmitting(true);
    try {
      await assignUserRestaurants(userId, {
        assignments: valid.map((a) => ({ restaurantId: a.restaurantId, role: a.role })),
      });
      toast.success(t('admin.assignRestaurants.toast.updated'));
      onSaved();
      onClose();
    } catch {
      toast.error(t('admin.assignRestaurants.toast.updateError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter out already-assigned restaurants from dropdown
  const assignedIds = new Set(assignments.map((a) => a.restaurantId));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl bg-white rounded-xl shadow-xl p-6 mx-4 max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-semibold text-gray-900">
          {t('admin.assignRestaurants.title')}
        </h3>
        <p className="text-sm text-gray-500 mt-1">{t('admin.assignRestaurants.subtitle')}</p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {assignments.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              <Select
                value={row.restaurantId}
                onChange={(e) => {
                  updateRow(index, 'restaurantId', e.target.value);
                }}
                wrapperClassName="flex-1"
              >
                <option value="">{t('admin.assignRestaurants.selectRestaurant')}</option>
                {restaurants
                  .filter((r) => r.id === row.restaurantId || !assignedIds.has(r.id))
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </Select>
              <Select
                value={row.role}
                onChange={(e) => {
                  updateRow(index, 'role', e.target.value);
                }}
                className="w-36"
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
              <button
                type="button"
                onClick={() => {
                  removeRow(index);
                }}
                className="p-2 text-red-500 hover:text-red-700"
                title="Remove"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={addRow}
            className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
          >
            {t('admin.assignRestaurants.addRestaurant')}
          </button>

          <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
            >
              {t('admin.form.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"
            >
              {isSubmitting
                ? t('admin.assignRestaurants.saving')
                : t('admin.assignRestaurants.saveAssignments')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AssignRestaurantsModal;
