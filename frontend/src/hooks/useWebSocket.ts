import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { websocketService } from '@/services/websocketService';

export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const tokens = useAuthStore((s) => s.tokens);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const currentRestaurant = useRestaurantStore((s) => s.currentRestaurant);

  useEffect(() => {
    if (!isAuthenticated || !tokens?.accessToken) {
      websocketService.disconnect();
      return;
    }

    websocketService.connect(tokens.accessToken);

    const unsubConnection = websocketService.onConnectionChange(setIsConnected);

    return () => {
      unsubConnection();
      websocketService.disconnect();
    };
  }, [isAuthenticated, tokens?.accessToken, currentRestaurant?.id]);

  return { isConnected };
}
