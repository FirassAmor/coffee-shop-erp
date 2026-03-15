import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRestaurantStore } from '@/store/restaurantStore';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { TIMEZONES, CURRENCIES, COUNTRIES } from '@/types/restaurant';
import toast from 'react-hot-toast';

// Form schema
const restaurantSchema = z.object({
  ownerId: z.string().uuid('Invalid owner ID'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(200),
  slug: z.string().regex(/^[a-z0-9-]*$/, 'Only lowercase letters, numbers, and hyphens').optional(),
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

const STEPS: { id: Step; label: string }[] = [
  { id: 'basic', label: 'Basic Info' },
  { id: 'address', label: 'Address' },
  { id: 'settings', label: 'Settings' },
  { id: 'review', label: 'Review' },
];

export function RestaurantFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditing = !!id;

  const [currentStep, setCurrentStep] = useState<Step>('basic');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generatedSlug, setGeneratedSlug] = useState('');

  const { createRestaurant, updateRestaurant, fetchRestaurant, currentRestaurant, isLoading } = useRestaurantStore();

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
      taxRate: 0,
      serviceChargeRate: 0,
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
    if (isValid || STEPS.findIndex((s) => s.id === step) < STEPS.findIndex((s) => s.id === currentStep)) {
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
        toast.success('Restaurant updated successfully');
      } else {
        await createRestaurant(data);
        toast.success('Restaurant created successfully');
      }
      navigate('/admin/restaurants');
    } catch {
      toast.error(isEditing ? 'Failed to update restaurant' : 'Failed to create restaurant');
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
          <h1 className="text-2xl font-bold text-gray-900">
            {isEditing ? 'Edit Restaurant' : 'Create Restaurant'}
          </h1>
          <p className="mt-1 text-gray-600">
            {isEditing
              ? 'Update restaurant details'
              : 'Set up a new restaurant in the system'}
          </p>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {STEPS.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <button
                  onClick={() => goToStep(step.id)}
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
                <h2 className="text-lg font-semibold">Basic Information</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Owner ID"
                  {...register('ownerId')}
                  error={errors.ownerId?.message}
                  placeholder="UUID of the owner user"
                />
                
                <Input
                  label="Restaurant Name"
                  {...register('name')}
                  error={errors.name?.message}
                  placeholder="e.g., Joe's Coffee Shop"
                />

                {generatedSlug && (
                  <div className="text-sm text-gray-500">
                    URL slug: <span className="font-mono">{generatedSlug}</span>
                  </div>
                )}

                <Input
                  label="Email"
                  type="email"
                  {...register('email')}
                  error={errors.email?.message}
                  placeholder="contact@restaurant.com"
                />

                <Input
                  label="Phone"
                  {...register('phone')}
                  error={errors.phone?.message}
                  placeholder="+1 (555) 123-4567"
                />

                <Input
                  label="Website"
                  {...register('website')}
                  error={errors.website?.message}
                  placeholder="https://www.restaurant.com"
                />

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Description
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
                <h2 className="text-lg font-semibold">Address</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Address Line 1"
                  {...register('addressLine1')}
                  error={errors.addressLine1?.message}
                  placeholder="123 Main Street"
                />

                <Input
                  label="Address Line 2"
                  {...register('addressLine2')}
                  error={errors.addressLine2?.message}
                  placeholder="Suite 100 (optional)"
                />

                <div className="grid gap-4 md:grid-cols-2">
                  <Input
                    label="City"
                    {...register('city')}
                    error={errors.city?.message}
                    placeholder="New York"
                  />
                  <Input
                    label="State/Province"
                    {...register('state')}
                    error={errors.state?.message}
                    placeholder="NY"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Input
                    label="ZIP/Postal Code"
                    {...register('zipCode')}
                    error={errors.zipCode?.message}
                    placeholder="10001"
                  />
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Country
                    </label>
                    <select
                      {...register('country')}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                    >
                      {COUNTRIES.map((country) => (
                        <option key={country.value} value={country.value}>
                          {country.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 3: Settings */}
          {currentStep === 'settings' && (
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">Settings</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Timezone
                    </label>
                    <select
                      {...register('timezone')}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                    >
                      {TIMEZONES.map((tz) => (
                        <option key={tz.value} value={tz.value}>
                          {tz.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Currency
                    </label>
                    <select
                      {...register('currency')}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Input
                    label="Tax Rate (%)"
                    type="number"
                    step="0.01"
                    {...register('taxRate', { valueAsNumber: true })}
                    error={errors.taxRate?.message}
                    placeholder="8.25"
                  />
                  <Input
                    label="Service Charge (%)"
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
                      Subscription Tier
                    </label>
                    <select
                      {...register('subscriptionTier')}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                    >
                      <option value="FREE">Free</option>
                      <option value="BASIC">Basic - $29.99/mo</option>
                      <option value="PREMIUM">Premium - $79.99/mo</option>
                      <option value="ENTERPRISE">Enterprise - $199.99/mo</option>
                    </select>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 4: Review */}
          {currentStep === 'review' && (
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold">Review & Submit</h2>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <ReviewSection title="Basic Info">
                    <ReviewItem label="Name" value={watch('name')} />
                    <ReviewItem label="Email" value={watch('email')} />
                    <ReviewItem label="Phone" value={watch('phone')} />
                    <ReviewItem label="Website" value={watch('website') ?? 'Not provided'} />
                  </ReviewSection>

                  <ReviewSection title="Address">
                    <ReviewItem
                      label="Address"
                      value={`${watch('addressLine1')}, ${watch('city')}, ${watch('state')} ${watch('zipCode')}`}
                    />
                    <ReviewItem label="Country" value={watch('country')} />
                  </ReviewSection>

                  <ReviewSection title="Settings">
                    <ReviewItem label="Timezone" value={watch('timezone')} />
                    <ReviewItem label="Currency" value={watch('currency')} />
                    <ReviewItem label="Tax Rate" value={`${watch('taxRate')}%`} />
                    <ReviewItem label="Service Charge" value={`${watch('serviceChargeRate') ?? 0}%`} />
                    {!isEditing && (
                      <ReviewItem label="Subscription" value={watch('subscriptionTier')} />
                    )}
                  </ReviewSection>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Navigation */}
          <div className="mt-6 flex justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (currentStepIndex === 0) {
                  navigate(-1);
                } else {
                  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                  setCurrentStep(STEPS[currentStepIndex - 1]!.id);
                }
              }}
            >
              {currentStepIndex === 0 ? 'Cancel' : 'Previous'}
            </Button>

            {currentStep === 'review' ? (
              <Button type="submit" isLoading={isSubmitting}>
                {isEditing ? 'Save Changes' : 'Create Restaurant'}
              </Button>
            ) : (
              <Button
                type="button"
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                onClick={() => goToStep(STEPS[currentStepIndex + 1]!.id)}
              >
                Next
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
