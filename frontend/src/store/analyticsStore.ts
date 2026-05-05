import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
  getDashboardAnalytics,
  exportOrders,
  type DashboardAnalytics,
  type CsvTranslations,
} from '@/services/analyticsService';
import { startOfDay, endOfDay, subDays } from 'date-fns';

interface AnalyticsState {
  analytics: DashboardAnalytics | null;
  loading: boolean;
  error: string | null;

  // Date range
  startDate: Date;
  endDate: Date;

  // Restaurant context
  restaurantId: string | null;

  // Actions
  setRestaurantId: (id: string | null) => void;
  fetchAnalytics: () => Promise<void>;
  setDateRange: (startDate: Date, endDate: Date) => void;
  exportOrders: (filePrefix?: string, translations?: CsvTranslations) => Promise<void>;
}

export const useAnalyticsStore = create<AnalyticsState>()(
  devtools(
    (set, get) => ({
      analytics: null,
      loading: false,
      error: null,

      // Default: last 7 days
      startDate: startOfDay(subDays(new Date(), 7)),
      endDate: endOfDay(new Date()),

      restaurantId: null,

      setRestaurantId: (id) => {
        set({ restaurantId: id });
      },

      fetchAnalytics: async () => {
        const { restaurantId, startDate, endDate } = get();
        if (!restaurantId) {
          return;
        }

        set({ loading: true, error: null });

        try {
          const analytics = await getDashboardAnalytics(restaurantId, startDate, endDate);
          set({ analytics, loading: false });
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to fetch analytics',
            loading: false,
          });
        }
      },

      setDateRange: (startDate, endDate) => {
        set({ startDate, endDate });
        void get().fetchAnalytics();
      },

      exportOrders: async (filePrefix?: string, translations?: CsvTranslations) => {
        const { restaurantId, startDate, endDate } = get();
        if (!restaurantId) {
          throw new Error('No restaurant selected');
        }

        await exportOrders(restaurantId, startDate, endDate, filePrefix, translations);
      },
    }),
    { name: 'analytics-store' }
  )
);
