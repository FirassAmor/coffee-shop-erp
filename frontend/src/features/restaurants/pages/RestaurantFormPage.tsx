import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRestaurantStore } from '@/store/restaurantStore';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { pageSubtitleClass, pageTitleClass } from '../../../components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { TIMEZONES, CURRENCIES, COUNTRIES } from '@/types/restaurant';
import toast from 'react-hot-toast';

// Form schema
const restaurantSchema = z.object({
  ownerId: z.string().uuid('Invalid owner ID'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(200),
  slug: z
    .string()
    .regex(/^[a-z0-9-]*$/, 'Only lowercase letters, numbers, and hyphens')
    .optional(),
  description: z.string().max(2000).optional(),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(1, 'Phone is required').max(20),
  website: z.string().url().optional().or(z.literal('')),
  addressLine1: z.string().min(1, 'Address is required').max(255),
  addressLine2: z.string().max(255).optional(),
  city: z.string().min(1, 'City is required').max(100),
  state: z.string().min(1, 'State is required').max(100),
  zipCode: z.string().min(1, 'ZIP code is required').max(20),
  country: z.string().length(2, 'Select a country'),
  timezone: z.string().min(1, 'Timezone is required'),
  currency: z.string().length(3, 'Select a currency'),
  taxRate: z.number().min(0).max(100),
  serviceChargeRate: z.number().min(0).max(100).optional(),
  subscriptionTier: z.enum(['FREE', 'BASIC', 'PREMIUM', 'ENTERPRISE']).optional(),
});

type RestaurantFormData = z.infer<typeof restaurantSchema>;

// Multi-step form
type Step = 'basic' | 'address' | 'settings' | 'review';

const STEP_IDS: Step[] = ['basic', 'address', 'settings', 'review'];

export function RestaurantFormPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const STEPS: { id: Step; label: string }[] = [
    { id: 'basic', label: t('restaurants.form.stepBasic') },
    { id: 'address', label: t('restaurants.form.stepAddress') },
    { id: 'settings', label: t('restaurants.form.stepSettings') },
    { id: 'review', label: t('restaurants.form.stepReview') },
  ];
  const { id } = useParams<{ id: string }>();
  const isEditing = !!id;

  const [currentStep, setCurrentStep] = useState<Step>('basic');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generatedSlug, setGeneratedSlug] = useState('');

  const { createRestaurant, updateRestaurant, fetchRestaurant, currentRestaurant, isLoading } =
    useRestaurantStore();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<RestaurantFormData>({
    resolver: zodResolver(restaurantSchema),
    defaultValues: {
      ownerId: '',
      name: '',
      email: '',
      phone: '',
      addressLine1: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'US',
      timezone: 'America/New_York',
      currency: 'USD',
      taxRate: undefined,
      serviceChargeRate: undefined,
      subscriptionTier: 'FREE',
    },
  });

  const name = watch('name');

  // Generate slug from name
  useEffect(() => {
    if (name && !isEditing) {
      const slug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 50);
      setGeneratedSlug(slug);
      setValue('slug', slug);
    }
  }, [name, isEditing, setValue]);

  // Load existing restaurant
  useEffect(() => {
    if (id) {
      void fetchRestaurant(id);
    }
  }, [id, fetchRestaurant]);

  // Populate form with existing data
  useEffect(() => {
    if (isEditing && currentRestaurant) {
      setValue('ownerId', currentRestaurant.ownerId);
      setValue('name', currentRestaurant.name);
      setValue('slug', currentRestaurant.slug);
      setValue('description', currentRestaurant.description);
      setValue('email', currentRestaurant.email);
      setValue('phone', currentRestaurant.phone);
      setValue('website', currentRestaurant.website);
      setValue('addressLine1', currentRestaurant.address.line1);
      setValue('addressLine2', currentRestaurant.address.line2);
      setValue('city', currentRestaurant.address.city);
      setValue('state', currentRestaurant.address.state);
      setValue('zipCode', currentRestaurant.address.zipCode);
      setValue('country', currentRestaurant.address.country);
      setValue('timezone', currentRestaurant.timezone);
      setValue('currency', currentRestaurant.currency);
      setValue('taxRate', currentRestaurant.taxRate);
      setValue('serviceChargeRate', currentRestaurant.serviceChargeRate);
    }
  }, [isEditing, currentRestaurant, setValue]);

  const goToStep = async (step: Step) => {
    // Validate current step before proceeding
    const fieldsToValidate = getStepFields(currentStep);
    const isValid = await trigger(fieldsToValidate);
    if (
      isValid ||
      STEPS.findIndex((s) => s.id === step) < STEPS.findIndex((s) => s.id === currentStep)
    ) {
      setCurrentStep(step);
    }
  };

  const getStepFields = (step: Step): (keyof RestaurantFormData)[] => {
    switch (step) {
      case 'basic':
        return ['ownerId', 'name', 'email', 'phone', 'website', 'description'];
      case 'address':
        return ['addressLine1', 'addressLine2', 'city', 'state', 'zipCode', 'country'];
      case 'settings':
        return ['timezone', 'currency', 'taxRate', 'serviceChargeRate', 'subscriptionTier'];
      default:
        return [];
    }
  };

  const onSubmit = async (data: RestaurantFormData) => {
    setIsSubmitting(true);
    try {
      if (isEditing) {
        await updateRestaurant(id, data);
        toast.success(t('restaurants.form.updateSuccess'));
      } else {
        await createRestaurant(data);
        toast.success(t('restaurants.form.createSuccess'));
      }
      navigate('/admin/restaurants');
    } catch {
      toast.error(
        isEditing ? t('restaurants.form.updateFailed') : t('restaurants.form.createFailed')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading && isEditing) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const currentStepIndex = STEPS.findIndex((s) => s.id === currentStep);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className={pageTitleClass}>
            {isEditing ? t('restaurants.form.editTitle') : t('restaurants.form.createTitle')}
          </h1>
          <p className={pageSubtitleClass}>
            {isEditing ? t('restaurants.form.editSubtitle') : t('restaurants.form.createSubtitle')}
          </p>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {STEPS.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <button
                  onClick={() => void goToStep(step.id)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors ${
                    index <= currentStepIndex
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {index + 1}
                </button>
                <span
                  className={`ml-2 text-sm font-medium ${
                    index === currentStepIndex ? 'text-primary-600' : 'text-gray-500'
                  }`}
                >
                  {step.label}
                </span>
                {index < STEPS.length - 1 && (
                  <div
                    className={`mx-4 h-0.5 w-12 ${
                      index < currentStepIndex ? 'bg-primary-600' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)}>
          {/* Step 1: Basic Info */}
          {currentStep === 'basic' && (
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">{t('restaurants.form.cardBasicInfo')}</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label={t('restaurants.form.ownerId')}
                  {...register('ownerId')}
                  error={errors.ownerId?.message}
                  placeholder="UUID of the owner user"
                />

                <Input
                  label={t('restaurants.form.name')}
                  {...register('name')}
                  error={errors.name?.message}
                  placeholder="e.g., Joe's Coffee Shop"
                />

                {generatedSlug && (
                  <div className="text-sm text-gray-500">
                    {t('restaurants.form.urlSlug')}{' '}
                    <span className="font-mono">{generatedSlug}</span>
                  </div>
                )}

                <Input
                  label={t('restaurants.form.email')}
                  type="email"
                  {...register('email')}
                  error={errors.email?.message}
                  placeholder="contact@restaurant.com"
                />

                <Input
                  label={t('restaurants.form.phone')}
                  {...register('phone')}
                  error={errors.phone?.message}
                  placeholder="+1 (555) 123-4567"
                />

                <Input
                  label={t('restaurants.form.website')}
                  {...register('website')}
                  error={errors.website?.message}
                  placeholder="https://www.restaurant.com"
                />

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    {t('restaurants.form.description')}
                  </label>
                  <textarea
                    {...register('description')}
                    rows={3}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                    placeholder="Brief description of the restaurant..."
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 2: Address */}
          {currentStep === 'address' && (
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">{t('restaurants.form.cardAddress')}</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label={t('restaurants.form.addressLine1')}
                  {...register('addressLine1')}
                  error={errors.addressLine1?.message}
                  placeholder="123 Main Street"
                />

                <Input
                  label={t('restaurants.form.addressLine2')}
                  {...register('addressLine2')}
                  error={errors.addressLine2?.message}
                  placeholder="Suite 100 (optional)"
                />

                <div className="grid gap-4 md:grid-cols-2">
                  <Input
                    label={t('restaurants.form.city')}
                    {...register('city')}
                    error={errors.city?.message}
                    placeholder="New York"
                  />
                  <Input
                    label={t('restaurants.form.state')}
                    {...register('state')}
                    error={errors.state?.message}
                    placeholder="NY"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Input
                    label={t('restaurants.form.zipCode')}
                    {...register('zipCode')}
                    error={errors.zipCode?.message}
                    placeholder="10001"
                  />
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      {t('restaurants.form.country')}
                    </label>
                    <Select {...register('country')} className="mt-1">
                      {COUNTRIES.map((country) => (
                        <option key={country.value} value={country.value}>
                          {country.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 3: Settings */}
          {currentStep === 'settings' && (
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">{t('restaurants.form.cardSettings')}</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      {t('restaurants.form.timezone')}
                    </label>
                    <Select {...register('timezone')} className="mt-1">
                      {TIMEZONES.map((tz) => (
                        <option key={tz.value} value={tz.value}>
                          {tz.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      {t('restaurants.form.currency')}
                    </label>
                    <Select {...register('currency')} className="mt-1">
                      {CURRENCIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Input
                    label={t('restaurants.form.taxRate')}
                    type="number"
                    step="0.01"
                    {...register('taxRate', { valueAsNumber: true })}
                    error={errors.taxRate?.message}
                    placeholder="8.25"
                  />
                  <Input
                    label={t('restaurants.form.serviceCharge')}
                    type="number"
                    step="0.01"
                    {...register('serviceChargeRate', { valueAsNumber: true })}
                    error={errors.serviceChargeRate?.message}
                    placeholder="0"
                  />
                </div>

                {!isEditing && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      {t('restaurants.form.subscriptionTier')}
                    </label>
                    <Select {...register('subscriptionTier')} className="mt-1">
                      <option value="FREE">Free</option>
                      <option value="BASIC">Basic - $29.99/mo</option>
                      <option value="PREMIUM">Premium - $79.99/mo</option>
                      <option value="ENTERPRISE">Enterprise - $199.99/mo</option>
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 4: Review */}
          {currentStep === 'review' && (
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">{t('restaurants.form.cardReview')}</h2>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <ReviewSection title={t('restaurants.form.reviewBasic')}>
                    <ReviewItem label={t('restaurants.form.reviewName')} value={watch('name')} />
                    <ReviewItem label={t('restaurants.form.reviewEmail')} value={watch('email')} />
                    <ReviewItem label={t('restaurants.form.reviewPhone')} value={watch('phone')} />
                    <ReviewItem
                      label={t('restaurants.form.reviewWebsite')}
                      value={watch('website') ?? t('restaurants.form.notProvided')}
                    />
                  </ReviewSection>

                  <ReviewSection title={t('restaurants.form.reviewAddress')}>
                    <ReviewItem
                      label={t('restaurants.form.reviewAddressLabel')}
                      value={`${watch('addressLine1')}, ${watch('city')}, ${watch('state')} ${watch('zipCode')}`}
                    />
                    <ReviewItem label={t('restaurants.form.country')} value={watch('country')} />
                  </ReviewSection>

                  <ReviewSection title={t('restaurants.form.reviewSettings')}>
                    <ReviewItem
                      label={t('restaurants.form.reviewTimezone')}
                      value={watch('timezone')}
                    />
                    <ReviewItem
                      label={t('restaurants.form.reviewCurrency')}
                      value={watch('currency')}
                    />
                    <ReviewItem
                      label={t('restaurants.form.reviewTaxRate')}
                      value={`${watch('taxRate')}%`}
                    />
                    <ReviewItem
                      label={t('restaurants.form.reviewServiceCharge')}
                      value={`${watch('serviceChargeRate') ?? 0}%`}
                    />
                    {!isEditing && (
                      <ReviewItem
                        label={t('restaurants.form.reviewSubscription')}
                        value={watch('subscriptionTier')}
                      />
                    )}
                  </ReviewSection>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Navigation */}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (currentStepIndex === 0) {
                  navigate(-1);
                } else {
                  const prevStep = STEP_IDS[currentStepIndex - 1];
                  if (prevStep) {
                    setCurrentStep(prevStep);
                  }
                }
              }}
            >
              {currentStepIndex === 0 ? t('common.cancel') : t('common.previous')}
            </Button>

            {currentStep === 'review' ? (
              <Button type="submit" isLoading={isSubmitting}>
                {isEditing ? t('restaurants.form.submitSave') : t('restaurants.form.submitCreate')}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => {
                  const nextStep = STEP_IDS[currentStepIndex + 1];
                  if (nextStep) {
                    void goToStep(nextStep);
                  }
                }}
              >
                {t('common.next')}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

// Helper components
function ReviewSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      <dl className="mt-2 divide-y divide-gray-100">{children}</dl>
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="flex justify-between py-2">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="text-sm font-medium text-gray-900">{value ?? '-'}</dd>
    </div>
  );
}

export default RestaurantFormPage;
