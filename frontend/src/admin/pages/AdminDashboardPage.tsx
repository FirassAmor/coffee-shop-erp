import { useEffect } from 'react';
import { useAdminStore } from '../store/adminStore';
import { AdminStatsCards } from '../components/AdminStatsCards';

export function AdminDashboardPage() {
  const stats = useAdminStore((s) => s.stats);
  const isLoading = useAdminStore((s) => s.isLoading);
  const fetchStats = useAdminStore((s) => s.fetchStats);
  const admin = useAdminStore((s) => s.admin);

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">Welcome back, {admin?.fullName ?? admin?.email}</p>
      </div>

      {isLoading && !stats ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : stats ? (
        <>
          <AdminStatsCards stats={stats} />

          {/* Subscription breakdown */}
          {stats.subscriptionBreakdown && Object.keys(stats.subscriptionBreakdown).length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Subscription Breakdown</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {Object.entries(stats.subscriptionBreakdown).map(([plan, count]) => (
                  <div key={plan} className="text-center p-4 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-gray-900">{count}</p>
                    <p className="text-sm text-gray-500 capitalize mt-1">{plan}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-12 text-gray-500">Failed to load dashboard data</div>
      )}
    </div>
  );
}

export default AdminDashboardPage;
