---
name: react-typescript-frontend
description: >
  Use this skill for ALL React/TypeScript frontend tasks: creating
  components, stores, services, forms, and pages. Enforces project
  structure, component patterns, and state management conventions.
---

# React TypeScript Frontend Skill

## Project Structure
/src
/features            ← Feature-first organization
/tables            ← One folder per feature
/pages           ← Route-level components
/components      ← Feature-specific components
/hooks           ← Feature-specific hooks
/store               ← Zustand global stores
/services            ← API service functions
/components          ← Shared UI components
/lib                 ← Utilities (api client, helpers)
/types               ← Shared TypeScript types

## Non-Negotiable Rules

1. **TypeScript strict mode always - never use `any`**
2. **Use Zustand for global state, useState for local UI state**
3. **API calls ONLY in service files - never directly in components**
4. **All forms use React Hook Form + Zod validation**
5. **All async actions have loading + error states**
6. **Optimistic updates for status changes with rollback on error**
7. **Never import store actions directly in child components - pass as props**
8. **Always handle the null/undefined case - never assume data exists**

## Component Pattern
```tsx
// /src/features/example/components/ExampleCard.tsx

import { useState } from 'react';
import { ExampleItem } from '@/store/exampleStore';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

// 1. Always define explicit props interface
interface ExampleCardProps {
  item: ExampleItem;
  onAction: (id: string) => Promise<void>;
  className?: string;
}

// 2. Named export (not default)
export function ExampleCard({ item, onAction, className }: ExampleCardProps) {
  // 3. Local UI state only
  const [isLoading, setIsLoading] = useState(false);

  const handleAction = async () => {
    setIsLoading(true);
    try {
      await onAction(item.id);
      toast.success('Action completed');
    } catch (error: any) {
      toast.error(error?.message || 'Something went wrong');
    } finally {
      setIsLoading(false);
    }
  };

  // 4. Guard against missing data
  if (!item) return null;

  return (
    <div className={`rounded-2xl bg-white border p-4 ${className ?? ''}`}>
      <h3 className="font-semibold text-gray-900">{item.name}</h3>
      <Button
        onClick={handleAction}
        disabled={isLoading}
        size="sm"
        className="mt-3"
      >
        {isLoading ? 'Loading...' : 'Action'}
      </Button>
    </div>
  );
}
```

## Zustand Store Pattern
```typescript
// /src/store/exampleStore.ts

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import * as exampleService from '@/services/exampleService';

// 1. Export all types
export interface ExampleItem {
  id: string;
  restaurantId: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// 2. Separate state from actions in interface
interface ExampleState {
  // Data
  items: ExampleItem[];
  selectedItem: ExampleItem | null;
  loading: boolean;
  error: string | null;

  // Actions
  fetchItems: () => Promise<void>;
  createItem: (data: CreateItemData) => Promise<void>;
  updateItem: (id: string, data: Partial<ExampleItem>) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  setSelectedItem: (item: ExampleItem | null) => void;
}

export interface CreateItemData {
  name: string;
}

export const useExampleStore = create<ExampleState>()(
  devtools(
    (set, get) => ({
      // Initial state
      items: [],
      selectedItem: null,
      loading: false,
      error: null,

      fetchItems: async () => {
        set({ loading: true, error: null });
        try {
          const items = await exampleService.list();
          set({ items, loading: false });
        } catch (error: any) {
          set({ loading: false, error: error.message });
          throw error;
        }
      },

      createItem: async (data) => {
        const item = await exampleService.create(data);
        // Append to list without refetch
        set((state) => ({ items: [...state.items, item] }));
      },

      updateItem: async (id, data) => {
        // Optimistic update
        const previous = get().items;
        set((state) => ({
          items: state.items.map((i) =>
            i.id === id ? { ...i, ...data } : i
          ),
        }));

        try {
          const updated = await exampleService.update(id, data);
          set((state) => ({
            items: state.items.map((i) => (i.id === id ? updated : i)),
          }));
        } catch (error) {
          set({ items: previous }); // Rollback
          throw error;
        }
      },

      deleteItem: async (id) => {
        // Optimistic delete
        const previous = get().items;
        set((state) => ({
          items: state.items.filter((i) => i.id !== id),
        }));

        try {
          await exampleService.delete_(id);
        } catch (error) {
          set({ items: previous }); // Rollback
          throw error;
        }
      },

      setSelectedItem: (item) => set({ selectedItem: item }),
    }),
    { name: 'example-store' }
  )
);
```

## Service Pattern
```typescript
// /src/services/exampleService.ts

import api from '@/lib/api'; // Axios instance with auth header
import type { ExampleItem, CreateItemData } from '@/store/exampleStore';

// One function per API call - always typed
export async function list(): Promise<ExampleItem[]> {
  const response = await api.get('/examples');
  return response.data.data;
}

export async function create(data: CreateItemData): Promise<ExampleItem> {
  const response = await api.post('/examples', data);
  return response.data.data;
}

export async function update(
  id: string,
  data: Partial<ExampleItem>
): Promise<ExampleItem> {
  const response = await api.put(`/examples/${id}`, data);
  return response.data.data;
}

// Note: delete_ avoids JS reserved word conflict
export async function delete_(id: string): Promise<void> {
  await api.delete(`/examples/${id}`);
}
```

## Form Pattern (React Hook Form + Zod)
```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Form, FormControl, FormField,
  FormItem, FormLabel, FormMessage, FormDescription,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

// 1. Define schema
const schema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  capacity: z.number().min(1, 'Must be at least 1'),
});

type FormData = z.infer<typeof schema>;

interface ExampleFormProps {
  onSubmit: (data: FormData) => Promise<void>;
  onCancel: () => void;
  initialData?: Partial<FormData>;
}

export function ExampleForm({ onSubmit, onCancel, initialData }: ExampleFormProps) {
  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initialData?.name ?? '',
      capacity: initialData?.capacity ?? 1,
    },
  });

  const { isSubmitting } = form.formState;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name *</FormLabel>
              <FormControl>
                <Input {...field} disabled={isSubmitting} />
              </FormControl>
              <FormDescription>A helpful description</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex gap-3">
          <Button type="submit" disabled={isSubmitting} className="flex-1">
            {isSubmitting ? 'Saving...' : 'Save'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
            className="flex-1"
          >
            Cancel
          </Button>
        </div>
      </form>
    </Form>
  );
}
```

## Naming Conventions

| What | Convention | Example |
|------|-----------|---------|
| Files | PascalCase for components | `TableCard.tsx` |
| Files | camelCase for hooks/services/stores | `tableStore.ts` |
| Components | PascalCase | `TableCard` |
| Hooks | `use` prefix | `useQRCode` |
| Store files | `[feature]Store.ts` | `tableStore.ts` |
| Service files | `[feature]Service.ts` | `tableService.ts` |
| Props interfaces | `[Component]Props` | `TableCardProps` |
| Enums | PascalCase values | `TableStatus.AVAILABLE` |

## Styling Rules

- TailwindCSS utility classes only - no custom CSS except print styles
- Responsive: mobile-first (`sm:`, `md:`, `lg:`)
- Dark mode uses `dark:` prefix (kitchen display only)
- Colors from design system: amber (primary), gray (neutral), red/green/yellow/orange (status)
- Border radius: `rounded-2xl` for cards, `rounded-lg` for buttons/inputs
- Shadows: `shadow-sm` default, `shadow-md` on hover

## Status Color Map (USE ALWAYS)
AVAILABLE   → green-*   (green-100 bg, green-700 text, green-300 border)
OCCUPIED    → red-*     (red-100 bg, red-700 text, red-300 border)
CLEANING    → orange-*  (orange-100 bg, orange-700 text, orange-300 border)
RESERVED    → yellow-*  (yellow-100 bg, yellow-700 text, yellow-300 border)
OUT_OF_SVC  → gray-*    (gray-100 bg, gray-600 text, gray-200 border)
