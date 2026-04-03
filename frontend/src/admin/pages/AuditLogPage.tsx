import { useEffect, useState, useCallback } from 'react';
import { useAdminStore } from '../store/adminStore';
import { AuditLogTable } from '../components/AuditLogTable';

export function AuditLogPage() {
  const auditLogs = useAdminStore((s) => s.auditLogs);
  const auditTotal = useAdminStore((s) => s.auditTotal);
  const isLoading = useAdminStore((s) => s.isLoading);
  const fetchAuditLogs = useAdminStore((s) => s.fetchAuditLogs);

  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  const pageSize = 25;

  const loadData = useCallback(() => {
    void fetchAuditLogs({
      page,
      pageSize,
      action: actionFilter || undefined,
      targetType: targetTypeFilter || undefined,
    });
  }, [fetchAuditLogs, page, pageSize, actionFilter, targetTypeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFilterChange = (setter: (v: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
        <p className="text-sm text-gray-500 mt-1">Track all admin actions on the platform</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <select
          value={actionFilter}
          onChange={(e) => {
            handleFilterChange(setActionFilter)(e.target.value);
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
        >
          <option value="">All Actions</option>
          <option value="ADMIN_LOGIN">Admin Login</option>
          <option value="SUSPEND_RESTAURANT">Suspend Restaurant</option>
          <option value="ACTIVATE_RESTAURANT">Activate Restaurant</option>
          <option value="DELETE_RESTAURANT">Delete Restaurant</option>
          <option value="UPDATE_SUBSCRIPTION">Update Subscription</option>
          <option value="ADD_STAFF">Add Staff</option>
          <option value="REMOVE_STAFF">Remove Staff</option>
          <option value="CHANGE_STAFF_ROLE">Change Staff Role</option>
          <option value="CREATE_IMPERSONATION">Create Impersonation</option>
        </select>

        <select
          value={targetTypeFilter}
          onChange={(e) => {
            handleFilterChange(setTargetTypeFilter)(e.target.value);
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
        >
          <option value="">All Target Types</option>
          <option value="RESTAURANT">Restaurant</option>
          <option value="USER">User</option>
          <option value="SUBSCRIPTION">Subscription</option>
          <option value="STAFF">Staff</option>
          <option value="IMPERSONATION">Impersonation</option>
        </select>
      </div>

      {/* Table */}
      {isLoading && auditLogs.length === 0 ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : (
        <AuditLogTable
          logs={auditLogs}
          total={auditTotal}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}

export default AuditLogPage;
