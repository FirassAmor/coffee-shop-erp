// Restaurant Types

export type SubscriptionTier = 'FREE' | 'BASIC' | 'PREMIUM' | 'ENTERPRISE';
export type SubscriptionStatus = 'ACTIVE' | 'TRIAL' | 'SUSPENDED' | 'CANCELLED';
export type StaffRole = 'MANAGER' | 'STAFF' | 'KITCHEN' | 'CASHIER';

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface Location {
  latitude: number;
  longitude: number;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description?: string;
  logoUrl?: string;
  coverImageUrl?: string;
  email: string;
  phone: string;
  website?: string;
  address: Address;
  location?: Location;
  timezone: string;
  currency: string;
  taxRate: number;
  serviceChargeRate: number;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt?: string;
  trialEndsAt?: string;
  tableCount: number;
  maxStaffCount: number;
  isActive: boolean;
  onboardingCompleted: boolean;
  onboardingStep: number;
  featuresEnabled?: Record<string, boolean>;
  settings?: RestaurantSettings;
  businessHours?: BusinessHour[];
  createdAt: string;
  updatedAt: string;
}

export interface RestaurantSettings {
  allowOnlineOrdering: boolean;
  requireCustomerInfo: boolean;
  autoAcceptOrders: boolean;
  enableTableService: boolean;
  enableTakeout: boolean;
  enableDelivery: boolean;
  minimumOrderAmount: number;
  maxItemsPerOrder: number;
  orderPreparationTime: number;
  maxOrdersPerHour?: number;
  enableTips: boolean;
  suggestedTipPercentages: number[];
  enableSplitPayment?: boolean;
  enableCashPayment?: boolean;
  enableCardPayment?: boolean;
  receiptHeaderText?: string;
  receiptFooterText?: string;
  receiptShowLogo?: boolean;
  receiptShowAddress?: boolean;
  notifyNewOrderEmail: boolean;
  notifyNewOrderSms: boolean;
  notifyOrderReadyCustomer: boolean;
  notificationSound?: boolean;
  kitchenDisplayEnabled: boolean;
  kitchenDisplayColumns: number;
  kitchenDisplayAutoPrint?: boolean;
  enableLoyaltyProgram: boolean;
  loyaltyPointsPerDollar: number;
  loyaltyRedemptionRate?: number;
  qrCodeStyle?: string;
  qrCodeLogoEnabled?: boolean;
  qrCodeColor?: string;
  customCss?: string;
  customDomain?: string;
  apiKeyEnabled?: boolean;
  webhookUrl?: string;
}

export interface BusinessHour {
  id?: string;
  dayOfWeek: number; // 0 = Sunday
  dayName?: string;
  isOpen: boolean;
  openTime: string; // HH:mm format
  closeTime: string; // HH:mm format
  breakStart?: string;
  breakEnd?: string;
  notes?: string;
}

export interface SpecialHour {
  id: string;
  date: string;
  isClosed: boolean;
  openTime?: string;
  closeTime?: string;
  reason?: string;
}

export interface RestaurantStaff {
  id: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  canManageOrders: boolean;
  canManageMenu: boolean;
  canManageTables: boolean;
  canViewReports: boolean;
  isPrimary: boolean;
  assignedAt: string;
}

export interface StaffInvitation {
  id: string;
  email: string;
  role: StaffRole;
  expiresAt: string;
  createdAt: string;
}

export interface SubscriptionLimits {
  tier: SubscriptionTier;
  maxTables: number;
  maxStaff: number;
  maxMenuItems: number;
  maxOrdersPerMonth?: number;
  maxStorageMb: number;
  features: Record<string, boolean>;
  priceMonthly: number;
  priceYearly: number;
}

// Default subscription limits
export const SUBSCRIPTION_LIMITS: Record<SubscriptionTier, SubscriptionLimits> = {
  FREE: {
    tier: 'FREE',
    maxTables: 5,
    maxStaff: 2,
    maxMenuItems: 25,
    maxOrdersPerMonth: 100,
    maxStorageMb: 50,
    features: {
      online_ordering: false,
      delivery: false,
      loyalty_program: false,
      api_access: false,
      custom_domain: false,
      white_label: false,
      priority_support: false,
    },
    priceMonthly: 0,
    priceYearly: 0,
  },
  BASIC: {
    tier: 'BASIC',
    maxTables: 20,
    maxStaff: 10,
    maxMenuItems: 100,
    maxOrdersPerMonth: 1000,
    maxStorageMb: 500,
    features: {
      online_ordering: true,
      delivery: false,
      loyalty_program: false,
      api_access: false,
      custom_domain: false,
      white_label: false,
      priority_support: false,
    },
    priceMonthly: 29.99,
    priceYearly: 299.99,
  },
  PREMIUM: {
    tier: 'PREMIUM',
    maxTables: 100,
    maxStaff: 50,
    maxMenuItems: 500,
    maxStorageMb: 2000,
    features: {
      online_ordering: true,
      delivery: true,
      loyalty_program: true,
      api_access: true,
      custom_domain: false,
      white_label: false,
      priority_support: true,
    },
    priceMonthly: 79.99,
    priceYearly: 799.99,
  },
  ENTERPRISE: {
    tier: 'ENTERPRISE',
    maxTables: -1, // Unlimited
    maxStaff: -1,
    maxMenuItems: -1,
    maxStorageMb: -1,
    features: {
      online_ordering: true,
      delivery: true,
      loyalty_program: true,
      api_access: true,
      custom_domain: true,
      white_label: true,
      priority_support: true,
    },
    priceMonthly: 199.99,
    priceYearly: 1999.99,
  },
};

// Day names
export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

// Default business hours
export const DEFAULT_BUSINESS_HOURS: BusinessHour[] = DAY_NAMES.map((name, index) => ({
  dayOfWeek: index,
  dayName: name,
  isOpen: index !== 0, // Closed on Sunday by default
  openTime: '09:00',
  closeTime: '21:00',
}));

// Timezone list (simplified)
export const TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Phoenix', label: 'Arizona (MST)' },
  { value: 'America/Anchorage', label: 'Alaska (AKT)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii (HST)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Shanghai', label: 'Shanghai (CST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
];

// Currency list (simplified)
export const CURRENCIES = [
  { value: 'TND', label: 'Tunisian Dinar (DT)', symbol: 'DT' },
  { value: 'USD', label: 'US Dollar ($)', symbol: '$' },
  { value: 'EUR', label: 'Euro (€)', symbol: '€' },
  { value: 'GBP', label: 'British Pound (£)', symbol: '£' },
  { value: 'CAD', label: 'Canadian Dollar (C$)', symbol: 'C$' },
  { value: 'AUD', label: 'Australian Dollar (A$)', symbol: 'A$' },
  { value: 'JPY', label: 'Japanese Yen (¥)', symbol: '¥' },
  { value: 'CNY', label: 'Chinese Yuan (¥)', symbol: '¥' },
  { value: 'MXN', label: 'Mexican Peso (MX$)', symbol: 'MX$' },
];

// Country list (simplified)
export const COUNTRIES = [
  { value: 'US', label: 'United States' },
  { value: 'CA', label: 'Canada' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'AU', label: 'Australia' },
  { value: 'DE', label: 'Germany' },
  { value: 'FR', label: 'France' },
  { value: 'JP', label: 'Japan' },
  { value: 'MX', label: 'Mexico' },
];

// Feature descriptions
export const FEATURE_DESCRIPTIONS: Record<string, { name: string; description: string }> = {
  online_ordering: {
    name: 'Online Ordering',
    description: 'Allow customers to place orders online',
  },
  delivery: {
    name: 'Delivery',
    description: 'Enable delivery orders with address management',
  },
  loyalty_program: {
    name: 'Loyalty Program',
    description: 'Reward returning customers with points',
  },
  api_access: {
    name: 'API Access',
    description: 'Integrate with third-party services via API',
  },
  custom_domain: {
    name: 'Custom Domain',
    description: 'Use your own domain for the ordering page',
  },
  white_label: {
    name: 'White Label',
    description: 'Remove branding for a fully custom experience',
  },
  priority_support: {
    name: 'Priority Support',
    description: '24/7 priority customer support',
  },
};
