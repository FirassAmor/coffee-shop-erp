import api from './api';
import { format } from 'date-fns';

export interface TopSellingItem {
  menuItemId: string;
  menuItemName: string;
  category: string;
  quantitySold: number;
  revenue: number;
}

export interface CategoryRevenue {
  category: string;
  revenue: number;
  orders: number;
}

export interface RevenueByDay {
  date: string;
  revenue: number;
  orders: number;
}

export interface RevenueByHour {
  hour: number;
  revenue: number;
  orders: number;
}

export interface PeakHour {
  hour: number;
  orderCount: number;
}

export interface DashboardAnalytics {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  completedOrders: number;
  cancelledOrders: number;

  totalTableSessions: number;
  averageSessionTime: number;
  tableOccupancyRate: number;
  totalTables: number;

  topSellingItems: TopSellingItem[];
  categoryBreakdown: CategoryRevenue[];
  revenueByDay: RevenueByDay[];
  revenueByHour: RevenueByHour[];
  peakHours: PeakHour[];

  previousPeriodRevenue?: number;
  revenueGrowth?: number;
}

export async function getDashboardAnalytics(
  restaurantId: string,
  startDate: Date,
  endDate: Date
): Promise<DashboardAnalytics> {
  const response = await api.get<{ analytics: DashboardAnalytics }>(
    '/analytics/dashboard',
    {
      params: {
        restaurant_id: restaurantId,
        startDate: format(startDate, 'yyyy-MM-dd'),
        endDate: format(endDate, 'yyyy-MM-dd'),
      },
    }
  );
  return response.data.analytics;
}

export async function exportOrders(
  restaurantId: string,
  startDate: Date,
  endDate: Date
): Promise<void> {
  const startStr = format(startDate, 'yyyy-MM-dd');
  const endStr = format(endDate, 'yyyy-MM-dd');

  const response = await api.get('/analytics/export/orders', {
    params: {
      restaurant_id: restaurantId,
      startDate: startStr,
      endDate: endStr,
    },
    responseType: 'blob',
  });

  const url = window.URL.createObjectURL(new Blob([response.data as BlobPart]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `orders_${startStr}_to_${endStr}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
