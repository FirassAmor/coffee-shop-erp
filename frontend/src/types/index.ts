// ============================================================================
// User Types
// ============================================================================

export type UserRole = 'SUPER_ADMIN' | 'OWNER' | 'MANAGER' | 'STAFF' | 'KITCHEN' | 'CUSTOMER';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  restaurantId?: string;
  phone?: string;
  isActive: boolean;
  isEmailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Auth Types
// ============================================================================

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: UserRole;
  restaurantId?: string;
  phone?: string;
}

export interface UpdateProfileData {
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
}

export interface AuthResponse {
  user: User;
  tokens: TokenResponse;
}

// ============================================================================
// Restaurant Types - Re-exported from restaurant.ts
// ============================================================================

export type {
  Restaurant,
  RestaurantSettings,
  BusinessHour as OperatingHours,
  Address,
  Location,
  SubscriptionTier,
  SubscriptionStatus,
  StaffRole,
  RestaurantStaff,
} from './restaurant';

export type RestaurantStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'CLOSED';

// ============================================================================
// Menu Types
// ============================================================================

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  restaurantId: string;
  name: string;
  description?: string;
  price: number; // In cents
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  isAvailable: boolean;
  preparationTime: number;
  allergens: string[];
  tags: string[];
  variants?: MenuItemVariant[];
  options?: MenuItemOption[];
  createdAt: string;
  updatedAt: string;
}

export interface MenuItemVariant {
  id: string;
  menuItemId: string;
  name: string;
  priceModifier: number; // In cents
  isDefault: boolean;
  isAvailable: boolean;
}

export interface MenuItemOption {
  id: string;
  menuItemId: string;
  name: string;
  priceModifier: number; // In cents
  isRequired: boolean;
  maxSelections: number;
  isAvailable: boolean;
}

// ============================================================================
// Order Types
// ============================================================================

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'COMPLETED'
  | 'CANCELLED';

export type OrderType = 'DINE_IN' | 'TAKEOUT' | 'DELIVERY';

export type PaymentStatus = 'PENDING' | 'PAID' | 'REFUNDED' | 'FAILED';

export type PaymentMethod = 'CASH' | 'CARD' | 'DIGITAL_WALLET' | 'OTHER';

export type OrderItemStatus = 'PENDING' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';

export interface Order {
  id: string;
  orderNumber: string;
  restaurantId: string;
  tableId?: string;
  customerId?: string;
  status: OrderStatus;
  type: OrderType;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  serviceCharge: number;
  tip: number;
  total: number;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  notes?: string;
  customerName?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  menuItemName: string;
  variantId?: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  status: OrderItemStatus;
  notes?: string;
  options?: OrderItemOption[];
}

export interface OrderItemOption {
  id: string;
  orderItemId: string;
  optionId: string;
  optionName: string;
  priceModifier: number;
}

// ============================================================================
// Table Types
// ============================================================================

export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning' | 'out_of_service';

export interface Table {
  id: string;
  restaurantId: string;
  tableNumber: number;
  name?: string;
  qrCode: string;
  capacity: number;
  status: TableStatus;
  section?: string;
  location?: string;
  currentOrderId?: string;
  occupiedAt?: string;
  occupiedBy?: string;
  isActive: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TableSession {
  id: string;
  tableId: string;
  restaurantId?: string;
  orderId?: string;
  customerName?: string;
  partySize: number;
  startedAt: string;
  endedAt?: string;
  durationMinutes?: number;
  totalAmount?: number;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface OccupancyStats {
  totalTables: number;
  occupiedTables: number;
  availableTables: number;
  reservedTables: number;
  cleaningTables: number;
  outOfServiceTables: number;
  occupancyRate: number;
  avgSessionMinutes: number;
}

// ============================================================================
// Cart Types
// ============================================================================

export interface CartItemOption {
  option: MenuItemOption;
  quantity: number;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  variant?: MenuItemVariant;
  selectedOptions: CartItemOption[];
  notes?: string;
}

export interface Cart {
  restaurantId: string;
  tableId?: string;
  items: CartItem[];
}

// ============================================================================
// API Types
// ============================================================================

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  data?: T;
  error?: ApiError;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

export interface Pagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface SortOption {
  field: string;
  direction: 'asc' | 'desc';
}

export interface FilterOption {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'like' | 'in';
  value: string | number | boolean | string[];
}

// ============================================================================
// WebSocket Types
// ============================================================================

export type WebSocketMessageType =
  | 'order.created'
  | 'order.updated'
  | 'order.status_changed'
  | 'item.status_changed'
  | 'table.status_changed'
  | 'stock.updated'
  | 'notification.created'
  | 'notification.read'
  | 'bill_requested'
  | 'bill_acknowledged'
  | 'waiter.requested'
  | 'waiter.acknowledged'
  | 'ping'
  | 'pong';

export interface WebSocketMessage<T = unknown> {
  type: WebSocketMessageType;
  payload: T;
  timestamp: string;
}

export interface OrderNotification {
  orderId: string;
  orderNumber: string;
  tableNumber?: string;
  status: OrderStatus;
  message: string;
}

// ============================================================================
// Notification Types
// ============================================================================

export type NotificationType =
  | 'order.new'
  | 'order.status'
  | 'bill.requested'
  | 'bill.acknowledged'
  | 'table.cleaning'
  | 'waiter.requested'
  | 'stock.low'
  | 'stock.critical';

export type NotificationSeverity = 'info' | 'warning' | 'critical';

export interface Notification {
  id: string;
  restaurantId: string;
  userId?: string;
  type: NotificationType;
  title: string;
  message: string;
  severity: NotificationSeverity;
  targetRoles?: string[];
  referenceType?: string;
  referenceId?: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  expiresAt?: string;
}

export interface NotificationListResponse {
  notifications: Notification[];
  total: number;
}

export interface UnreadCountResponse {
  count: number;
}

// ============================================================================
// Claim Types
// ============================================================================

export type ClaimType = 'PRODUCT_QUALITY' | 'SERVICE' | 'GENERAL_FEEDBACK';
export type ClaimCategory =
  | 'FOOD_QUALITY'
  | 'WRONG_ITEM'
  | 'MISSING_ITEM'
  | 'SLOW_SERVICE'
  | 'RUDE_STAFF'
  | 'CLEANLINESS'
  | 'COMPLIMENT'
  | 'SUGGESTION'
  | 'OTHER';
export type ClaimPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type ClaimStatus = 'PENDING' | 'UNDER_REVIEW' | 'RESOLVED' | 'CLOSED';

export interface Claim {
  id: string;
  restaurantId: string;
  orderId?: string;
  menuItemId?: string;
  menuItemName?: string;
  claimType: ClaimType;
  category: ClaimCategory;
  priority: ClaimPriority;
  status: ClaimStatus;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  title: string;
  description: string;
  images: string[];
  assignedToId?: string;
  assignedToName?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  orderNumber?: string;
  createdAt: string;
  updatedAt: string;
  responses?: ClaimResponseItem[];
}

export interface ClaimResponseItem {
  id: string;
  claimId: string;
  userId: string;
  userName: string;
  message: string;
  isInternal: boolean;
  createdAt: string;
}

export interface ClaimStats {
  totalClaims: number;
  pendingClaims: number;
  underReviewClaims: number;
  resolvedClaims: number;
  byCategory: Record<string, number>;
  byPriority: Record<string, number>;
  byMenuItem: Record<string, number>;
  avgResolutionHours: number;
}

export interface ClaimListResponse {
  claims: Claim[];
  total: number;
  limit: number;
  offset: number;
}

// ============================================================================
// Inventory Types - Re-exported from inventory.ts
// ============================================================================

export type {
  Ingredient,
  Supply,
  StockMovement,
  StockAlerts,
  InventoryDashboard,
  IngredientCategory,
  PurchaseUnit,
  SupplyCategory,
  StockStatus,
  ItemType,
  MovementType,
  MovementReason,
  IngredientAlert,
  IngredientUsage,
  CreateIngredientInput,
  UpdateIngredientInput,
  CreateSupplyInput,
  UpdateSupplyInput,
  AddStockInput,
  ReduceStockInput,
  AddBoxesInput,
  UseBoxInput,
  IngredientFilters,
  SupplyFilters,
  MovementFilters,
} from './inventory';

// ============================================================================
// Stats Types
// ============================================================================

export interface DashboardStats {
  todayRevenue: number;
  activeOrders: number;
  tablesOccupied: number;
  averageOrderValue: number;
  revenueChange: number;
  ordersChange: number;
}

export interface OrderStats {
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  averagePreparationTime: number;
  totalRevenue: number;
}

// ============================================================================
// Form Types
// ============================================================================

export interface MenuItemFormData {
  name: string;
  description?: string;
  price: number;
  categoryId: string;
  isAvailable: boolean;
  preparationTime: number;
  allergens: string[];
  tags: string[];
}

export interface TableFormData {
  tableNumber: number;
  name?: string;
  capacity: number;
  section?: string;
  location?: string;
  notes?: string;
}

export interface RestaurantFormData {
  name: string;
  description?: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  phone: string;
  email?: string;
  website?: string;
  currency: string;
  timezone: string;
}
