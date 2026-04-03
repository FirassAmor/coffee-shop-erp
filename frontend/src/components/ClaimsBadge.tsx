import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { useClaimStore } from '@/store/claimStore';
import { useRestaurantStore } from '@/store/restaurantStore';

export function ClaimsBadge() {
  const navigate = useNavigate();
  const currentRestaurant = useRestaurantStore((s) => s.currentRestaurant);
  const stats = useClaimStore((s) => s.stats);
  const fetchStats = useClaimStore((s) => s.fetchStats);

  useEffect(() => {
    if (!currentRestaurant?.id) {
      return;
    }
    void fetchStats(currentRestaurant.id);
    const interval = setInterval(() => {
      void fetchStats(currentRestaurant.id);
    }, 30000);
    return () => {
      clearInterval(interval);
    };
  }, [currentRestaurant?.id, fetchStats]);

  const pendingCount = stats?.pendingClaims ?? 0;

  return (
    <button
      onClick={() => {
        navigate('/claims');
      }}
      className="relative p-2 text-gray-500 hover:text-gray-700 transition-colors"
      title="Claims"
    >
      <ClipboardList className="h-5 w-5" />
      {pendingCount > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center h-4 min-w-[16px] px-1 text-[10px] font-bold text-white bg-red-500 rounded-full">
          {pendingCount > 99 ? '99+' : pendingCount}
        </span>
      )}
    </button>
  );
}
