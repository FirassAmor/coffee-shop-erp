import api from './api';
import type { Order } from '@/types';

export interface DashboardStats {
  todayRevenue: number;
  activeOrders: number;
  tablesOccupied: number;
  totalTables: number;
  averageOrderValue: number;
  revenueChange: number;
  ordersChange: number;
}

export interface PopularItem {
  id: string;
  name: string;
  quantity: number;
  revenue: number;
}

interface RestaurantStatsResponse {
  restaurantId: string;
  from?: string;
  to?: string;
  stats: {
    totalOrders: number;
    completedOrders?: number;
    ordersToday: number;
    revenueToday: number;
    activeOrders: number;
    tablesInUse: number;
    averageOrder?: number;
  };
  previousPeriod?: {
    totalOrders: number;
    totalRevenue: number;
  };
}

interface RecentOrdersResponse {
  orders: Order[];
}

export type DashboardPeriod = 'today' | 'yesterday' | 'last7' | 'last30' | 'thisMonth';

export function getDateRangeForPeriod(period: DashboardPeriod): { from: string; to: string } {
  const now = new Date();
  const to = new Date(now);
  const from = new Date(now);
  to.setHours(23, 59, 59, 999);
  from.setHours(0, 0, 0, 0);

  switch (period) {
    case 'today':
      break;
    case 'yesterday':
      from.setDate(from.getDate() - 1);
      to.setDate(to.getDate() - 1);
      break;
    case 'last7':
      from.setDate(from.getDate() - 6);
      break;
    case 'last30':
      from.setDate(from.getDate() - 29);
      break;
    case 'thisMonth':
      from.setDate(1);
      break;
    default:
      break;
  }
  return {
    from: from.toISOString().slice(0, 19) + 'Z',
    to: to.toISOString().slice(0, 19) + 'Z',
  };
}

export const dashboardService = {
  /**
   * Get dashboard stats for a restaurant. Optional from/to as ISO date strings for date range.
   */
  async getStats(
    restaurantId: string,
    options?: { from?: string; to?: string }
  ): Promise<DashboardStats> {
    const params: Record<string, string> = {};
    if (options?.from) {
      params['from'] = options.from;
    }
    if (options?.to) {
      params['to'] = options.to;
    }

    const response = await api.get<RestaurantStatsResponse>(`/restaurants/${restaurantId}/stats`, {
      params: Object.keys(params).length ? params : undefined,
    });

    const { stats, previousPeriod } = response.data;
    const fulfilledOrders = stats.completedOrders ?? stats.ordersToday;
    const avgOrderCents =
      stats.averageOrder ??
      (fulfilledOrders > 0 ? Math.round(stats.revenueToday / fulfilledOrders) : 0);

    let revenueChange = 0;
    let ordersChange = 0;
    if (previousPeriod) {
      if (previousPeriod.totalRevenue > 0) {
        revenueChange = Math.round(
          ((stats.revenueToday - previousPeriod.totalRevenue) / previousPeriod.totalRevenue) * 100
        );
      } else if (stats.revenueToday > 0) {
        revenueChange = 100;
      }
      if (previousPeriod.totalOrders > 0) {
        ordersChange = Math.round(
          ((fulfilledOrders - previousPeriod.totalOrders) / previousPeriod.totalOrders) * 100
        );
      } else if (fulfilledOrders > 0) {
        ordersChange = 100;
      }
    }

    return {
      todayRevenue: stats.revenueToday / 100, // Convert from cents
      activeOrders: stats.activeOrders,
      tablesOccupied: stats.tablesInUse,
      totalTables: 0, // Filled by caller from getTableStats
      averageOrderValue: avgOrderCents / 100,
      revenueChange,
      ordersChange,
    };
  },

  /**
   * Get recent orders for the dashboard
   */
  async getRecentOrders(restaurantId: string, limit = 5): Promise<Order[]> {
    const response = await api.get<RecentOrdersResponse>('/orders', {
      params: {
        restaurant_id: restaurantId,
        limit,
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return response.data.orders || [];
  },

  /**
   * Get table stats
   */
  async getTableStats(restaurantId: string): Promise<{ occupied: number; total: number }> {
    const response = await api.get<{ tables: { status: string }[] }>('/tables', {
      params: { restaurant_id: restaurantId },
    });

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const tables = response.data.tables || [];
    const occupied = tables.filter((t) => t.status === 'occupied').length;

    return {
      occupied,
      total: tables.length,
    };
  },

  /**
   * Get popular items for a date range (completed orders only).
   */
  async getPopularItems(
    restaurantId: string,
    options?: { from?: string; to?: string; limit?: number }
  ): Promise<PopularItem[]> {
    const params: Record<string, string | number> = {};
    if (options?.from) {
      params['from'] = options.from;
    }
    if (options?.to) {
      params['to'] = options.to;
    }
    if (options?.limit !== undefined) {
      params['limit'] = options.limit;
    }
    const response = await api.get<{
      items: { menu_item_id: string; name: string; quantity: number; revenue: number }[];
    }>(`/restaurants/${restaurantId}/sales/popular-items`, {
      params: Object.keys(params).length ? params : undefined,
    });
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const items = response.data.items ?? [];
    return items.map((it) => ({
      id: it.menu_item_id,
      name: it.name,
      quantity: it.quantity,
      revenue: it.revenue,
    }));
  },
};

export default dashboardService;
