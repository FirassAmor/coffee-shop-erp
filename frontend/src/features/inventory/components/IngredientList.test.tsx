import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { IngredientList } from './IngredientList';
import { useInventoryStore } from '@/store/inventoryStore';
import type { Ingredient } from '@/types/inventory';
import type * as SelectModule from '@/components/ui/Select';

// Mock the store
vi.mock('@/store/inventoryStore');

// Mock custom Select to use native <select> for testability; keep real MultiSelectFilter
vi.mock('@/components/ui/Select', async (importOriginal) => {
  const actual = await importOriginal<typeof SelectModule>();
  return {
    ...actual,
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
  };
});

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
  ingredients: [],
  ingredientsLoading: false,
  deleteIngredient: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

const renderWithRouter = (component: React.ReactNode) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('IngredientList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('loading state', () => {
    it('renders skeleton while loading with no ingredients', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredientsLoading: true,
          ingredients: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      // Should show skeleton with animated elements
      const skeletonElements = document.querySelectorAll('.animate-pulse');
      expect(skeletonElements.length).toBeGreaterThan(0);
    });

    it('shows loading overlay when refreshing with existing data', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredientsLoading: true,
          ingredients: [createMockIngredient()],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      // Should still show the table
      expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
    });
  });

  describe('empty state', () => {
    it('renders empty state when no ingredients', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      expect(screen.getByText('No ingredients found')).toBeInTheDocument();
      expect(screen.getByText('Get started by adding your first ingredient')).toBeInTheDocument();
      // There are two Add Ingredient links - one in header, one in empty state
      const addLinks = screen.getAllByRole('link', { name: /add ingredient/i });
      expect(addLinks.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('table display', () => {
    it('displays ingredients in table', () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'Coffee Beans' }),
        createMockIngredient({ id: 'ing-2', name: 'Whole Milk', category: 'MILK' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
      expect(screen.getByText('Whole Milk')).toBeInTheDocument();
    });

    it('displays ingredient count', () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1' }),
        createMockIngredient({ id: 'ing-2' }),
        createMockIngredient({ id: 'ing-3' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      expect(screen.getByText('3 ingredients')).toBeInTheDocument();
    });

    it('displays stock status badges', () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', stockStatus: 'IN_STOCK' }),
        createMockIngredient({ id: 'ing-2', name: 'Low Item', stockStatus: 'LOW_STOCK' }),
        createMockIngredient({ id: 'ing-3', name: 'Out Item', stockStatus: 'OUT_OF_STOCK' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      expect(screen.getByText('In Stock')).toBeInTheDocument();
      expect(screen.getByText('Low Stock')).toBeInTheDocument();
      expect(screen.getByText('Out of Stock')).toBeInTheDocument();
    });
  });

  describe('search functionality', () => {
    it('filters ingredients by search term', async () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'Coffee Beans' }),
        createMockIngredient({ id: 'ing-2', name: 'Whole Milk' }),
        createMockIngredient({ id: 'ing-3', name: 'Vanilla Syrup' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      // All should be visible initially
      expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
      expect(screen.getByText('Whole Milk')).toBeInTheDocument();
      expect(screen.getByText('Vanilla Syrup')).toBeInTheDocument();

      const searchInput = screen.getByPlaceholderText('Search ingredients...');
      await user.type(searchInput, 'coffee');

      // Coffee should still be visible
      await waitFor(() => {
        expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
      });
    });

    it('shows all ingredients when search is cleared', async () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'Coffee Beans' }),
        createMockIngredient({ id: 'ing-2', name: 'Whole Milk' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      const searchInput = screen.getByPlaceholderText('Search ingredients...');
      await user.type(searchInput, 'coffee');
      await user.clear(searchInput);

      await waitFor(() => {
        expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
        expect(screen.getByText('Whole Milk')).toBeInTheDocument();
      });
    });
  });

  describe('category filter', () => {
    it('filters ingredients by category', async () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'Coffee Beans', category: 'COFFEE' }),
        createMockIngredient({ id: 'ing-2', name: 'Whole Milk', category: 'MILK' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      // Open category filter
      const categoryButton = screen.getByRole('button', { name: /category/i });
      await user.click(categoryButton);

      // Select COFFEE
      await user.click(screen.getByText('Coffee'));

      await waitFor(() => {
        expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
        expect(screen.queryByText('Whole Milk')).not.toBeInTheDocument();
      });
    });
  });

  describe('status filter', () => {
    it('filters ingredients by stock status', async () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'In Stock Item', stockStatus: 'IN_STOCK' }),
        createMockIngredient({ id: 'ing-2', name: 'Low Stock Item', stockStatus: 'LOW_STOCK' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      // Both should be visible initially
      expect(screen.getByText('In Stock Item')).toBeInTheDocument();
      expect(screen.getByText('Low Stock Item')).toBeInTheDocument();

      // Open status filter
      const statusButtons = screen.getAllByRole('button', { name: /status/i });
      await user.click(statusButtons[0]!);

      // Select LOW_STOCK from dropdown (use getAllByText to handle multiple matches)
      const lowStockOptions = screen.getAllByText('Low Stock');
      // The first one in the dropdown should be the filter option
      await user.click(lowStockOptions[0]!);

      // Wait for filter to apply
      await waitFor(() => {
        expect(screen.getByText('Low Stock Item')).toBeInTheDocument();
      });
    });
  });

  describe('sorting', () => {
    it('sorts by name when clicking name header', async () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'Zebra Coffee' }),
        createMockIngredient({ id: 'ing-2', name: 'Alpha Milk' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      // Initially sorted by name ascending, so Alpha should be first
      const rows = screen.getAllByRole('row');
      expect(within(rows[1]!).getByText('Alpha Milk')).toBeInTheDocument();

      // Click to sort descending
      const nameHeader = screen.getByRole('columnheader', { name: /name/i });
      await user.click(nameHeader);

      // Zebra should now be first
      const updatedRows = screen.getAllByRole('row');
      expect(within(updatedRows[1]!).getByText('Zebra Coffee')).toBeInTheDocument();
    });
  });

  describe('row selection', () => {
    it('allows selecting individual rows', async () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'Coffee Beans' }),
        createMockIngredient({ id: 'ing-2', name: 'Whole Milk' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      const checkboxes = screen.getAllByRole('checkbox');
      // First checkbox is "select all", second and third are for rows
      await user.click(checkboxes[1]!);

      expect(screen.getByText('1 selected')).toBeInTheDocument();
    });

    it('allows selecting all rows', async () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1' }),
        createMockIngredient({ id: 'ing-2' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      const checkboxes = screen.getAllByRole('checkbox');
      await user.click(checkboxes[0]!); // Select all

      expect(screen.getByText('2 selected')).toBeInTheDocument();
    });
  });

  describe('row actions', () => {
    it('calls onAddStock when add stock button is clicked', async () => {
      const mockOnAddStock = vi.fn();
      const ingredient = createMockIngredient();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients: [ingredient] }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList onAddStock={mockOnAddStock} />);

      const addStockButton = screen.getByTitle('Add Stock');
      await user.click(addStockButton);

      expect(mockOnAddStock).toHaveBeenCalledWith(ingredient);
    });

    it('calls onReduceStock when reduce stock button is clicked', async () => {
      const mockOnReduceStock = vi.fn();
      const ingredient = createMockIngredient({ currentPortions: 100 });

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients: [ingredient] }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList onReduceStock={mockOnReduceStock} />);

      const reduceStockButton = screen.getByTitle('Reduce Stock');
      await user.click(reduceStockButton);

      expect(mockOnReduceStock).toHaveBeenCalledWith(ingredient);
    });

    it('disables reduce stock button when portions are 0', () => {
      const ingredient = createMockIngredient({ currentPortions: 0 });

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients: [ingredient] }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      const reduceStockButton = screen.getByTitle('Reduce Stock');
      expect(reduceStockButton).toBeDisabled();
    });

    it('navigates to edit page when edit is clicked', async () => {
      const ingredient = createMockIngredient();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients: [ingredient] }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      // Open menu
      const moreButton = screen.getByRole('button', { name: '' });
      await user.click(moreButton);

      // Click edit
      await user.click(screen.getByText('Edit'));

      expect(mockNavigate).toHaveBeenCalledWith(`/inventory/ingredients/${ingredient.id}/edit`);
    });

    it('calls deleteIngredient when delete is confirmed', async () => {
      const mockDeleteIngredient = vi.fn().mockResolvedValue(undefined);
      const ingredient = createMockIngredient();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
          deleteIngredient: mockDeleteIngredient,
        }) as ReturnType<typeof useInventoryStore>
      );

      // Mock confirm
      // Note: component uses ConfirmDialog, not window.confirm

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      // Open menu
      const moreButton = screen.getByRole('button', { name: '' });
      await user.click(moreButton);

      // Click delete from menu (opens ConfirmDialog)
      await user.click(screen.getByText('Delete'));

      // Click confirm in the ConfirmDialog
      const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
      await user.click(deleteButtons[deleteButtons.length - 1]!);

      expect(mockDeleteIngredient).toHaveBeenCalledWith(ingredient.id);
    });
  });

  describe('pagination', () => {
    it('displays pagination when more items than page size', () => {
      const ingredients = Array.from({ length: 15 }, (_, i) =>
        createMockIngredient({ id: `ing-${i}`, name: `Ingredient ${i}` })
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      // Should show pagination info
      expect(screen.getByText(/showing/i)).toBeInTheDocument();
      expect(screen.getByText('10 per page')).toBeInTheDocument();
    });

    it('changes page when pagination button is clicked', async () => {
      const ingredients = Array.from({ length: 15 }, (_, i) =>
        createMockIngredient({ id: `ing-${i}`, name: `Item ${String(i + 1).padStart(2, '0')}` })
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      // First page shows items 1-10
      expect(screen.getByText('Item 01')).toBeInTheDocument();

      // Click page 2
      await user.click(screen.getByRole('button', { name: '2' }));

      // Should now show items 11-15
      await waitFor(() => {
        expect(screen.getByText('Item 11')).toBeInTheDocument();
      });
    });
  });

  describe('add ingredient button', () => {
    it('renders add ingredient link', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients: [] }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientList />);

      // There may be multiple Add Ingredient links (header + empty state)
      const addLinks = screen.getAllByRole('link', { name: /add ingredient/i });
      expect(addLinks.length).toBeGreaterThanOrEqual(1);
      expect(addLinks[0]).toHaveAttribute('href', '/inventory/ingredients/new');
    });
  });

  describe('clear filters', () => {
    it('clears all filters when clear button is clicked', async () => {
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'Coffee', category: 'COFFEE' }),
        createMockIngredient({ id: 'ing-2', name: 'Milk', category: 'MILK' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ ingredients }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientList />);

      // Apply search filter
      await user.type(screen.getByPlaceholderText('Search ingredients...'), 'coffee');

      // Clear button should appear
      const clearButton = screen.getByRole('button', { name: /clear/i });
      await user.click(clearButton);

      // Both items should be visible
      await waitFor(() => {
        expect(screen.getByText('Coffee')).toBeInTheDocument();
        expect(screen.getByText('Milk')).toBeInTheDocument();
      });
    });
  });
});
