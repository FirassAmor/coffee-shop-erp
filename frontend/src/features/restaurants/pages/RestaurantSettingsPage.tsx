import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useRestaurantStore } from '@/store/restaurantStore';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { pageSubtitleClass, pageTitleClass } from '../../../components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { BusinessHoursEditor } from '../components/BusinessHoursEditor';
import { StaffManagement } from '../components/StaffManagement';
import { SubscriptionManager } from '../components/SubscriptionManager';
import type { RestaurantSettings } from '@/types/restaurant';
import toast from 'react-hot-toast';

type Tab = 'general' | 'hours' | 'staff' | 'subscription';

export function RestaurantSettingsPage() {
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<Tab>('general');
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { currentRestaurant, fetchRestaurant, fetchSettings, updateSettings, isLoading, error } =
    useRestaurantStore();

  useEffect(() => {
    if (id) {
      void fetchRestaurant(id);
      fetchSettings(id).then(setSettings).catch(console.error);
    }
  }, [id, fetchRestaurant, fetchSettings]);

  const handleSaveSettings = async () => {
    if (!id || !settings) {
      return;
    }

    setIsSaving(true);
    try {
      await updateSettings(id, settings);
      toast.success('Settings saved successfully');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSettingChange = (key: keyof RestaurantSettings, value: unknown) => {
    if (!settings) {
      return;
    }
    setSettings({ ...settings, [key]: value });
  };

  if (isLoading && !currentRestaurant) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'general', label: 'General Settings' },
    { id: 'hours', label: 'Business Hours' },
    { id: 'staff', label: 'Staff Management' },
    { id: 'subscription', label: 'Subscription' },
  ];

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className={pageTitleClass}>{currentRestaurant?.name} Settings</h1>
          <p className={pageSubtitleClass}>Manage your restaurant configuration and preferences</p>
        </div>

        {/* Tabs */}
        <div className="mb-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                }}
                className={`whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {activeTab === 'general' && settings && (
          <div className="space-y-6">
            {/* Ordering Settings */}
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">Ordering Settings</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <ToggleSetting
                    label="Allow Online Ordering"
                    description="Enable customers to place orders online"
                    checked={settings.allowOnlineOrdering}
                    onChange={(v) => {
                      handleSettingChange('allowOnlineOrdering', v);
                    }}
                  />
                  <ToggleSetting
                    label="Auto Accept Orders"
                    description="Automatically confirm incoming orders"
                    checked={settings.autoAcceptOrders}
                    onChange={(v) => {
                      handleSettingChange('autoAcceptOrders', v);
                    }}
                  />
                  <ToggleSetting
                    label="Enable Table Service"
                    description="Allow ordering from tables via QR codes"
                    checked={settings.enableTableService}
                    onChange={(v) => {
                      handleSettingChange('enableTableService', v);
                    }}
                  />
                  <ToggleSetting
                    label="Enable Takeout"
                    description="Allow customers to order for pickup"
                    checked={settings.enableTakeout}
                    onChange={(v) => {
                      handleSettingChange('enableTakeout', v);
                    }}
                  />
                  <ToggleSetting
                    label="Enable Delivery"
                    description="Allow delivery orders"
                    checked={settings.enableDelivery}
                    onChange={(v) => {
                      handleSettingChange('enableDelivery', v);
                    }}
                    disabled={!currentRestaurant?.featuresEnabled?.['delivery']}
                    disabledReason="Upgrade to Premium for delivery"
                  />
                  <ToggleSetting
                    label="Require Customer Info"
                    description="Require name/phone for orders"
                    checked={settings.requireCustomerInfo}
                    onChange={(v) => {
                      handleSettingChange('requireCustomerInfo', v);
                    }}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <Input
                    type="number"
                    label="Minimum Order Amount"
                    value={settings.minimumOrderAmount}
                    onChange={(e) => {
                      handleSettingChange('minimumOrderAmount', parseFloat(e.target.value) || 0);
                    }}
                  />
                  <Input
                    type="number"
                    label="Max Items Per Order"
                    value={settings.maxItemsPerOrder}
                    onChange={(e) => {
                      handleSettingChange('maxItemsPerOrder', parseInt(e.target.value) || 50);
                    }}
                  />
                  <Input
                    type="number"
                    label="Prep Time (minutes)"
                    value={settings.orderPreparationTime}
                    onChange={(e) => {
                      handleSettingChange('orderPreparationTime', parseInt(e.target.value) || 15);
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Payment Settings */}
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">Payment & Tips</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <ToggleSetting
                    label="Enable Tips"
                    description="Allow customers to add tips"
                    checked={settings.enableTips}
                    onChange={(v) => {
                      handleSettingChange('enableTips', v);
                    }}
                  />
                  <ToggleSetting
                    label="Enable Cash Payment"
                    description="Accept cash payments"
                    checked={settings.enableCashPayment ?? true}
                    onChange={(v) => {
                      handleSettingChange('enableCashPayment', v);
                    }}
                  />
                  <ToggleSetting
                    label="Enable Card Payment"
                    description="Accept card payments"
                    checked={settings.enableCardPayment ?? true}
                    onChange={(v) => {
                      handleSettingChange('enableCardPayment', v);
                    }}
                  />
                  <ToggleSetting
                    label="Enable Split Payment"
                    description="Allow splitting bills"
                    checked={settings.enableSplitPayment ?? false}
                    onChange={(v) => {
                      handleSettingChange('enableSplitPayment', v);
                    }}
                  />
                </div>

                {settings.enableTips && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Suggested Tip Percentages
                    </label>
                    <div className="mt-1 flex gap-2">
                      {settings.suggestedTipPercentages.map((tip, i) => (
                        <Input
                          key={i}
                          type="number"
                          value={tip}
                          className="w-20"
                          onChange={(e) => {
                            const newTips = [...settings.suggestedTipPercentages];
                            newTips[i] = parseInt(e.target.value) || 0;
                            handleSettingChange('suggestedTipPercentages', newTips);
                          }}
                        />
                      ))}
                      <span className="self-center text-gray-500">%</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Notification Settings */}
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">Notifications</h2>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  <ToggleSetting
                    label="Email Notifications"
                    description="Receive order notifications via email"
                    checked={settings.notifyNewOrderEmail}
                    onChange={(v) => {
                      handleSettingChange('notifyNewOrderEmail', v);
                    }}
                  />
                  <ToggleSetting
                    label="SMS Notifications"
                    description="Receive order notifications via SMS"
                    checked={settings.notifyNewOrderSms}
                    onChange={(v) => {
                      handleSettingChange('notifyNewOrderSms', v);
                    }}
                  />
                  <ToggleSetting
                    label="Notify Customers"
                    description="Send notifications when orders are ready"
                    checked={settings.notifyOrderReadyCustomer}
                    onChange={(v) => {
                      handleSettingChange('notifyOrderReadyCustomer', v);
                    }}
                  />
                  <ToggleSetting
                    label="Notification Sound"
                    description="Play sound for new orders"
                    checked={settings.notificationSound ?? true}
                    onChange={(v) => {
                      handleSettingChange('notificationSound', v);
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Kitchen Display */}
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">Kitchen Display</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <ToggleSetting
                  label="Enable Kitchen Display"
                  description="Show orders on kitchen display screen"
                  checked={settings.kitchenDisplayEnabled}
                  onChange={(v) => {
                    handleSettingChange('kitchenDisplayEnabled', v);
                  }}
                />

                {settings.kitchenDisplayEnabled && (
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Display Columns
                      </label>
                      <Select
                        value={settings.kitchenDisplayColumns}
                        onChange={(e) => {
                          handleSettingChange('kitchenDisplayColumns', parseInt(e.target.value));
                        }}
                        className="mt-1"
                      >
                        <option value={2}>2 Columns</option>
                        <option value={3}>3 Columns</option>
                        <option value={4}>4 Columns</option>
                      </Select>
                    </div>
                    <ToggleSetting
                      label="Auto Print Orders"
                      description="Automatically print new orders"
                      checked={settings.kitchenDisplayAutoPrint ?? false}
                      onChange={(v) => {
                        handleSettingChange('kitchenDisplayAutoPrint', v);
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Loyalty Program */}
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">Loyalty Program</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <ToggleSetting
                  label="Enable Loyalty Program"
                  description="Reward customers with points"
                  checked={settings.enableLoyaltyProgram}
                  onChange={(v) => {
                    handleSettingChange('enableLoyaltyProgram', v);
                  }}
                  disabled={!currentRestaurant?.featuresEnabled?.['loyalty_program']}
                  disabledReason="Upgrade to Premium for loyalty program"
                />

                {settings.enableLoyaltyProgram && (
                  <div className="grid gap-4 md:grid-cols-2">
                    <Input
                      type="number"
                      label="Points Per Dollar"
                      value={settings.loyaltyPointsPerDollar}
                      onChange={(e) => {
                        handleSettingChange(
                          'loyaltyPointsPerDollar',
                          parseInt(e.target.value) || 1
                        );
                      }}
                    />
                    <Input
                      type="number"
                      label="Redemption Rate ($ per point)"
                      value={settings.loyaltyRedemptionRate ?? 0.01}
                      step="0.01"
                      onChange={(e) => {
                        handleSettingChange(
                          'loyaltyRedemptionRate',
                          parseFloat(e.target.value) || 0.01
                        );
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Save Button */}
            <div className="flex justify-end">
              <Button onClick={handleSaveSettings} isLoading={isSaving}>
                Save Changes
              </Button>
            </div>
          </div>
        )}

        {activeTab === 'hours' && id && <BusinessHoursEditor restaurantId={id} />}

        {activeTab === 'staff' && id && <StaffManagement restaurantId={id} />}

        {activeTab === 'subscription' && currentRestaurant && (
          <SubscriptionManager restaurant={currentRestaurant} />
        )}
      </div>
    </div>
  );
}

// Toggle Setting Component
interface ToggleSettingProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  disabledReason?: string;
}

function ToggleSetting({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  disabledReason,
}: ToggleSettingProps) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="font-medium text-gray-900">{label}</p>
        <p className="text-sm text-gray-500">{description}</p>
        {disabled && disabledReason && <p className="text-xs text-amber-600">{disabledReason}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            onChange(!checked);
          }
        }}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${
          checked ? 'bg-primary-600' : 'bg-gray-200'
        } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export default RestaurantSettingsPage;
