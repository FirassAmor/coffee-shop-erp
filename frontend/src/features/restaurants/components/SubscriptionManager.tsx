import { useTranslation } from 'react-i18next';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SUBSCRIPTION_LIMITS, FEATURE_DESCRIPTIONS, type Restaurant } from '@/types/restaurant';
import toast from 'react-hot-toast';

interface SubscriptionManagerProps {
  restaurant: Restaurant;
}

export function SubscriptionManager({ restaurant }: SubscriptionManagerProps) {
  const { t } = useTranslation();
  const currentTier = restaurant.subscriptionTier;
  const currentLimits = SUBSCRIPTION_LIMITS[currentTier];
  const isTrialing = restaurant.subscriptionStatus === 'TRIAL';

  const formatDate = (dateString?: string) => {
    if (!dateString) {
      return 'N/A';
    }
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatLimit = (limit: number) => {
    return limit === -1 ? t('restaurants.subscription.unlimited') : limit.toString();
  };

  return (
    <div className="space-y-6">
      {/* Current Plan */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">{t('restaurants.subscription.currentPlan')}</h2>
        </CardHeader>
        <CardContent>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold text-gray-900">{currentTier}</span>
                {isTrialing && (
                  <span className="inline-flex items-center rounded-full bg-yellow-100 px-3 py-1 text-sm font-medium text-yellow-800">
                    {t('restaurants.subscription.trial')}
                  </span>
                )}
                {restaurant.subscriptionStatus === 'ACTIVE' && (
                  <span className="inline-flex items-center rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-800">
                    {t('restaurants.subscription.active')}
                  </span>
                )}
              </div>

              {isTrialing && restaurant.trialEndsAt && (
                <p className="mt-2 text-sm text-gray-600">
                  {t('restaurants.subscription.trialEnds', {
                    date: formatDate(restaurant.trialEndsAt),
                  })}
                </p>
              )}

              {!isTrialing && restaurant.subscriptionExpiresAt && (
                <p className="mt-2 text-sm text-gray-600">
                  {t('restaurants.subscription.renewsOn', {
                    date: formatDate(restaurant.subscriptionExpiresAt),
                  })}
                </p>
              )}
            </div>

            <div className="text-right">
              <p className="text-3xl font-bold text-gray-900">
                ${currentLimits.priceMonthly}
                <span className="text-base font-normal text-gray-500">
                  {t('restaurants.subscription.perMonth')}
                </span>
              </p>
              <p className="text-sm text-gray-500">
                or ${currentLimits.priceYearly}
                {t('restaurants.subscription.perYear')}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Usage */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">{t('restaurants.subscription.usage')}</h2>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-3">
            <UsageItem
              label={t('restaurants.subscription.tables')}
              current={restaurant.tableCount}
              max={currentLimits.maxTables}
            />
            <UsageItem
              label={t('restaurants.subscription.staff')}
              current={0} // Would come from API
              max={currentLimits.maxStaff}
            />
            <UsageItem
              label={t('restaurants.subscription.menuItems')}
              current={0} // Would come from API
              max={currentLimits.maxMenuItems}
            />
          </div>
        </CardContent>
      </Card>

      {/* Features */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">{t('restaurants.subscription.features')}</h2>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {Object.entries(FEATURE_DESCRIPTIONS).map(([key, { name, description }]) => {
              const enabled = currentLimits.features[key];
              return (
                <div
                  key={key}
                  className={`rounded-lg border p-4 ${
                    enabled ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-gray-900">{name}</p>
                      <p className="mt-1 text-sm text-gray-500">{description}</p>
                    </div>
                    {enabled ? (
                      <svg
                        className="h-5 w-5 text-green-500"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="h-5 w-5 text-gray-300"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Upgrade Options */}
      {currentTier !== 'ENTERPRISE' && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Upgrade Your Plan</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              {(['BASIC', 'PREMIUM', 'ENTERPRISE'] as const)
                .filter((tier) => {
                  const tierOrder = { FREE: 0, BASIC: 1, PREMIUM: 2, ENTERPRISE: 3 };
                  return tierOrder[tier] > tierOrder[currentTier];
                })
                .map((tier) => {
                  const limits = SUBSCRIPTION_LIMITS[tier];
                  return (
                    <div
                      key={tier}
                      className="rounded-lg border border-gray-200 p-6 hover:border-primary-500 hover:shadow-md transition-all"
                    >
                      <h3 className="text-lg font-semibold text-gray-900">{tier}</h3>
                      <p className="mt-2 text-3xl font-bold text-gray-900">
                        ${limits.priceMonthly}
                        <span className="text-base font-normal text-gray-500">
                          {t('restaurants.subscription.perMonth')}
                        </span>
                      </p>
                      <ul className="mt-4 space-y-2 text-sm text-gray-600">
                        <li>
                          {t('restaurants.subscription.upToTables', {
                            limit: formatLimit(limits.maxTables),
                          })}
                        </li>
                        <li>
                          {t('restaurants.subscription.upToStaff', {
                            limit: formatLimit(limits.maxStaff),
                          })}
                        </li>
                        <li>
                          {t('restaurants.subscription.upToMenuItems', {
                            limit: formatLimit(limits.maxMenuItems),
                          })}
                        </li>
                      </ul>
                      <Button
                        className="mt-4 w-full"
                        onClick={() =>
                          toast(t('restaurants.subscription.upgradeSoon'), { icon: 'i' })
                        }
                      >
                        {t('restaurants.subscription.upgradeTo', { tier })}
                      </Button>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Billing History */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">{t('restaurants.subscription.billing')}</h2>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500">{t('restaurants.subscription.noBilling')}</p>
        </CardContent>
      </Card>
    </div>
  );
}

// Usage Item Component
function UsageItem({ label, current, max }: { label: string; current: number; max: number }) {
  const percentage = max === -1 ? 0 : Math.min((current / max) * 100, 100);
  const isUnlimited = max === -1;

  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-600">{label}</span>
        <span className="font-medium text-gray-900">
          {current} / {isUnlimited ? '∞' : max}
        </span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-gray-200">
        <div
          className={`h-full rounded-full transition-all ${
            percentage > 80 ? 'bg-red-500' : percentage > 60 ? 'bg-yellow-500' : 'bg-green-500'
          }`}
          style={{ width: isUnlimited ? '10%' : `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default SubscriptionManager;
