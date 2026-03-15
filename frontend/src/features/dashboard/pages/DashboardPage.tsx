import { useEffect, useState } from 'react';
import { RefreshCw, Download, AlertCircle, BarChart3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useAnalyticsStore } from '@/store/analyticsStore';
import { DateRangePicker } from '../components/DateRangePicker';
import { MetricsCards } from '../components/MetricsCards';
import { ClaimsWidget } from '../components/ClaimsWidget';
import { RevenueChart } from '../components/RevenueChart';
import { CategoryPieChart } from '../components/CategoryPieChart';
import { HourlyHeatmap } from '../components/HourlyHeatmap';
import { TopProductsTable } from '../components/TopProductsTable';
import toast from 'react-hot-toast';

export default function DashboardPage() {
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    analytics,
    loading,
    error,
    setRestaurantId,
    fetchAnalytics,
    exportOrders,
  } = useAnalyticsStore();

  const [exporting, setExporting] = useState(false);

  // Sync restaurant ID into analytics store
  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
    }
  }, [currentRestaurant?.id, setRestaurantId]);

  // Fetch analytics when restaurant ID is set
  useEffect(() => {
    if (currentRestaurant?.id) {
      void fetchAnalytics();
    }
  }, [currentRestaurant?.id, fetchAnalytics]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportOrders();
      toast.success('Orders exported successfully');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed';
      toast.error(message);
    } finally {
      setExporting(false);
    }
  };

  if (!currentRestaurant) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">{t('common.pleaseSelectRestaurant')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {t('dashboard.title')}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {t('dashboard.subtitle', { restaurant: currentRestaurant.name })}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchAnalytics}
            disabled={loading}
          >
            <RefreshCw
              className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`}
            />
            {t('dashboard.refresh')}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={exporting || loading}
          >
            <Download className="w-4 h-4 mr-2" />
            {exporting ? t('dashboard.exporting') : t('dashboard.exportCsv')}
          </Button>
        </div>
      </div>

      {/* Date Range Picker */}
      <DateRangePicker />

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-center gap-2 text-red-700">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{error}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchAnalytics}
            className="ml-auto text-red-700"
          >
            {t('common.retry')}
          </Button>
        </div>
      )}

      {/* Loading state */}
      {loading && !analytics && (
        <div className="text-center py-20 text-gray-500">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3" />
          <p>{t('dashboard.loadingAnalytics')}</p>
        </div>
      )}

      {/* Analytics content */}
      {analytics && (
        <>
          {/* Metrics Overview */}
          <MetricsCards analytics={analytics} />

          {/* Claims Widget */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ClaimsWidget restaurantId={currentRestaurant.id} />
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RevenueChart data={analytics.revenueByDay} />
            <CategoryPieChart data={analytics.categoryBreakdown} />
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <HourlyHeatmap data={analytics.revenueByHour} />
            <TopProductsTable items={analytics.topSellingItems} />
          </div>
        </>
      )}

      {/* No data state */}
      {!loading && !analytics && !error && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100">
            <BarChart3 className="h-7 w-7 text-gray-400" />
          </div>
          <p className="text-base font-semibold text-gray-900">{t('dashboard.noDataTitle')}</p>
          <p className="mt-1 text-sm text-gray-500">{t('dashboard.noDataSubtitle')}</p>
        </div>
      )}

      {/* Refresh indicator */}
      {loading && analytics && (
        <div className="fixed bottom-4 right-4 bg-white shadow-lg rounded-lg px-4 py-2 flex items-center gap-2 border border-gray-200">
          <RefreshCw className="h-4 w-4 animate-spin text-primary-500" />
          <span className="text-sm text-gray-600">{t('dashboard.refreshing')}</span>
        </div>
      )}
    </div>
  );
}
