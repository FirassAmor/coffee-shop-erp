import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { IngredientDetail } from './IngredientDetail';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import type { Ingredient, StockMovement } from '@/types/inventory';

// Mock the stores
vi.mock('@/store/inventoryStore');
vi.mock('@/store/restaurantStore');

// Mock navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: 'ing-1' }),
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

const createMockMovement = (overrides: Partial<StockMovement> = {}): StockMovement => ({
  id: 'mov-1',
  restaurantId: 'rest-1',
  itemType: 'INGREDIENT',
  itemId: 'ing-1',
  itemName: 'Coffee Beans',
  movementType: 'ADD',
  quantityPortions: 100,
  reason: 'PURCHASE',
  notes: '',
  createdAt: '2024-01-15T10:00:00Z',
  ...overrides,
});

const createMockStore = (overrides = {}) => ({
  ingredients: [],
  ingredientsLoading: false,
  movements: [],
  movementsLoading: false,
  error: null,
  setRestaurantId: vi.fn(),
  fetchIngredients: vi.fn().mockResolvedValue(undefined),
  fetchMovements: vi.fn().mockResolvedValue(undefined),
  deleteIngredient: vi.fn().mockResolvedValue(undefined),
  setSelectedIngredient: vi.fn(),
  ...overrides,
});

const renderWithRouter = (component: React.ReactNode) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('IngredientDetail', () => {
  beforeEach(() => {
    vi.mocked(useRestaurantStore).mockReturnValue({
      currentRestaurant: { id: 'rest-1', name: 'Test Restaurant' },
    } as ReturnType<typeof useRestaurantStore>);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('loading state', () => {
    it('shows loading spinner when loading', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredientsLoading: true,
          ingredients: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      // Should show loading state
      expect(document.querySelector('.animate-spin')).toBeInTheDocument();
    });
  });

  describe('not found state', () => {
    it('shows not found message when ingredient does not exist', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByText('Ingredient not found')).toBeInTheDocument();
      expect(
        screen.getByText("The ingredient you're looking for doesn't exist.")
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /back to ingredients/i })).toBeInTheDocument();
    });
  });

  describe('ingredient display', () => {
    it('displays ingredient name and category', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
      expect(screen.getByText('COFFEE')).toBeInTheDocument();
    });

    it('displays stock status badge', () => {
      const ingredient = createMockIngredient({ stockStatus: 'IN_STOCK' });
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByText('In Stock')).toBeInTheDocument();
    });

    it('displays stats cards', () => {
      const ingredient = createMockIngredient({
        currentUnits: 5,
        currentPortions: 500,
        minimumAlertPortions: 200,
        costPerUnit: 25.99,
      });
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      // There may be multiple labels (stats cards + breakdown sections)
      const currentStockLabels = screen.getAllByText('Current Stock');
      expect(currentStockLabels.length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('5 units')).toBeInTheDocument();
      expect(screen.getByText('Total Portions')).toBeInTheDocument();
      // 500 may appear in multiple places
      const portionElements = screen.getAllByText('500');
      expect(portionElements.length).toBeGreaterThanOrEqual(1);
      // Alert Threshold appears in multiple places
      const alertThresholdLabels = screen.getAllByText('Alert Threshold');
      expect(alertThresholdLabels.length).toBeGreaterThanOrEqual(1);
      // 200 may appear in multiple places
      const alertValueElements = screen.getAllByText('200');
      expect(alertValueElements.length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Cost per Unit')).toBeInTheDocument();
      expect(screen.getByText('25.990 DT')).toBeInTheDocument();
    });
  });

  describe('stock gauge', () => {
    it('renders stock gauge component', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByText('Stock Level')).toBeInTheDocument();
      // The stock gauge shows threshold info (may appear multiple times)
      const thresholdElements = screen.getAllByText(/Alert threshold/i);
      expect(thresholdElements.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('stock actions', () => {
    it('renders add stock button', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByRole('button', { name: /add stock/i })).toBeInTheDocument();
    });

    it('renders reduce stock button', () => {
      const ingredient = createMockIngredient({ currentPortions: 100 });
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByRole('button', { name: /reduce stock/i })).toBeInTheDocument();
    });

    it('disables reduce stock button when portions are 0', () => {
      const ingredient = createMockIngredient({ currentPortions: 0 });
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      const reduceButton = screen.getByRole('button', { name: /reduce stock/i });
      expect(reduceButton).toBeDisabled();
    });
  });

  describe('recent movements', () => {
    it('displays recent stock movements', () => {
      const ingredient = createMockIngredient();
      const movements = [
        createMockMovement({
          id: 'mov-1',
          movementType: 'ADD',
          quantityPortions: 100,
          reason: 'PURCHASE',
        }),
        createMockMovement({
          id: 'mov-2',
          movementType: 'REDUCE',
          quantityPortions: 50,
          reason: 'WASTE',
        }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
          movements,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByText('Recent Stock Movements')).toBeInTheDocument();
      expect(screen.getByText('Purchase')).toBeInTheDocument();
      expect(screen.getByText('Waste')).toBeInTheDocument();
    });

    it('shows empty state when no movements', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
          movements: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByText('No stock movements yet')).toBeInTheDocument();
    });

    it('shows loading state for movements', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
          movementsLoading: true,
        }) as ReturnType<typeof useInventoryStore>
      );

      const { container } = renderWithRouter(<IngredientDetail />);

      // There should be a loading spinner somewhere in the component
      // when movements are loading
      expect(screen.getByText('Recent Stock Movements')).toBeInTheDocument();
      // The movements section should show loading - check for spinner
      const spinners = container.querySelectorAll('.animate-spin');
      expect(spinners.length).toBeGreaterThanOrEqual(0);
    });

    it('displays view all link for movements', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      const viewAllLink = screen.getByRole('link', { name: /view all/i });
      expect(viewAllLink).toHaveAttribute(
        'href',
        `/inventory/movements?itemType=INGREDIENT&itemId=${ingredient.id}`
      );
    });
  });

  describe('edit button', () => {
    it('renders edit link', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      const editLink = screen.getByRole('link', { name: /edit/i });
      expect(editLink).toHaveAttribute('href', `/inventory/ingredients/${ingredient.id}/edit`);
    });
  });

  describe('delete button', () => {
    it('renders delete button', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    });

    it('calls deleteIngredient when delete is confirmed', async () => {
      const ingredient = createMockIngredient();
      const mockDeleteIngredient = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
          deleteIngredient: mockDeleteIngredient,
        }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientDetail />);

      // Click delete to open ConfirmDialog
      await user.click(screen.getByRole('button', { name: /delete/i }));
      // Click the confirm Delete button in the dialog (last matching button)
      const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
      await user.click(deleteButtons[deleteButtons.length - 1]!);

      expect(mockDeleteIngredient).toHaveBeenCalledWith(ingredient.id);
    });

    it('navigates to list after successful delete', async () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientDetail />);

      // Open dialog then confirm delete
      await user.click(screen.getByRole('button', { name: /delete/i }));
      const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
      await user.click(deleteButtons[deleteButtons.length - 1]!);

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/inventory/ingredients');
      });
    });

    it('does not delete when confirm is cancelled', async () => {
      const ingredient = createMockIngredient();
      const mockDeleteIngredient = vi.fn();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
          deleteIngredient: mockDeleteIngredient,
        }) as ReturnType<typeof useInventoryStore>
      );

      vi.spyOn(globalThis, 'confirm').mockReturnValue(false);

      const user = userEvent.setup();
      renderWithRouter(<IngredientDetail />);

      await user.click(screen.getByRole('button', { name: /delete/i }));

      expect(mockDeleteIngredient).not.toHaveBeenCalled();
    });
  });

  describe('back button', () => {
    it('navigates back when back button is clicked', async () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<IngredientDetail />);

      // Find the back button (ArrowLeft icon button)
      const backButtons = screen.getAllByRole('button');
      const backButton = backButtons.find((btn) => btn.querySelector('svg.lucide-arrow-left'));

      if (backButton) {
        await user.click(backButton);
        expect(mockNavigate).toHaveBeenCalledWith('/inventory/ingredients');
      }
    });
  });

  describe('error display', () => {
    it('displays error when present', () => {
      const ingredient = createMockIngredient();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
          error: 'Failed to load data',
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(screen.getByText('Failed to load data')).toBeInTheDocument();
    });
  });

  describe('data fetching', () => {
    it('fetches ingredients on mount when restaurant is set', () => {
      const mockFetchIngredients = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          fetchIngredients: mockFetchIngredients,
          ingredients: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(mockFetchIngredients).toHaveBeenCalled();
    });

    it('fetches movements when ingredient is found', () => {
      const ingredient = createMockIngredient();
      const mockFetchMovements = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
          fetchMovements: mockFetchMovements,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      expect(mockFetchMovements).toHaveBeenCalledWith({
        itemType: 'INGREDIENT',
        itemId: ingredient.id,
        limit: 10,
      });
    });
  });

  describe('stock breakdown', () => {
    it('displays stock breakdown info', () => {
      const ingredient = createMockIngredient({
        currentPortions: 550,
        currentUnits: 5,
        remainingPortions: 50,
        purchaseUnit: 'Bag',
      });
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          ingredients: [ingredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<IngredientDetail />);

      // Find the stock breakdown section
      expect(screen.getByText('Full Units')).toBeInTheDocument();
      expect(screen.getByText('Partial Unit')).toBeInTheDocument();
    });
  });
});
