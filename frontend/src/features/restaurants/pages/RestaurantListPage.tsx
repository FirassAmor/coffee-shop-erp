import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useAuthStore } from '@/store/authStore';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Restaurant, SubscriptionTier, SubscriptionStatus } from '@/types/restaurant';

export function RestaurantListPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { restaurants, fetchRestaurants, fetchMyRestaurants, deleteRestaurant, isLoading, error } =
    useRestaurantStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [tierFilter, setTierFilter] = useState<SubscriptionTier | ''>('');
  const [statusFilter, setStatusFilter] = useState<SubscriptionStatus | ''>('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const isAdmin = user?.role === 'SUPER_ADMIN';

  useEffect(() => {
    if (isAdmin) {
      void fetchRestaurants();
    } else {
      void fetchMyRestaurants();
    }
  }, [isAdmin, fetchRestaurants, fetchMyRestaurants]);

  const handleDelete = async (id: string) => {
    try {
      await deleteRestaurant(id);
    } catch {
      // Error handled in store
    } finally {
      setDeleteTarget(null);
    }
  };

  // Filter restaurants
  const filteredRestaurants = restaurants.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.slug.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTier = !tierFilter || r.subscriptionTier === tierFilter;
    const matchesStatus = !statusFilter || r.subscriptionStatus === statusFilter;
    return matchesSearch && matchesTier && matchesStatus;
  });

  if (isLoading && restaurants.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isAdmin ? 'All Restaurants' : 'My Restaurants'}
            </h1>
            <p className="mt-1 text-gray-600">
              {isAdmin ? 'Manage all restaurants in the system' : 'Manage your restaurants'}
            </p>
          </div>
          {isAdmin && (
            <Button
              onClick={() => {
                navigate('/admin/restaurants/new');
              }}
            >
              Create Restaurant
            </Button>
          )}
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="py-4">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-0 sm:min-w-[200px]">
                <Input
                  placeholder="Search restaurants..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                  }}
                />
              </div>
              <select
                value={tierFilter}
                onChange={(e) => {
                  setTierFilter(e.target.value as SubscriptionTier | '');
                }}
                className="rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
              >
                <option value="">All Tiers</option>
                <option value="FREE">Free</option>
                <option value="BASIC">Basic</option>
                <option value="PREMIUM">Premium</option>
                <option value="ENTERPRISE">Enterprise</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as SubscriptionStatus | '');
                }}
                className="rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="TRIAL">Trial</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Error */}
        {error && <div className="mb-6 rounded-lg bg-red-50 p-4 text-red-700">{error}</div>}

        {/* Restaurant List */}
        {filteredRestaurants.length === 0 ? (
          <div className="rounded-lg bg-white py-12 text-center shadow">
            <p className="text-gray-500">
              {restaurants.length === 0
                ? 'No restaurants found'
                : 'No restaurants match your filters'}
            </p>
            {isAdmin && restaurants.length === 0 && (
              <Button
                className="mt-4"
                onClick={() => {
                  navigate('/admin/restaurants/new');
                }}
              >
                Create Your First Restaurant
              </Button>
            )}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredRestaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                isAdmin={isAdmin}
                onDelete={() => {
                  setDeleteTarget({ id: restaurant.id, name: restaurant.name });
                }}
              />
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Restaurant"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => deleteTarget && handleDelete(deleteTarget.id)}
        onCancel={() => {
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

// Restaurant Card Component
interface RestaurantCardProps {
  restaurant: Restaurant;
  isAdmin: boolean;
  onDelete: () => void;
}

function RestaurantCard({ restaurant, isAdmin, onDelete }: RestaurantCardProps) {
  const getTierColor = (tier: SubscriptionTier) => {
    switch (tier) {
      case 'FREE':
        return 'bg-gray-100 text-gray-800';
      case 'BASIC':
        return 'bg-blue-100 text-blue-800';
      case 'PREMIUM':
        return 'bg-purple-100 text-purple-800';
      case 'ENTERPRISE':
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  const getStatusColor = (status: SubscriptionStatus) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-green-100 text-green-800';
      case 'TRIAL':
        return 'bg-yellow-100 text-yellow-800';
      case 'SUSPENDED':
        return 'bg-red-100 text-red-800';
      case 'CANCELLED':
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-lg">
      {/* Cover Image */}
      <div className="relative h-32 bg-gradient-to-r from-primary-500 to-primary-600">
        {restaurant.coverImageUrl && (
          <img src={restaurant.coverImageUrl} alt="" className="h-full w-full object-cover" />
        )}
        {/* Logo */}
        <div className="absolute -bottom-6 left-4">
          <div className="h-16 w-16 rounded-lg bg-white shadow-lg flex items-center justify-center overflow-hidden">
            {restaurant.logoUrl ? (
              <img
                src={restaurant.logoUrl}
                alt={restaurant.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-2xl font-bold text-gray-400">{restaurant.name[0]}</span>
            )}
          </div>
        </div>

        {/* Status Badge */}
        <div className="absolute top-2 right-2 flex gap-2">
          <span
            className={`rounded-full px-2 py-1 text-xs font-medium ${getStatusColor(restaurant.subscriptionStatus)}`}
          >
            {restaurant.subscriptionStatus}
          </span>
        </div>
      </div>

      <CardContent className="pt-8">
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-gray-900">{restaurant.name}</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${getTierColor(restaurant.subscriptionTier)}`}
            >
              {restaurant.subscriptionTier}
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            {restaurant.address.city}, {restaurant.address.state}
          </p>
        </div>

        {/* Stats */}
        <div className="mb-4 grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-lg bg-gray-50 p-2">
            <p className="font-semibold text-gray-900">{restaurant.tableCount}</p>
            <p className="text-gray-500">Tables</p>
          </div>
          <div className="rounded-lg bg-gray-50 p-2">
            <p className="font-semibold text-gray-900">{restaurant.isActive ? 'Yes' : 'No'}</p>
            <p className="text-gray-500">Active</p>
          </div>
          <div className="rounded-lg bg-gray-50 p-2">
            <p className="font-semibold text-gray-900">
              {restaurant.onboardingCompleted ? 'Yes' : 'No'}
            </p>
            <p className="text-gray-500">Setup</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Link to={`/restaurants/${restaurant.id}/settings`} className="flex-1">
            <Button variant="outline" className="w-full">
              Settings
            </Button>
          </Link>
          <Link to={`/restaurants/${restaurant.id}`} className="flex-1">
            <Button className="w-full">View</Button>
          </Link>
          {isAdmin && (
            <Button variant="ghost" onClick={onDelete}>
              Delete
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default RestaurantListPage;
