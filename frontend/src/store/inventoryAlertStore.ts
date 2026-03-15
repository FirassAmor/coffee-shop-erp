import { create } from 'zustand';
import { ingredientService, inventoryDashboardService } from '@/services/inventoryService';
import type {
  StockAlerts,
  InventoryDashboard,
} from '@/types/inventory';

export type AlertSeverity = 'critical' | 'low';

export interface AlertNotification {
  id: string;
  type: AlertSeverity;
  itemType: 'INGREDIENT' | 'SUPPLY';
  itemId: string;
  itemName: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

interface InventoryAlertState {
  // State
  alerts: StockAlerts | null;
  dashboard: InventoryDashboard | null;
  notifications: AlertNotification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  lastFetchedAt: string | null;

  // Actions
  fetchAlerts: (restaurantId: string) => Promise<void>;
  fetchDashboard: (restaurantId: string) => Promise<void>;
  markAsRead: (notificationId: string) => void;
  markAllAsRead: () => void;
  dismissNotification: (notificationId: string) => void;
  clearAll: () => void;
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  alerts: null,
  dashboard: null,
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  error: null,
  lastFetchedAt: null,
};

// Helper to generate notifications from alerts
const generateNotifications = (alerts: StockAlerts): AlertNotification[] => {
  const now = new Date().toISOString();
  const notifications: AlertNotification[] = [];

  // Critical alerts (out of stock)
  alerts.critical.forEach((alert) => {
    notifications.push({
      id: `critical-${alert.id}`,
      type: 'critical',
      itemType: 'INGREDIENT',
      itemId: alert.id,
      itemName: alert.name,
      message: `${alert.name} is out of stock!`,
      createdAt: now,
      isRead: false,
    });
  });

  // Low stock alerts
  alerts.low.forEach((alert) => {
    notifications.push({
      id: `low-${alert.id}`,
      type: 'low',
      itemType: 'INGREDIENT',
      itemId: alert.id,
      itemName: alert.name,
      message: `${alert.name} is running low (${alert.currentPortions}/${alert.minimumPortions} portions)`,
      createdAt: now,
      isRead: false,
    });
  });

  return notifications;
};

export const useInventoryAlertStore = create<InventoryAlertState>((set, get) => ({
  ...initialState,

  // Fetch alerts
  fetchAlerts: async (restaurantId: string) => {
    set({ isLoading: true, error: null });
    try {
      const alerts = await ingredientService.getAlerts(restaurantId);
      const notifications = generateNotifications(alerts);
      
      // Merge with existing notifications to preserve read state
      const existingNotifications = get().notifications;
      const mergedNotifications = notifications.map((newNotif) => {
        const existing = existingNotifications.find((n) => n.id === newNotif.id);
        return existing ? { ...newNotif, isRead: existing.isRead } : newNotif;
      });

      const unreadCount = mergedNotifications.filter((n) => !n.isRead).length;

      set({
        alerts,
        notifications: mergedNotifications,
        unreadCount,
        isLoading: false,
        lastFetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch alerts';
      set({ error: message, isLoading: false });
    }
  },

  // Fetch dashboard
  fetchDashboard: async (restaurantId: string) => {
    set({ isLoading: true, error: null });
    try {
      const dashboard = await inventoryDashboardService.get(restaurantId);
      set({
        dashboard,
        isLoading: false,
        lastFetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch dashboard';
      set({ error: message, isLoading: false });
    }
  },

  // Mark notification as read
  markAsRead: (notificationId: string) => {
    set((state) => {
      const notifications = state.notifications.map((n) =>
        n.id === notificationId ? { ...n, isRead: true } : n
      );
      const unreadCount = notifications.filter((n) => !n.isRead).length;
      return { notifications, unreadCount };
    });
  },

  // Mark all as read
  markAllAsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));
  },

  // Dismiss notification
  dismissNotification: (notificationId: string) => {
    set((state) => {
      const notifications = state.notifications.filter((n) => n.id !== notificationId);
      const unreadCount = notifications.filter((n) => !n.isRead).length;
      return { notifications, unreadCount };
    });
  },

  // Clear all notifications
  clearAll: () => {
    set({ notifications: [], unreadCount: 0 });
  },

  // Clear error
  clearError: () => { set({ error: null }); },

  // Reset store
  reset: () => { set(initialState); },
}));

// Selector hooks
export const useAlerts = () => useInventoryAlertStore((state) => state.alerts);
export const useInventoryDashboard = () => useInventoryAlertStore((state) => state.dashboard);
export const useNotifications = () => useInventoryAlertStore((state) => state.notifications);
export const useUnreadCount = () => useInventoryAlertStore((state) => state.unreadCount);
export const useAlertLoading = () => useInventoryAlertStore((state) => state.isLoading);
export const useAlertError = () => useInventoryAlertStore((state) => state.error);

// Computed selectors
export const useCriticalAlerts = () =>
  useInventoryAlertStore((state) => state.alerts?.critical ?? []);

export const useLowStockAlerts = () =>
  useInventoryAlertStore((state) => state.alerts?.low ?? []);

export const useUnreadNotifications = () =>
  useInventoryAlertStore((state) =>
    state.notifications.filter((n) => !n.isRead)
  );

export const useCriticalNotifications = () =>
  useInventoryAlertStore((state) =>
    state.notifications.filter((n) => n.type === 'critical')
  );

export const useHasAlerts = () =>
  useInventoryAlertStore((state) =>
    (state.alerts?.summary.totalCritical ?? 0) + (state.alerts?.summary.totalLow ?? 0) > 0
  );

export const useDashboardSummary = () =>
  useInventoryAlertStore((state) => state.dashboard?.summary ?? null);
