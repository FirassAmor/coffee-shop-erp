import { useEffect, useState, useCallback } from 'react';
import { useAdminStore } from '../store/adminStore';
import { RestaurantTable } from '../components/RestaurantTable';
import { CreateRestaurantModal } from '../components/CreateRestaurantModal';

export function RestaurantListPage() {
  const restaurants = useAdminStore((s) => s.restaurants);
  const total = useAdminStore((s) => s.restaurantTotal);
  const isLoading = useAdminStore((s) => s.isLoading);
  const fetchRestaurants = useAdminStore((s) => s.fetchRestaurants);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const pageSize = 20;

  const loadData = useCallback(() => {
    void fetchRestaurants({
      page,
      pageSize,
      status: statusFilter || undefined,
      search: search || undefined,
    });
  }, [fetchRestaurants, page, pageSize, statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset page on filter change
  const handleStatusChange = (status: string) => {
    setStatusFilter(status);
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Restaurants</h1>
          <p className="text-sm text-gray-500 mt-1">Manage all restaurants on the platform</p>
        </div>
        <button
          onClick={() => {
            setShowCreateModal(true);
          }}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          Create Restaurant
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Search restaurants..."
          value={search}
          onChange={(e) => {
            handleSearch(e.target.value);
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm w-full sm:w-72"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            handleStatusChange(e.target.value);
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      {/* Table */}
      {isLoading && restaurants.length === 0 ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : (
        <RestaurantTable
          restaurants={restaurants}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      )}

      <CreateRestaurantModal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
        }}
        onCreated={loadData}
      />
    </div>
  );
}

export default RestaurantListPage;
