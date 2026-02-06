/**
 * Dashboard skeleton loading component
 * Shows placeholder content while data is loading
 */

interface SkeletonProps {
  readonly className?: string;
}

function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div className={`animate-pulse rounded bg-gray-200 ${className}`} />
  );
}

// Static arrays for generating skeleton elements
const STAT_CARD_KEYS = ['stat-1', 'stat-2', 'stat-3', 'stat-4'];
const ALERT_SECTION_KEYS = ['alert-1', 'alert-2'];
const ALERT_ITEM_KEYS = ['alert-item-1', 'alert-item-2', 'alert-item-3'];
const QUICK_ACTION_KEYS = ['action-1', 'action-2', 'action-3', 'action-4'];
const MOVEMENT_KEYS = ['mov-1', 'mov-2', 'mov-3', 'mov-4', 'mov-5'];
const CATEGORY_KEYS = ['cat-1', 'cat-2', 'cat-3', 'cat-4'];

function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-16" />
        </div>
        <Skeleton className="h-12 w-12 rounded-full" />
      </div>
    </div>
  );
}

function AlertSectionSkeleton() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-center gap-2 mb-3">
        <Skeleton className="h-5 w-5 rounded-full" />
        <Skeleton className="h-5 w-32" />
      </div>
      <div className="space-y-2">
        {ALERT_ITEM_KEYS.map((key) => (
          <div
            key={key}
            className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2"
          >
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

function MovementSkeleton() {
  return (
    <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-white p-3">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-40" />
        </div>
      </div>
      <Skeleton className="h-5 w-20" />
    </div>
  );
}

function QuickActionSkeleton() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white p-4">
      <Skeleton className="h-12 w-12 rounded-full" />
      <Skeleton className="h-4 w-20" />
    </div>
  );
}

function CategoryCardSkeleton() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between mb-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-12" />
      </div>
      <Skeleton className="h-4 w-28" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" data-testid="dashboard-skeleton">
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-28 rounded-lg" />
      </div>

      {/* Stats Grid skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAT_CARD_KEYS.map((key) => (
          <StatCardSkeleton key={key} />
        ))}
      </div>

      {/* Alerts Section skeleton */}
      <div className="grid gap-4 lg:grid-cols-2">
        <AlertSectionSkeleton />
        <AlertSectionSkeleton />
      </div>

      {/* Quick Actions skeleton */}
      <div>
        <Skeleton className="h-6 w-32 mb-4" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {QUICK_ACTION_KEYS.map((key) => (
            <QuickActionSkeleton key={key} />
          ))}
        </div>
      </div>

      {/* Recent Movements skeleton */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="space-y-3">
          {MOVEMENT_KEYS.map((key) => (
            <MovementSkeleton key={key} />
          ))}
        </div>
      </div>

      {/* Category Overview skeleton */}
      <div>
        <Skeleton className="h-6 w-48 mb-4" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_KEYS.map((key) => (
            <CategoryCardSkeleton key={key} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default DashboardSkeleton;
