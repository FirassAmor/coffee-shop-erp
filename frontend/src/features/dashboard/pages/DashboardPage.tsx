import { useEffect, useState, useCallback } from 'react';
import { DollarSign, ShoppingCart, Users, TrendingUp, Loader2, RefreshCw, AlertCircle, Calendar } from 'lucide-react';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useRestaurantStore } from '@/store/restaurantStore';
import {
  dashboardService,
  type DashboardStats,
  type DashboardPeriod,
  type PopularItem,
  getDateRangeForPeriod,
} from '@/services/dashboardService';
import type { Order } from '@/types';

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7', label: 'Last 7 Days' },
  { value: 'last30', label: 'Last 30 Days' },
  { value: 'thisMonth', label: 'This Month' },
];

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.floor(diffHours / 24)}d ago`;
}

const orderStatusColors: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-blue-100 text-blue-800',
  preparing: 'bg-purple-100 text-purple-800',
  ready: 'bg-green-100 text-green-800',
  completed: 'bg-gray-100 text-gray-600',
  cancelled: 'bg-red-100 text-red-800',
};

function periodLabel(period: DashboardPeriod): string {
  return PERIOD_OPTIONS.find((o) => o.value === period)?.label ?? period;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [popularItems, setPopularItems] = useState<PopularItem[]>([]);
  const [period, setPeriod] = useState<DashboardPeriod>('today');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { currentRestaurant } = useRestaurantStore();

  const fetchDashboardData = useCallback(async () => {
    if (!currentRestaurant?.id) return;

    setIsLoading(true);
    setError(null);

    const { from, to } = getDateRangeForPeriod(period);

    try {
      const [statsData, tableData, ordersData, popularData] = await Promise.all([
        dashboardService.getStats(currentRestaurant.id, { from, to }),
        dashboardService.getTableStats(currentRestaurant.id),
        dashboardService.getRecentOrders(currentRestaurant.id, 5),
        dashboardService.getPopularItems(currentRestaurant.id, { from, to, limit: 10 }),
      ]);

      setStats({
        ...statsData,
        tablesOccupied: tableData.occupied,
        totalTables: tableData.total,
      });
      setRecentOrders(ordersData);
      setPopularItems(popularData);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load dashboard data';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [currentRestaurant?.id, period]);

  useEffect(() => {
    fetchDashboardData();

    // Refresh every 30 seconds
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  if (!currentRestaurant) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">Please select a restaurant first</p>
        </div>
      </div>
    );
  }

  const periodTitle = period === 'today' ? "Today's" : periodLabel(period);
  const statCards = stats
    ? [
        {
          name: `${periodTitle} Revenue`,
          value: formatCurrency(stats.todayRevenue),
          change:
            stats.revenueChange !== 0
              ? stats.revenueChange > 0
                ? `+${stats.revenueChange}%`
                : `${stats.revenueChange}%`
              : '—',
          changeColor:
            stats.revenueChange > 0 ? 'text-green-600' : stats.revenueChange < 0 ? 'text-red-600' : 'text-gray-500',
          icon: DollarSign,
        },
        {
          name: 'Active Orders',
          value: stats.activeOrders.toString(),
          change:
            stats.ordersChange !== 0
              ? stats.ordersChange > 0
                ? `+${stats.ordersChange}%`
                : `${stats.ordersChange}%`
              : '—',
          changeColor:
            stats.ordersChange > 0 ? 'text-green-600' : stats.ordersChange < 0 ? 'text-red-600' : 'text-gray-500',
          icon: ShoppingCart,
        },
        {
          name: 'Tables Occupied',
          value: `${stats.tablesOccupied}/${stats.totalTables}`,
          change: stats.totalTables > 0
            ? `${Math.round((stats.tablesOccupied / stats.totalTables) * 100)}%`
            : '0%',
          changeColor: 'text-blue-600',
          icon: Users,
        },
        {
          name: 'Avg Order Value',
          value: formatCurrency(stats.averageOrderValue),
          change: '—',
          changeColor: 'text-gray-500',
          icon: TrendingUp,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-gray-500">
            Welcome back! Here&apos;s what&apos;s happening at {currentRestaurant.name}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-gray-500" />
            <select
              className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              value={period}
              onChange={(e) => setPeriod(e.target.value as DashboardPeriod)}
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <Button variant="outline" size="sm" onClick={fetchDashboardData} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-center gap-2 text-red-700">
          <AlertCircle className="h-5 w-5" />
          {error}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setError(null)}
            className="ml-auto text-red-700"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Loading state for stats */}
      {isLoading && !stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} padding="md">
              <div className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-24 mb-3" />
                <div className="h-8 bg-gray-200 rounded w-20 mb-2" />
                <div className="h-4 bg-gray-200 rounded w-16" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Stats Grid */}
      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat) => (
            <Card key={stat.name} padding="md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">{stat.name}</p>
                  <p className="mt-1 text-2xl font-semibold text-gray-900">{stat.value}</p>
                  <p className={`mt-1 text-sm ${stat.changeColor}`}>{stat.change}</p>
                </div>
                <div className="p-3 bg-primary-100 rounded-lg">
                  <stat.icon className="h-6 w-6 text-primary-600" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Recent Orders & Popular Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Recent Orders"
            description="Latest orders from customers"
          />
          <CardContent>
            {isLoading && recentOrders.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
              </div>
            ) : recentOrders.length > 0 ? (
              <div className="space-y-3">
                {recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="font-mono text-sm font-medium text-gray-900">
                        #{order.orderNumber.slice(-4)}
                      </div>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          orderStatusColors[order.status.toLowerCase()] || 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-gray-900">
                        {formatCurrency(order.total / 100)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatTimeAgo(order.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <ShoppingCart className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p>No recent orders</p>
                <p className="text-sm">Orders will appear here when customers place them</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Popular Items"
            description={period === 'today' ? 'Best selling items today' : `Best selling items (${periodLabel(period)})`}
          />
          <CardContent>
            {isLoading && popularItems.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
              </div>
            ) : popularItems.length > 0 ? (
              <div className="space-y-3">
                {popularItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.name}</p>
                      <p className="text-xs text-gray-500">{item.quantity} sold</p>
                    </div>
                    <p className="text-sm font-medium text-gray-900">
                      {formatCurrency(item.revenue / 100)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <TrendingUp className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p>No data available</p>
                <p className="text-sm">Popular items will appear when orders are completed</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
