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
  stats: {
    totalOrders: number;
    totalRevenue: number;
    ordersToday: number;
    revenueToday: number;
    activeOrders: number;
    tablesInUse: number;
  };
}

interface RecentOrdersResponse {
  orders: Order[];
}

export const dashboardService = {
  /**
   * Get dashboard stats for a restaurant
   */
  async getStats(restaurantId: string): Promise<DashboardStats> {
    const response = await api.get<RestaurantStatsResponse>(
      `/restaurants/${restaurantId}/stats`
    );

    const { stats } = response.data;

    // Calculate changes (mock for now since we don't have historical data)
    const revenueChange = stats.revenueToday > 0 ? 12 : 0;
    const ordersChange = stats.ordersToday > 0 ? 3 : 0;

    return {
      todayRevenue: stats.revenueToday / 100, // Convert from cents
      activeOrders: stats.activeOrders,
      tablesOccupied: stats.tablesInUse,
      totalTables: 15, // Will be fetched from tables endpoint
      averageOrderValue: stats.ordersToday > 0
        ? (stats.revenueToday / stats.ordersToday) / 100
        : 0,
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
    return response.data.orders || [];
  },

  /**
   * Get table stats
   */
  async getTableStats(restaurantId: string): Promise<{ occupied: number; total: number }> {
    const response = await api.get<{ tables: { status: string }[] }>('/tables', {
      params: { restaurant_id: restaurantId },
    });

    const tables = response.data.tables || [];
    const occupied = tables.filter(t => t.status === 'occupied').length;

    return {
      occupied,
      total: tables.length,
    };
  },

  /**
   * Get popular items (placeholder - would need a dedicated endpoint)
   */
  async getPopularItems(restaurantId: string): Promise<PopularItem[]> {
    // For now, return empty array since we don't have this endpoint
    // In the future, this would call /restaurants/:id/popular-items
    return [];
  },
};

export default dashboardService;
