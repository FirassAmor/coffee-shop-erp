import type { StaffMember } from '../services/adminService';
import toast from 'react-hot-toast';
import { useAdminStore } from '../store/adminStore';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface Props {
  restaurantId: string;
  staff: StaffMember[];
  onImpersonate: (userId: string) => void;
}

const ROLES = ['OWNER', 'MANAGER', 'STAFF', 'KITCHEN'];

export function StaffTable({ restaurantId, staff, onImpersonate }: Props) {
  const removeStaff = useAdminStore((s) => s.removeStaff);
  const changeStaffRole = useAdminStore((s) => s.changeStaffRole);
  const [changingRole, setChangingRole] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ userId: string; name: string } | null>(null);

  const handleRoleChange = async (userId: string, role: string) => {
    setChangingRole(userId);
    try {
      await changeStaffRole(restaurantId, userId, role);
      toast.success('Role updated');
    } catch {
      toast.error('Failed to update role');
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
      toast.success('Staff removed');
    } catch {
      toast.error('Failed to remove staff');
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
              Name
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              Email
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              Role
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              Status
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
                  <select
                    value={s.role}
                    onChange={(e) => handleRoleChange(s.id, e.target.value)}
                    disabled={changingRole === s.id}
                    className="text-sm border border-gray-300 rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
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
                    Impersonate
                  </button>
                  <button
                    onClick={() => {
                      setRemoveTarget({ userId: s.id, name: `${s.firstName} ${s.lastName}` });
                    }}
                    className="text-sm text-red-600 hover:text-red-800 font-medium"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <ConfirmDialog
        open={!!removeTarget}
        title="Remove Staff Member"
        description={`Remove ${removeTarget?.name} from this restaurant?`}
        confirmLabel="Remove"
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
