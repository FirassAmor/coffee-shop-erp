import { useEffect, useState, useCallback } from 'react';
import { Select } from '@/components/ui/Select';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import { AuditLogTable } from '../components/AuditLogTable';

export function AuditLogPage() {
  const { t } = useTranslation();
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
        <h1 className="text-2xl font-bold text-gray-900">{t('admin.auditLogs.title')}</h1>
        <p className="text-sm text-gray-500 mt-1">{t('admin.auditLogs.subtitle')}</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Select
          value={actionFilter}
          onChange={(e) => {
            handleFilterChange(setActionFilter)(e.target.value);
          }}
        >
          <option value="">{t('admin.auditLogs.allActions')}</option>
          <option value="ADMIN_LOGIN">{t('admin.auditLogs.actionAdminLogin')}</option>
          <option value="SUSPEND_RESTAURANT">{t('admin.auditLogs.actionSuspendRestaurant')}</option>
          <option value="ACTIVATE_RESTAURANT">
            {t('admin.auditLogs.actionActivateRestaurant')}
          </option>
          <option value="DELETE_RESTAURANT">{t('admin.auditLogs.actionDeleteRestaurant')}</option>
          <option value="UPDATE_SUBSCRIPTION">
            {t('admin.auditLogs.actionUpdateSubscription')}
          </option>
          <option value="ADD_STAFF">{t('admin.auditLogs.actionAddStaff')}</option>
          <option value="REMOVE_STAFF">{t('admin.auditLogs.actionRemoveStaff')}</option>
          <option value="CHANGE_STAFF_ROLE">{t('admin.auditLogs.actionChangeStaffRole')}</option>
          <option value="CREATE_IMPERSONATION">
            {t('admin.auditLogs.actionCreateImpersonation')}
          </option>
        </Select>

        <Select
          value={targetTypeFilter}
          onChange={(e) => {
            handleFilterChange(setTargetTypeFilter)(e.target.value);
          }}
        >
          <option value="">{t('admin.auditLogs.allTargetTypes')}</option>
          <option value="RESTAURANT">{t('admin.auditLogs.targetRestaurant')}</option>
          <option value="USER">{t('admin.auditLogs.targetUser')}</option>
          <option value="SUBSCRIPTION">{t('admin.auditLogs.targetSubscription')}</option>
          <option value="STAFF">{t('admin.auditLogs.targetStaff')}</option>
          <option value="IMPERSONATION">{t('admin.auditLogs.targetImpersonation')}</option>
        </Select>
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
