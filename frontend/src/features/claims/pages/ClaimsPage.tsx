import { useEffect, useState, useCallback, useRef } from 'react';
import {
  AlertCircle,
  Loader2,
  MessageSquare,
  Eye,
  Trash2,
  CheckCircle,
  Clock,
  AlertTriangle,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  pageHeaderActionsClass,
  pageHeaderLayoutClass,
  pageSubtitleClass,
  pageTitleClass,
} from '../../../components/ui/PageHeader';
import { RefreshButton } from '@/components/ui/ResponsiveButton';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useClaimStore } from '@/store/claimStore';
import type { Claim, ClaimStatus, ClaimPriority, ClaimCategory } from '@/types';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import toast from 'react-hot-toast';

const STATUS_OPTIONS: { value: ClaimStatus | ''; tKey: string }[] = [
  { value: '', tKey: 'claims.allStatuses' },
  { value: 'PENDING', tKey: 'claims.pending' },
  { value: 'UNDER_REVIEW', tKey: 'claims.underReview' },
  { value: 'RESOLVED', tKey: 'claims.resolved' },
  { value: 'CLOSED', tKey: 'claims.closed' },
];

const PRIORITY_OPTIONS: { value: ClaimPriority | ''; tKey: string }[] = [
  { value: '', tKey: 'claims.allPriorities' },
  { value: 'URGENT', tKey: 'claims.urgent' },
  { value: 'HIGH', tKey: 'claims.high' },
  { value: 'MEDIUM', tKey: 'claims.medium' },
  { value: 'LOW', tKey: 'claims.low' },
];

const CATEGORY_OPTIONS: { value: ClaimCategory | ''; tKey: string }[] = [
  { value: '', tKey: 'claims.allCategories' },
  { value: 'FOOD_QUALITY', tKey: 'claims.foodQuality' },
  { value: 'WRONG_ITEM', tKey: 'claims.wrongItem' },
  { value: 'MISSING_ITEM', tKey: 'claims.missingItem' },
  { value: 'SLOW_SERVICE', tKey: 'claims.slowService' },
  { value: 'RUDE_STAFF', tKey: 'claims.rudeStaff' },
  { value: 'CLEANLINESS', tKey: 'claims.cleanliness' },
  { value: 'COMPLIMENT', tKey: 'claims.compliment' },
  { value: 'SUGGESTION', tKey: 'claims.suggestion' },
  { value: 'OTHER', tKey: 'claims.other' },
];

const STATUS_TKEY: Record<string, string> = {
  PENDING: 'claims.pending',
  UNDER_REVIEW: 'claims.underReview',
  RESOLVED: 'claims.resolved',
  CLOSED: 'claims.closed',
};

const PRIORITY_TKEY: Record<string, string> = {
  URGENT: 'claims.urgent',
  HIGH: 'claims.high',
  MEDIUM: 'claims.medium',
  LOW: 'claims.low',
};

const CATEGORY_TKEY: Record<string, string> = {
  FOOD_QUALITY: 'claims.foodQuality',
  WRONG_ITEM: 'claims.wrongItem',
  MISSING_ITEM: 'claims.missingItem',
  SLOW_SERVICE: 'claims.slowService',
  RUDE_STAFF: 'claims.rudeStaff',
  CLEANLINESS: 'claims.cleanliness',
  COMPLIMENT: 'claims.compliment',
  SUGGESTION: 'claims.suggestion',
  OTHER: 'claims.other',
};

const CLAIM_TYPE_TKEY: Record<string, string> = {
  PRODUCT_QUALITY: 'claims.claimTypeProductQuality',
  SERVICE: 'claims.claimTypeService',
  GENERAL_FEEDBACK: 'claims.claimTypeGeneralFeedback',
};

function statusColor(status: ClaimStatus): string {
  switch (status) {
    case 'PENDING':
      return 'bg-yellow-100 text-yellow-800';
    case 'UNDER_REVIEW':
      return 'bg-blue-100 text-blue-800';
    case 'RESOLVED':
      return 'bg-green-100 text-green-800';
    case 'CLOSED':
      return 'bg-gray-100 text-gray-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

function priorityColor(priority: ClaimPriority): string {
  switch (priority) {
    case 'URGENT':
      return 'bg-red-100 text-red-800';
    case 'HIGH':
      return 'bg-orange-100 text-orange-800';
    case 'MEDIUM':
      return 'bg-yellow-100 text-yellow-800';
    case 'LOW':
      return 'bg-gray-100 text-gray-600';
    default:
      return 'bg-gray-100 text-gray-600';
  }
}

function priorityIcon(priority: ClaimPriority) {
  switch (priority) {
    case 'URGENT':
      return <AlertCircle className="h-3.5 w-3.5" />;
    case 'HIGH':
      return <AlertTriangle className="h-3.5 w-3.5" />;
    case 'MEDIUM':
      return <Clock className="h-3.5 w-3.5" />;
    case 'LOW':
      return <CheckCircle className="h-3.5 w-3.5" />;
    default:
      return null;
  }
}

function relativeTime(
  dateStr: string,
  t: (key: string, opts?: Record<string, unknown>) => string
): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) {
    return t('claims.justNow');
  }
  if (diffMin < 60) {
    return t('claims.minutesAgo', { count: diffMin });
  }
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) {
    return t('claims.hoursAgo', { count: diffHrs });
  }
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) {
    return t('claims.daysAgo', { count: diffDays });
  }
  return new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ---- Detail Modal ----
function ClaimDetailModal({
  claim,
  onClose,
  onResolve,
  onUpdateStatus,
  onAddResponse,
}: {
  claim: Claim;
  onClose: () => void;
  onResolve: (id: string, notes: string) => Promise<void>;
  onUpdateStatus: (id: string, status: ClaimStatus) => Promise<void>;
  onAddResponse: (claimId: string, message: string, isInternal: boolean) => Promise<void>;
}) {
  const [responseMessage, setResponseMessage] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [resolveNotes, setResolveNotes] = useState('');
  const [showResolve, setShowResolve] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { t } = useTranslation();

  const handleAddResponse = async () => {
    if (!responseMessage.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      await onAddResponse(claim.id, responseMessage.trim(), isInternal);
      setResponseMessage('');
      toast.success(t('claims.toast.responseAdded'));
    } catch {
      toast.error(t('claims.toast.responseError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolve = async () => {
    setSubmitting(true);
    try {
      await onResolve(claim.id, resolveNotes);
      toast.success(t('claims.toast.resolved'));
      setShowResolve(false);
    } catch {
      toast.error(t('claims.toast.resolveError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (newStatus: ClaimStatus) => {
    try {
      await onUpdateStatus(claim.id, newStatus);
      toast.success(t('claims.toast.statusUpdated'));
    } catch {
      toast.error(t('claims.toast.statusError'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto m-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-lg font-semibold truncate">{claim.title}</h2>
            <span className="text-xs text-gray-400 shrink-0">
              #{claim.id.slice(-6).toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {/* Status Dropdown */}
            {claim.status !== 'CLOSED' && (
              <Select
                value={claim.status}
                onChange={(e) => handleStatusChange(e.target.value as ClaimStatus)}
                className="py-1 text-xs"
              >
                <option value="PENDING">{t('claims.pending')}</option>
                <option value="UNDER_REVIEW">{t('claims.underReview')}</option>
                <option value="RESOLVED">{t('claims.resolved')}</option>
                <option value="CLOSED">{t('claims.closed')}</option>
              </Select>
            )}
            <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x">
          {/* Left: Details */}
          <div className="lg:col-span-3 p-4 space-y-4">
            {/* Badges */}
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={clsx(
                  'px-2 py-1 rounded-full text-xs font-medium',
                  statusColor(claim.status)
                )}
              >
                {t(STATUS_TKEY[claim.status] ?? 'claims.pending')}
              </span>
              <span
                className={clsx(
                  'px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1',
                  priorityColor(claim.priority)
                )}
              >
                {priorityIcon(claim.priority)}
                {t(PRIORITY_TKEY[claim.priority] ?? 'claims.medium')}
              </span>
              <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-medium">
                {t(CLAIM_TYPE_TKEY[claim.claimType] ?? 'claims.claimTypeService')}
              </span>
              <span className="px-2 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs font-medium">
                {t(CATEGORY_TKEY[claim.category] ?? 'claims.other')}
              </span>
            </div>

            {/* Description */}
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">{t('claims.description')}</h3>
              <p className="text-sm whitespace-pre-wrap bg-gray-50 rounded-lg p-3">
                {claim.description}
              </p>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-gray-500">{t('claims.customer')}</span>
                <p className="font-medium">{claim.customerName || '-'}</p>
              </div>
              <div>
                <span className="text-gray-500">{t('claims.email')}</span>
                <p className="font-medium">{claim.customerEmail || '-'}</p>
              </div>
              <div>
                <span className="text-gray-500">{t('claims.phone')}</span>
                <p className="font-medium">{claim.customerPhone || '-'}</p>
              </div>
              <div>
                <span className="text-gray-500">{t('claims.order')}</span>
                <p className="font-medium">{claim.orderNumber ? `#${claim.orderNumber}` : '-'}</p>
              </div>
              {claim.menuItemName && (
                <div>
                  <span className="text-gray-500">{t('claims.product')}</span>
                  <p className="font-medium">{claim.menuItemName}</p>
                </div>
              )}
              {claim.assignedToName && (
                <div>
                  <span className="text-gray-500">{t('claims.assignedTo')}</span>
                  <p className="font-medium">{claim.assignedToName}</p>
                </div>
              )}
              <div>
                <span className="text-gray-500">{t('claims.created')}</span>
                <p className="font-medium">{formatDate(claim.createdAt)}</p>
              </div>
            </div>

            {/* Resolution notes */}
            {claim.resolutionNotes && (
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  {t('claims.resolutionNotes')}
                </h3>
                <p className="text-sm whitespace-pre-wrap bg-green-50 rounded-lg p-3 border border-green-200">
                  {claim.resolutionNotes}
                </p>
              </div>
            )}

            {/* Actions */}
            {claim.status !== 'CLOSED' && claim.status !== 'RESOLVED' && (
              <div className="border-t pt-4 flex gap-2 flex-wrap">
                {claim.status === 'PENDING' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleStatusChange('UNDER_REVIEW')}
                  >
                    {t('claims.startReview')}
                  </Button>
                )}
                {!showResolve ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setShowResolve(true);
                    }}
                  >
                    {t('claims.resolve')}
                  </Button>
                ) : (
                  <div className="w-full space-y-2">
                    <textarea
                      value={resolveNotes}
                      onChange={(e) => {
                        setResolveNotes(e.target.value);
                      }}
                      placeholder="Resolution notes..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none"
                      rows={2}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleResolve} disabled={submitting}>
                        {submitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          t('claims.confirmResolve')
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setShowResolve(false);
                        }}
                      >
                        {t('common.cancel')}
                      </Button>
                    </div>
                  </div>
                )}
                <Button size="sm" variant="ghost" onClick={() => handleStatusChange('CLOSED')}>
                  {t('claims.closeClaim')}
                </Button>
              </div>
            )}
          </div>

          {/* Right: Response Thread */}
          <div className="lg:col-span-2 p-4 flex flex-col">
            <h3 className="text-sm font-medium text-gray-700 mb-3">
              {t('claims.responses')}{' '}
              {claim.responses && claim.responses.length > 0 ? `(${claim.responses.length})` : ''}
            </h3>

            <div className="flex-1 space-y-2 overflow-y-auto max-h-[300px] mb-4">
              {(!claim.responses || claim.responses.length === 0) && (
                <p className="text-xs text-gray-400 text-center py-4">
                  {t('claims.noResponsesYet')}
                </p>
              )}
              {claim.responses?.map((resp) => (
                <div
                  key={resp.id}
                  className={clsx(
                    'rounded-lg p-3 text-sm',
                    resp.isInternal ? 'bg-yellow-50 border border-yellow-200' : 'bg-gray-50'
                  )}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-xs">{resp.userName}</span>
                    <span className="text-xs text-gray-400">{relativeTime(resp.createdAt, t)}</span>
                  </div>
                  {resp.isInternal && (
                    <span className="text-xs text-yellow-600 font-medium">
                      {t('claims.internalNote')}
                    </span>
                  )}
                  <p className="mt-1 text-xs">{resp.message}</p>
                </div>
              ))}
            </div>

            {/* Add Response */}
            {claim.status !== 'CLOSED' && (
              <div className="border-t pt-3">
                <textarea
                  value={responseMessage}
                  onChange={(e) => {
                    setResponseMessage(e.target.value);
                  }}
                  placeholder={t('claims.typeYourResponse')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  rows={2}
                />
                <div className="flex items-center justify-between mt-2">
                  <label className="flex items-center gap-1.5 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => {
                        setIsInternal(e.target.checked);
                      }}
                      className="rounded border-gray-300"
                    />
                    {t('claims.internalNote')}
                  </label>
                  <Button
                    size="sm"
                    onClick={handleAddResponse}
                    disabled={!responseMessage.trim() || submitting}
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : t('claims.send')}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Main Page ----
export default function ClaimsPage() {
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const { currentRestaurant } = useRestaurantStore();
  const { t } = useTranslation();
  const searchTimerRef = useRef<ReturnType<typeof setTimeout>>();

  const {
    claims,
    selectedClaim,
    stats,
    total,
    loading,
    error,
    statusFilter,
    priorityFilter,
    categoryFilter,
    search,
    page,
    pageSize,
    fetchClaims,
    fetchClaimById,
    fetchStats,
    updateStatus,
    resolve,
    addResponse,
    deleteClaim,
    setStatusFilter,
    setPriorityFilter,
    setCategoryFilter,
    setSearch,
    setPage,
    clearSelectedClaim,
  } = useClaimStore();

  const totalPages = Math.ceil(total / pageSize);

  // Fetch claims on filter/page change
  useEffect(() => {
    if (currentRestaurant?.id) {
      void fetchClaims(currentRestaurant.id);
    }
  }, [
    currentRestaurant?.id,
    statusFilter,
    priorityFilter,
    categoryFilter,
    search,
    page,
    fetchClaims,
  ]);

  // Fetch stats on mount and refresh
  useEffect(() => {
    if (currentRestaurant?.id) {
      void fetchStats(currentRestaurant.id);
    }
  }, [currentRestaurant?.id, fetchStats]);

  // Polling every 30 seconds
  useEffect(() => {
    if (!currentRestaurant?.id) {
      return;
    }
    const interval = setInterval(() => {
      void fetchClaims(currentRestaurant.id);
      void fetchStats(currentRestaurant.id);
    }, 30000);
    return () => {
      clearInterval(interval);
    };
  }, [currentRestaurant?.id, fetchClaims, fetchStats]);

  // Load selected claim detail
  useEffect(() => {
    if (selectedClaimId) {
      void fetchClaimById(selectedClaimId);
    }
  }, [selectedClaimId, fetchClaimById]);

  // Debounced search
  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchInput(value);
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
      searchTimerRef.current = setTimeout(() => {
        setSearch(value);
      }, 300);
    },
    [setSearch]
  );

  const handleRefresh = () => {
    if (currentRestaurant?.id) {
      void fetchClaims(currentRestaurant.id);
      void fetchStats(currentRestaurant.id);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteClaim(id);
      toast.success(t('claims.toast.deleted'));
    } catch {
      toast.error(t('claims.toast.deleteError'));
    } finally {
      setDeleteTargetId(null);
    }
  };

  if (!currentRestaurant) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">{t('common.pleaseSelectRestaurant')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={pageHeaderLayoutClass}>
        <div>
          <h1 className={pageTitleClass}>{t('claims.title')}</h1>
          <p className={pageSubtitleClass}>{t('claims.subtitle')}</p>
        </div>
        <div className={pageHeaderActionsClass}>
          <RefreshButton
            onClick={handleRefresh}
            disabled={loading}
            label={t('common.refresh')}
            spinning={loading}
          />
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card className="p-4">
            <p className="text-sm text-gray-500">{t('claims.total')}</p>
            <p className="text-2xl font-bold">{stats.totalClaims}</p>
          </Card>
          <Card className={clsx('p-4', stats.pendingClaims > 0 && 'ring-2 ring-yellow-400')}>
            <p className="text-sm text-yellow-600">{t('claims.pending')}</p>
            <p className="text-2xl font-bold text-yellow-700">{stats.pendingClaims}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-blue-600">{t('claims.underReview')}</p>
            <p className="text-2xl font-bold text-blue-700">{stats.underReviewClaims}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-green-600">{t('claims.resolved')}</p>
            <p className="text-2xl font-bold text-green-700">{stats.resolvedClaims}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-gray-500">{t('claims.avgResolution')}</p>
            <p className="text-2xl font-bold">{stats.avgResolutionHours.toFixed(1)}h</p>
          </Card>
        </div>
      )}

      {/* Top Reported Products */}
      {stats?.byMenuItem && Object.keys(stats.byMenuItem).length > 0 && (
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            {t('claims.topReportedProducts')}
          </h3>
          <div className="space-y-2">
            {Object.entries(stats.byMenuItem)
              .sort(([, a], [, b]) => b - a)
              .slice(0, 5)
              .map(([name, count]) => (
                <div key={name} className="flex items-center justify-between text-sm">
                  <span className="text-gray-700">{name}</span>
                  <span className="font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full text-xs">
                    {count} {count === 1 ? t('claims.complaint') : t('claims.complaints')}
                  </span>
                </div>
              ))}
          </div>
        </Card>
      )}

      {/* Filters */}
      <div className="grid grid-cols-12 gap-3">
        {/* Search */}
        <div className="relative col-span-12 min-w-0 sm:col-span-6 xl:col-span-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              handleSearchChange(e.target.value);
            }}
            placeholder={t('claims.searchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        <div className="col-span-12 min-w-0 sm:col-span-6 xl:col-span-3">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ClaimStatus | '');
              setPage(1);
            }}
            className="w-full min-w-0"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.tKey)}
              </option>
            ))}
          </Select>
        </div>

        <div className="col-span-12 min-w-0 sm:col-span-6 xl:col-span-3">
          <Select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as ClaimPriority | '');
              setPage(1);
            }}
            className="w-full min-w-0"
          >
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.tKey)}
              </option>
            ))}
          </Select>
        </div>

        <div className="col-span-12 min-w-0 sm:col-span-6 xl:col-span-3">
          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as ClaimCategory | '');
              setPage(1);
            }}
            className="w-full min-w-0"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.tKey)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && claims.length === 0 && (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
        </div>
      )}

      {/* Empty */}
      {!loading && claims.length === 0 && (
        <Card className="p-8 text-center">
          <MessageSquare className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">{t('claims.noClaims')}</p>
        </Card>
      )}

      {/* Claims list */}
      {claims.length > 0 && (
        <div className="space-y-3">
          {claims.map((claim) => (
            <Card
              key={claim.id}
              className={clsx(
                'p-4 hover:shadow-md transition-shadow cursor-pointer',
                claim.priority === 'URGENT' && 'border-l-4 border-l-red-500'
              )}
              onClick={() => {
                setSelectedClaimId(claim.id);
              }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-xs text-gray-400 font-mono">
                      #{claim.id.slice(-6).toUpperCase()}
                    </span>
                    <h3 className="font-medium text-gray-900 truncate">{claim.title}</h3>
                    <span
                      className={clsx(
                        'px-2 py-0.5 rounded-full text-xs font-medium',
                        statusColor(claim.status)
                      )}
                    >
                      {t(STATUS_TKEY[claim.status] ?? 'claims.pending')}
                    </span>
                    <span
                      className={clsx(
                        'px-2 py-0.5 rounded-full text-xs font-medium flex items-center gap-1',
                        priorityColor(claim.priority)
                      )}
                    >
                      {priorityIcon(claim.priority)}
                      {t(PRIORITY_TKEY[claim.priority] ?? 'claims.medium')}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-1 mb-2">{claim.description}</p>
                  <div className="flex items-center gap-4 text-xs text-gray-400 flex-wrap">
                    <span>{claim.customerName || t('claims.anonymous')}</span>
                    <span className="px-1.5 py-0.5 bg-gray-100 rounded text-xs">
                      {t(CATEGORY_TKEY[claim.category] ?? 'claims.other')}
                    </span>
                    {claim.menuItemName && (
                      <span className="text-amber-600">
                        {t('claims.productLabel', { name: claim.menuItemName })}
                      </span>
                    )}
                    {claim.orderNumber && (
                      <span>{t('claims.orderRef', { number: claim.orderNumber })}</span>
                    )}
                    <span>{relativeTime(claim.createdAt, t)}</span>
                    {claim.assignedToName && (
                      <span className="text-blue-500">
                        {t('claims.assignedLabel', { name: claim.assignedToName })}
                      </span>
                    )}
                  </div>
                </div>
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                >
                  <button
                    onClick={() => {
                      setSelectedClaimId(claim.id);
                    }}
                    className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                    title="View details"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      setDeleteTargetId(claim.id);
                    }}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-gray-500">
                {t('common.showing')} {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)}{' '}
                {t('common.of')} {total}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={page === 0}
                  onClick={() => {
                    setPage(page - 1);
                  }}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <span className="text-sm text-gray-600">
                  Page {page + 1} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={page >= totalPages - 1}
                  onClick={() => {
                    setPage(page + 1);
                  }}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {selectedClaim && selectedClaimId && (
        <ClaimDetailModal
          claim={selectedClaim}
          onClose={() => {
            setSelectedClaimId(null);
            clearSelectedClaim();
          }}
          onResolve={resolve}
          onUpdateStatus={updateStatus}
          onAddResponse={addResponse}
        />
      )}

      <ConfirmDialog
        open={!!deleteTargetId}
        title={t('claims.deleteClaim')}
        description={t('claims.deleteClaimDesc')}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => deleteTargetId && handleDelete(deleteTargetId)}
        onCancel={() => {
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
}
