import { useState, useEffect } from 'react';
import { useRestaurantStore } from '@/store/restaurantStore';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { RestaurantStaff, StaffRole } from '@/types/restaurant';
import toast from 'react-hot-toast';

interface StaffManagementProps {
  restaurantId: string;
}

export function StaffManagement({ restaurantId }: StaffManagementProps) {
  const [staff, setStaff] = useState<RestaurantStaff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [removeTarget, setRemoveTarget] = useState<{ userId: string; name: string } | null>(null);
  const { fetchStaff, removeStaff, assignStaff } = useRestaurantStore();

  useEffect(() => {
    const loadStaff = async () => {
      try {
        const data = await fetchStaff(restaurantId);
        setStaff(data);
      } catch (error) {
        console.error('Failed to load staff:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadStaff();
  }, [restaurantId, fetchStaff]);

  const handleRemoveStaff = async () => {
    if (!removeTarget) return;
    try {
      await removeStaff(restaurantId, removeTarget.userId);
      setStaff((prev) => prev.filter((s) => s.userId !== removeTarget.userId));
      toast.success('Staff member removed');
    } catch {
      toast.error('Failed to remove staff member');
    } finally {
      setRemoveTarget(null);
    }
  };

  const getRoleBadgeColor = (role: StaffRole) => {
    switch (role) {
      case 'MANAGER':
        return 'bg-purple-100 text-purple-800';
      case 'STAFF':
        return 'bg-blue-100 text-blue-800';
      case 'KITCHEN':
        return 'bg-orange-100 text-orange-800';
      case 'CASHIER':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredStaff = staff.filter(
    (s) =>
      s.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Staff Members</h2>
            <Button onClick={() => setShowAddModal(true)}>
              Add Staff Member
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Search */}
          <div className="mb-4">
            <Input
              placeholder="Search staff..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Staff List */}
          {filteredStaff.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              {staff.length === 0
                ? 'No staff members assigned yet'
                : 'No staff members match your search'}
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {filteredStaff.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between py-4"
                >
                  <div className="flex items-center gap-4">
                    {/* Avatar */}
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-200 text-gray-600">
                      {member.firstName[0]}
                      {member.lastName[0]}
                    </div>

                    {/* Info */}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">
                          {member.firstName} {member.lastName}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getRoleBadgeColor(
                            member.role
                          )}`}
                        >
                          {member.role}
                        </span>
                        {member.isPrimary && (
                          <span className="inline-flex items-center rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-800">
                            Primary
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500">{member.email}</p>
                    </div>
                  </div>

                  {/* Permissions */}
                  <div className="hidden items-center gap-4 md:flex">
                    <PermissionBadge
                      label="Orders"
                      enabled={member.canManageOrders}
                    />
                    <PermissionBadge
                      label="Menu"
                      enabled={member.canManageMenu}
                    />
                    <PermissionBadge
                      label="Tables"
                      enabled={member.canManageTables}
                    />
                    <PermissionBadge
                      label="Reports"
                      enabled={member.canViewReports}
                    />
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        toast('Staff editing coming soon', { icon: 'i' })
                      }
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setRemoveTarget({
                          userId: member.userId,
                          name: `${member.firstName} ${member.lastName}`,
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!removeTarget}
        title="Remove Staff Member"
        description={`Are you sure you want to remove ${removeTarget?.name} from staff?`}
        confirmLabel="Remove"
        variant="danger"
        onConfirm={handleRemoveStaff}
        onCancel={() => setRemoveTarget(null)}
      />

      {/* Add Staff Modal */}
      {showAddModal && (
        <AddStaffModal
          restaurantId={restaurantId}
          onClose={() => setShowAddModal(false)}
          onSuccess={(newStaff) => {
            // Refresh staff list
            fetchStaff(restaurantId).then(setStaff);
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
}

// Permission Badge
function PermissionBadge({ label, enabled }: { label: string; enabled: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-1 text-xs ${
        enabled
          ? 'bg-green-100 text-green-700'
          : 'bg-gray-100 text-gray-400'
      }`}
    >
      {enabled && (
        <svg
          className="mr-1 h-3 w-3"
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path
            fillRule="evenodd"
            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
            clipRule="evenodd"
          />
        </svg>
      )}
      {label}
    </span>
  );
}

// Add Staff Modal
interface AddStaffModalProps {
  restaurantId: string;
  onClose: () => void;
  onSuccess: (staff: RestaurantStaff) => void;
}

function AddStaffModal({ restaurantId, onClose, onSuccess }: AddStaffModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('STAFF');
  const [canManageOrders, setCanManageOrders] = useState(true);
  const [canManageMenu, setCanManageMenu] = useState(false);
  const [canManageTables, setCanManageTables] = useState(false);
  const [canViewReports, setCanViewReports] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { assignStaff } = useRestaurantStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // In real app, search for user by email first
      // For now, we'll just show success
      await assignStaff(restaurantId, {
        userId: 'user-id-from-search', // Would come from user search
        role,
        canManageOrders,
        canManageMenu,
        canManageTables,
        canViewReports,
      });
      toast.success('Staff member added');
      onClose();
    } catch {
      toast.error('Failed to add staff member');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">Add Staff Member</h3>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@example.com"
            required
          />

          <div>
            <label className="block text-sm font-medium text-gray-700">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
            >
              <option value="MANAGER">Manager</option>
              <option value="STAFF">Staff</option>
              <option value="KITCHEN">Kitchen</option>
              <option value="CASHIER">Cashier</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Permissions
            </label>
            <div className="space-y-2">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={canManageOrders}
                  onChange={(e) => setCanManageOrders(e.target.checked)}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="ml-2 text-sm text-gray-700">Manage Orders</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={canManageMenu}
                  onChange={(e) => setCanManageMenu(e.target.checked)}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="ml-2 text-sm text-gray-700">Manage Menu</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={canManageTables}
                  onChange={(e) => setCanManageTables(e.target.checked)}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="ml-2 text-sm text-gray-700">Manage Tables</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={canViewReports}
                  onChange={(e) => setCanViewReports(e.target.checked)}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="ml-2 text-sm text-gray-700">View Reports</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Add Staff
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default StaffManagement;
