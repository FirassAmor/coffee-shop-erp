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
  const response = await api.get<{ analytics: DashboardAnalytics }>('/analytics/dashboard', {
    params: {
      restaurant_id: restaurantId,
      startDate: format(startDate, 'yyyy-MM-dd'),
      endDate: format(endDate, 'yyyy-MM-dd'),
    },
  });
  return response.data.analytics;
}

export interface CsvTranslations {
  headers: string[];
  statuses: Record<string, string>;
  sources: Record<string, string>;
  paymentMethods: Record<string, string>;
}

function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let inQuotes = false;
  let cell = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cell);
      cell = '';
    } else {
      cell += ch ?? '';
    }
  }
  cells.push(cell);
  return cells;
}

function toCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function exportOrders(
  restaurantId: string,
  startDate: Date,
  endDate: Date,
  filePrefix = 'orders',
  translations?: CsvTranslations
): Promise<void> {
  const startStr = format(startDate, 'yyyy-MM-dd');
  const endStr = format(endDate, 'yyyy-MM-dd');

  const response = await api.get<string>('/analytics/export/orders', {
    params: {
      restaurant_id: restaurantId,
      startDate: startStr,
      endDate: endStr,
    },
    responseType: 'text',
  });

  let csvText = response.data;

  if (translations) {
    const lines = csvText.split('\n');
    const result: string[] = [];

    // Replace header row
    if (lines.length > 0) {
      result.push(translations.headers.map(toCsvCell).join(','));
    }

    // Translate data rows
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line?.trim()) {
        if (line !== undefined) {
          result.push(line);
        }
        continue;
      }
      const cells = parseCsvRow(line);
      // col 4: Status
      const key4 = cells[4];
      if (key4 !== undefined) {
        const v = translations.statuses[key4];
        if (v !== undefined) {
          cells[4] = v;
        }
      }
      // col 5: Source
      const key5 = cells[5];
      if (key5 !== undefined) {
        const v = translations.sources[key5];
        if (v !== undefined) {
          cells[5] = v;
        }
      }
      // col 7: Payment Method
      const key7 = cells[7];
      if (key7 !== undefined) {
        const v = translations.paymentMethods[key7];
        if (v !== undefined) {
          cells[7] = v;
        }
      }
      result.push(cells.map(toCsvCell).join(','));
    }

    csvText = result.join('\n');
  }

  const blob = new Blob(['\uFEFF' + csvText], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filePrefix}_${startStr}_to_${endStr}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
