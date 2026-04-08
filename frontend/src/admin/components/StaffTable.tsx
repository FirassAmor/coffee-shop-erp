import type { StaffMember } from '../services/adminService';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface Props {
  restaurantId: string;
  staff: StaffMember[];
  onImpersonate: (userId: string) => void;
}

const ROLES = ['OWNER', 'MANAGER', 'STAFF', 'KITCHEN'];

export function StaffTable({ restaurantId, staff, onImpersonate }: Props) {
  const { t } = useTranslation();
  const removeStaff = useAdminStore((s) => s.removeStaff);
  const changeStaffRole = useAdminStore((s) => s.changeStaffRole);
  const [changingRole, setChangingRole] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ userId: string; name: string } | null>(null);

  const handleRoleChange = async (userId: string, role: string) => {
    setChangingRole(userId);
    try {
      await changeStaffRole(restaurantId, userId, role);
      toast.success(t('admin.staff.toast.roleUpdated'));
    } catch {
      toast.error(t('admin.staff.toast.roleUpdateError'));
    } finally {
      setChangingRole(null);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) {
      return;
    }
    try {
      await removeStaff(restaurantId, removeTarget.userId);
      toast.success(t('admin.staff.toast.removed'));
    } catch {
      toast.error(t('admin.staff.toast.removeError'));
    } finally {
      setRemoveTarget(null);
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              {t('admin.staff.colName')}
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              {t('admin.staff.colEmail')}
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              {t('admin.staff.colRole')}
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              {t('admin.staff.colStatus')}
            </th>
            <th className="px-6 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {staff.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-6 py-8 text-center text-gray-500 text-sm">
                No staff members
              </td>
            </tr>
          ) : (
            staff.map((s) => (
              <tr key={s.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm font-medium text-gray-900">
                  {s.firstName} {s.lastName}
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">{s.email}</td>
                <td className="px-6 py-4">
                  <Select
                    value={s.role}
                    onChange={(e) => handleRoleChange(s.id, e.target.value)}
                    disabled={changingRole === s.id}
                    className="py-1 text-xs"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                      s.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {s.status || 'active'}
                  </span>
                </td>
                <td className="px-6 py-4 text-right space-x-2">
                  <button
                    onClick={() => {
                      onImpersonate(s.id);
                    }}
                    className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
                  >
                    {t('admin.staff.impersonate')}
                  </button>
                  <button
                    onClick={() => {
                      setRemoveTarget({ userId: s.id, name: `${s.firstName} ${s.lastName}` });
                    }}
                    className="text-sm text-red-600 hover:text-red-800 font-medium"
                  >
                    {t('admin.staff.remove')}
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <ConfirmDialog
        open={!!removeTarget}
        title={t('admin.staff.removeTitle')}
        description={t('admin.staff.removeDescription', { name: removeTarget?.name ?? '' })}
        confirmLabel={t('admin.staff.remove')}
        variant="danger"
        onConfirm={handleRemove}
        onCancel={() => {
          setRemoveTarget(null);
        }}
      />
    </div>
  );
}

export default StaffTable;
