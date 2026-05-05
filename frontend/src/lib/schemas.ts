import { z } from 'zod';

// ─── Primitives ───────────────────────────────────────────────────────────────

export const emailSchema = z.string().min(1, 'Email is required').email('Invalid email address');

export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters');

export const phoneSchema = z
  .string()
  .regex(/^[+\d][\d\s\-().]{4,}$/, 'Invalid phone number')
  .optional()
  .or(z.literal(''));

export const positiveIntSchema = z
  .number({ invalid_type_error: 'Must be a number' })
  .int('Must be a whole number')
  .min(1, 'Must be at least 1');

export const nonNegativeSchema = z
  .number({ invalid_type_error: 'Must be a number' })
  .min(0, 'Must be 0 or greater');

// Wraps an optional number schema so that NaN (from an empty <input type="number">
// with valueAsNumber:true) is treated as undefined, letting .default() kick in.
const nanToOptional = (schema: z.ZodDefault<z.ZodOptional<typeof nonNegativeSchema>>) =>
  z.preprocess((v) => (typeof v === 'number' && Number.isNaN(v) ? undefined : v), schema);

// ─── Inventory ────────────────────────────────────────────────────────────────

export const ingredientCategories = [
  'COFFEE',
  'MILK',
  'SYRUP',
  'PASTRY',
  'PRODUCE',
  'CONDIMENT',
  'OTHER',
] as const;

export const purchaseUnits = [
  'Bag',
  'Bottle',
  'Box',
  'Gallon',
  'Kilogram',
  'Liter',
  'Case',
  'Piece',
] as const;

export const ingredientSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200, 'Name must be 200 characters or less'),
  category: z.enum(ingredientCategories, { required_error: 'Category is required' }),
  purchaseUnit: z.enum(purchaseUnits, { required_error: 'Purchase unit is required' }),
  portionsPerUnit: positiveIntSchema,
  currentPortions: nanToOptional(nonNegativeSchema.optional().default(0)),
  minimumAlertPortions: nanToOptional(nonNegativeSchema.optional().default(0)),
  costPerUnit: nanToOptional(nonNegativeSchema.optional().default(0)),
});

export type IngredientFormValues = z.infer<typeof ingredientSchema>;

export const supplyCategories = [
  'CUPS',
  'LIDS',
  'NAPKINS',
  'STRAWS',
  'BAGS',
  'UTENSILS',
  'CLEANING',
  'OTHER',
] as const;

export const supplySchema = z.object({
  name: z.string().min(1, 'Name is required').max(200, 'Name too long'),
  category: z.enum(supplyCategories, { required_error: 'Category is required' }),
  unit: z.string().min(1, 'Unit is required'),
  itemsPerUnit: z.number().int().min(1).optional().nullable(),
  currentBoxes: nanToOptional(nonNegativeSchema.optional().default(0)),
  minimumAlertBoxes: nanToOptional(nonNegativeSchema.optional().default(0)),
  costPerUnit: nanToOptional(nonNegativeSchema.optional().default(0)),
});

export type SupplyFormValues = z.infer<typeof supplySchema>;

// ─── Admin ────────────────────────────────────────────────────────────────────

export const adminLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export type AdminLoginFormValues = z.infer<typeof adminLoginSchema>;

export const createRestaurantSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name too long'),
  type: z.string().min(1, 'Type is required'),
  phone: phoneSchema,
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  addressLine1: z.string().optional().or(z.literal('')),
  city: z.string().optional().or(z.literal('')),
  state: z.string().optional().or(z.literal('')),
  zipCode: z.string().optional().or(z.literal('')),
  country: z.string().optional().or(z.literal('')),
  timezone: z.string().min(1, 'Timezone is required'),
  currency: z.string().min(1, 'Currency is required'),
});

export type CreateRestaurantFormValues = z.infer<typeof createRestaurantSchema>;
