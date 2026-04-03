import { useEffect, useState } from 'react';
import { RefreshCw, Download, AlertCircle, BarChart3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useAnalyticsStore } from '@/store/analyticsStore';
import { type CsvTranslations } from '@/services/analyticsService';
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
  const { analytics, loading, error, setRestaurantId, fetchAnalytics, exportOrders } =
    useAnalyticsStore();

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
      const csvTranslations: CsvTranslations = {
        headers: [
          t('dashboard.csv.orderId'),
          t('dashboard.csv.createdAt'),
          t('dashboard.csv.table'),
          t('dashboard.csv.customer'),
          t('dashboard.csv.status'),
          t('dashboard.csv.source'),
          t('dashboard.csv.total'),
          t('dashboard.csv.paymentMethod'),
          t('dashboard.csv.paidAt'),
        ],
        statuses: {
          pending:   t('orders.pending'),
          confirmed: t('orders.confirmed'),
          preparing: t('orders.preparing'),
          ready:     t('orders.ready'),
          served:    t('orders.served'),
          completed: t('orders.completed'),
          cancelled: t('orders.cancelled'),
        },
        sources: {
          QR_SCAN:     t('orders.source.QR_SCAN'),
          COUNTER:     t('orders.source.COUNTER'),
          PHONE:       t('orders.source.PHONE'),
          ONLINE:      t('orders.source.ONLINE'),
          THIRD_PARTY: t('orders.source.THIRD_PARTY'),
        },
        paymentMethods: {
          cash:   t('orders.paymentMethod.cash'),
          card:   t('orders.paymentMethod.card'),
          mobile: t('orders.paymentMethod.mobile'),
          check:  t('orders.paymentMethod.check'),
          other:  t('orders.paymentMethod.other'),
        },
      };
      await exportOrders(t('dashboard.exportFilename'), csvTranslations);
      toast.success(t('dashboard.toast.exported'));
    } catch (err) {
      const message = err instanceof Error ? err.message : t('common.error');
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
    <div className="space-y-6 -mt-2">
      {/* ── Hero header banner ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 px-6 py-6 shadow-xl">
        {/* decorative blobs */}
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-8 left-1/3 h-36 w-36 rounded-full bg-blue-500/10 blur-2xl" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400/80 mb-1">
              {t('dashboard.title')}
            </p>
            <h1 className="text-2xl font-extrabold text-white leading-tight">
              {currentRestaurant.name}
            </h1>
            <p className="text-sm text-gray-400 mt-0.5">
              {t('dashboard.subtitle', { restaurant: currentRestaurant.name })}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={fetchAnalytics}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-sm font-medium text-white transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('dashboard.refresh')}
            </button>
            <button
              onClick={handleExport}
              disabled={exporting || loading}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-sm font-semibold text-white shadow-lg shadow-amber-500/30 transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? t('dashboard.exporting') : t('dashboard.exportCsv')}
            </button>
          </div>
        </div>
      </div>

      {/* Date Range Picker */}
      <DateRangePicker />

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2 text-red-700">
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
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-amber-500" />
          <p>{t('dashboard.loadingAnalytics')}</p>
        </div>
      )}

      {/* Analytics content */}
      {analytics && (
        <>
          {/* Metrics + Claims in one unified grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <div className="lg:col-span-3 xl:col-span-3">
              <MetricsCards analytics={analytics} />
            </div>
            <div className="lg:col-span-3 xl:col-span-1">
              <ClaimsWidget restaurantId={currentRestaurant.id} />
            </div>
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <RevenueChart data={analytics.revenueByDay} />
            </div>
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
        <div className="fixed bottom-4 right-4 bg-white shadow-lg rounded-xl px-4 py-2 flex items-center gap-2 border border-gray-200 z-50">
          <RefreshCw className="h-4 w-4 animate-spin text-amber-500" />
          <span className="text-sm text-gray-600">{t('dashboard.refreshing')}</span>
        </div>
      )}
    </div>
  );
}
