import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { IngredientForm } from './IngredientForm';
import { useInventoryStore } from '@/store/inventoryStore';
import type { Ingredient } from '@/types/inventory';

// Mock the store
vi.mock('@/store/inventoryStore');

// Mock custom Select to use native <select> for testability
vi.mock('@/components/ui/Select', () => ({
  Select: ({
    id,
    name,
    value,
    defaultValue,
    onChange,
    onBlur,
    disabled,
    className,
    children,
  }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
    <select
      id={id}
      name={name}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      className={className}
    >
      {children}
    </select>
  ),
}));

// Mock navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Test utilities
const createMockIngredient = (overrides: Partial<Ingredient> = {}): Ingredient => ({
  id: 'ing-1',
  restaurantId: 'rest-1',
  name: 'Coffee Beans',
  category: 'COFFEE',
  purchaseUnit: 'Bag',
  portionsPerUnit: 100,
  currentPortions: 500,
  currentUnits: 5,
  remainingPortions: 0,
  minimumAlertPortions: 200,
  stockStatus: 'IN_STOCK',
  isActive: true,
  costPerUnit: 25.99,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const createMockStore = (overrides = {}) => ({
  createIngredient: vi.fn().mockResolvedValue(undefined),
  updateIngredient: vi.fn().mockResolvedValue(undefined),
  error: null,
  clearError: vi.fn(),
  ...overrides,
});

const renderWithRouter = (component: React.ReactNode) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('IngredientForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('create mode', () => {
    it('renders create form with empty fields', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientForm mode="create" />);

      expect(screen.getByText('Add Ingredient')).toBeInTheDocument();
      expect(screen.getByLabelText(/ingredient name/i)).toHaveValue('');
      expect(screen.getByRole('button', { name: /create ingredient/i })).toBeInTheDocument();
    });

    it('shows initial stock field in create mode', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientForm mode="create" />);

      expect(screen.getByLabelText(/initial stock/i)).toBeInTheDocument();
    });

    it('shows save and add another button in create mode', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientForm mode="create" />);

      expect(screen.getByRole('button', { name: /save & add another/i })).toBeInTheDocument();
    });
  });

  describe('edit mode', () => {
    it('renders edit form with populated fields', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientForm mode="edit" ingredient={ingredient} />);

      expect(screen.getByText('Edit Ingredient')).toBeInTheDocument();
      expect(screen.getByLabelText(/ingredient name/i)).toHaveValue('Coffee Beans');
      expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
    });

    it('hides initial stock field in edit mode', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientForm mode="edit" ingredient={ingredient} />);

      expect(screen.queryByLabelText(/initial stock/i)).not.toBeInTheDocument();
    });

    it('disables purchase unit field in edit mode', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientForm mode="edit" ingredient={ingredient} />);

      const purchaseUnitSelect = screen.getByLabelText(/purchase unit/i);
      expect(purchaseUnitSelect).toBeDisabled();
    });

    it('does not show save and add another button in edit mode', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientForm mode="edit" ingredient={ingredient} />);

      expect(screen.queryByRole('button', { name: /save & add another/i })).not.toBeInTheDocument();
    });
  });

  describe('form validation', () => {
    it('shows error when name is empty', async () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      // Try to submit without filling name
      await user.click(screen.getByRole('button', { name: /create ingredient/i }));

      await waitFor(() => {
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });
    });

    it('shows error when category is not selected', async () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      // Fill name only
      await user.type(screen.getByLabelText(/ingredient name/i), 'Test Ingredient');
      await user.click(screen.getByRole('button', { name: /create ingredient/i }));

      await waitFor(() => {
        expect(screen.getByText(/category is required/i)).toBeInTheDocument();
      });
    });

    it('shows error when purchase unit is not selected', async () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      // Fill name and select category
      await user.type(screen.getByLabelText(/ingredient name/i), 'Test Ingredient');
      await user.selectOptions(screen.getByLabelText(/category/i), 'COFFEE');
      await user.click(screen.getByRole('button', { name: /create ingredient/i }));

      await waitFor(() => {
        expect(screen.getByText(/purchase unit is required/i)).toBeInTheDocument();
      });
    });

    it('shows error for name exceeding max length', async () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      // Fill name with more than 200 characters
      const longName = 'A'.repeat(201);
      await user.type(screen.getByLabelText(/ingredient name/i), longName);
      await user.click(screen.getByRole('button', { name: /create ingredient/i }));

      await waitFor(() => {
        expect(screen.getByText(/200 characters or less/i)).toBeInTheDocument();
      });
    });
  });

  describe('unit preview', () => {
    it('shows unit preview when purchase unit and portions are set', async () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      await user.selectOptions(screen.getByLabelText(/purchase unit/i), 'Bag');
      await user.clear(screen.getByLabelText(/portions per unit/i));
      await user.type(screen.getByLabelText(/portions per unit/i), '50');

      expect(screen.getByText(/1 Bag = 50 portions/i)).toBeInTheDocument();
    });

    it('shows coffee-specific preview for coffee category', async () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      await user.selectOptions(screen.getByLabelText(/category/i), 'COFFEE');
      await user.selectOptions(screen.getByLabelText(/purchase unit/i), 'Bag');
      await user.clear(screen.getByLabelText(/portions per unit/i));
      await user.type(screen.getByLabelText(/portions per unit/i), '100');

      expect(screen.getByText(/espresso shots/i)).toBeInTheDocument();
    });
  });

  describe('portions warning', () => {
    it('shows warning when changing portions per unit in edit mode', async () => {
      const ingredient = createMockIngredient({ portionsPerUnit: 100 });
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="edit" ingredient={ingredient} />);

      // Change portions per unit
      await user.clear(screen.getByLabelText(/portions per unit/i));
      await user.type(screen.getByLabelText(/portions per unit/i), '50');

      expect(screen.getByText(/changing portions per unit will affect/i)).toBeInTheDocument();
    });
  });

  describe('form submission', () => {
    it('calls createIngredient on successful create submission', async () => {
      const mockCreateIngredient = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          createIngredient: mockCreateIngredient,
        }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      // Fill all required fields
      await user.type(screen.getByLabelText(/ingredient name/i), 'New Coffee');
      await user.selectOptions(screen.getByLabelText(/category/i), 'COFFEE');
      await user.selectOptions(screen.getByLabelText(/purchase unit/i), 'Bag');
      await user.clear(screen.getByLabelText(/portions per unit/i));
      await user.type(screen.getByLabelText(/portions per unit/i), '100');

      await user.click(screen.getByRole('button', { name: /create ingredient/i }));

      await waitFor(() => {
        expect(mockCreateIngredient).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'New Coffee',
            category: 'COFFEE',
            purchaseUnit: 'Bag',
            portionsPerUnit: 100,
          })
        );
      });
    });

    it('calls updateIngredient on successful edit submission', async () => {
      const ingredient = createMockIngredient();
      const mockUpdateIngredient = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          updateIngredient: mockUpdateIngredient,
        }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="edit" ingredient={ingredient} />);

      // Change name
      await user.clear(screen.getByLabelText(/ingredient name/i));
      await user.type(screen.getByLabelText(/ingredient name/i), 'Updated Coffee');

      await user.click(screen.getByRole('button', { name: /save changes/i }));

      await waitFor(() => {
        expect(mockUpdateIngredient).toHaveBeenCalledWith(
          ingredient.id,
          expect.objectContaining({
            name: 'Updated Coffee',
          })
        );
      });
    });

    it('navigates back after successful create', async () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      // Fill all required fields
      await user.type(screen.getByLabelText(/ingredient name/i), 'New Coffee');
      await user.selectOptions(screen.getByLabelText(/category/i), 'COFFEE');
      await user.selectOptions(screen.getByLabelText(/purchase unit/i), 'Bag');
      await user.clear(screen.getByLabelText(/portions per unit/i));
      await user.type(screen.getByLabelText(/portions per unit/i), '100');

      await user.click(screen.getByRole('button', { name: /create ingredient/i }));

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/inventory/ingredients');
      });
    });

    it('navigates to detail page after successful edit', async () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="edit" ingredient={ingredient} />);

      await user.click(screen.getByRole('button', { name: /save changes/i }));

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(`/inventory/ingredients/${ingredient.id}`);
      });
    });
  });

  describe('cancel button', () => {
    it('navigates back when cancel is clicked', async () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      await user.click(screen.getByRole('button', { name: /cancel/i }));

      expect(mockNavigate).toHaveBeenCalledWith(-1);
    });
  });

  describe('error display', () => {
    it('displays store error when present', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          error: 'Failed to create ingredient',
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientForm mode="create" />);

      expect(screen.getByText('Failed to create ingredient')).toBeInTheDocument();
    });
  });

  describe('loading state', () => {
    it('shows loading state during submission', async () => {
      // Create a promise that we can control
      let resolvePromise: () => void;
      const createPromise = new Promise<void>((resolve) => {
        resolvePromise = resolve;
      });

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          createIngredient: vi.fn().mockReturnValue(createPromise),
        }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      // Fill required fields
      await user.type(screen.getByLabelText(/ingredient name/i), 'New Coffee');
      await user.selectOptions(screen.getByLabelText(/category/i), 'COFFEE');
      await user.selectOptions(screen.getByLabelText(/purchase unit/i), 'Bag');
      await user.clear(screen.getByLabelText(/portions per unit/i));
      await user.type(screen.getByLabelText(/portions per unit/i), '100');

      await user.click(screen.getByRole('button', { name: /create ingredient/i }));

      // Should show loading state
      expect(screen.getByText(/saving/i)).toBeInTheDocument();

      // Resolve the promise
      resolvePromise!();
    });

    it('disables inputs during submission', async () => {
      let resolvePromise: () => void;
      const createPromise = new Promise<void>((resolve) => {
        resolvePromise = resolve;
      });

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          createIngredient: vi.fn().mockReturnValue(createPromise),
        }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientForm mode="create" />);

      // Fill required fields
      await user.type(screen.getByLabelText(/ingredient name/i), 'New Coffee');
      await user.selectOptions(screen.getByLabelText(/category/i), 'COFFEE');
      await user.selectOptions(screen.getByLabelText(/purchase unit/i), 'Bag');
      await user.clear(screen.getByLabelText(/portions per unit/i));
      await user.type(screen.getByLabelText(/portions per unit/i), '100');

      await user.click(screen.getByRole('button', { name: /create ingredient/i }));

      // Submit button should be disabled
      expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled();

      resolvePromise!();
    });
  });
});
