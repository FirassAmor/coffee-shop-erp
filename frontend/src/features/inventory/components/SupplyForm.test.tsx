import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { SupplyForm } from './SupplyForm';
import { useInventoryStore } from '@/store/inventoryStore';
import type { Supply } from '@/types/inventory';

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
const createMockSupply = (overrides: Partial<Supply> = {}): Supply => ({
  id: 'sup-1',
  restaurantId: 'rest-1',
  name: '12oz Paper Cups',
  category: 'CUPS',
  unit: 'Box',
  itemsPerUnit: 50,
  currentBoxes: 10,
  minimumAlertBoxes: 5,
  costPerUnit: 15.99,
  stockStatus: 'IN_STOCK',
  isActive: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const createMockStore = (overrides = {}) => ({
  createSupply: vi.fn().mockResolvedValue(undefined),
  updateSupply: vi.fn().mockResolvedValue(undefined),
  error: null,
  clearError: vi.fn(),
  ...overrides,
});

const renderWithRouter = (component: React.ReactNode) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('SupplyForm', () => {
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

      renderWithRouter(<SupplyForm mode="create" />);

      expect(screen.getByText('Add Supply')).toBeInTheDocument();
      expect(screen.getByLabelText(/supply name/i)).toHaveValue('');
      expect(screen.getByRole('button', { name: /create supply/i })).toBeInTheDocument();
    });

    it('shows all form fields', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      expect(screen.getByLabelText(/supply name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/category/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/unit type/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/items per unit/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/initial stock/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/minimum alert threshold/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/cost per/i)).toBeInTheDocument();
    });

    it('shows save and add another button in create mode', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      expect(screen.getByRole('button', { name: /save & add another/i })).toBeInTheDocument();
    });
  });

  describe('edit mode', () => {
    it('renders edit form with supply data', () => {
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="edit" supply={supply} />);

      expect(screen.getByText('Edit Supply')).toBeInTheDocument();
      expect(screen.getByLabelText(/supply name/i)).toHaveValue('12oz Paper Cups');
      expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
    });

    it('does not show initial stock field in edit mode', () => {
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="edit" supply={supply} />);

      expect(screen.queryByLabelText(/initial stock/i)).not.toBeInTheDocument();
    });

    it('does not show save and add another button in edit mode', () => {
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="edit" supply={supply} />);

      expect(screen.queryByRole('button', { name: /save & add another/i })).not.toBeInTheDocument();
    });
  });

  describe('form validation', () => {
    it('shows error when name is empty', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      // Select category to satisfy other requirements
      const categorySelect = screen.getByLabelText(/category/i);
      await user.selectOptions(categorySelect, 'CUPS');

      // Submit without name
      const submitButton = screen.getByRole('button', { name: /create supply/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });
    });

    it('shows error when category is not selected', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      // Fill name but not category
      const nameInput = screen.getByLabelText(/supply name/i);
      await user.type(nameInput, 'Test Supply');

      // Submit
      const submitButton = screen.getByRole('button', { name: /create supply/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/category is required/i)).toBeInTheDocument();
      });
    });

    it('clears field error when user types', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      // Submit to trigger error
      const submitButton = screen.getByRole('button', { name: /create supply/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });

      // Type in name field
      const nameInput = screen.getByLabelText(/supply name/i);
      await user.type(nameInput, 'T');

      await waitFor(() => {
        expect(screen.queryByText(/name is required/i)).not.toBeInTheDocument();
      });
    });
  });

  describe('form submission', () => {
    it('calls createSupply with form data', async () => {
      const user = userEvent.setup();
      const mockCreateSupply = vi.fn().mockResolvedValue(undefined);

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ createSupply: mockCreateSupply }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      // Fill form
      await user.type(screen.getByLabelText(/supply name/i), 'New Supply');
      await user.selectOptions(screen.getByLabelText(/category/i), 'CUPS');
      await user.clear(screen.getByLabelText(/items per unit/i));
      await user.type(screen.getByLabelText(/items per unit/i), '50');
      await user.clear(screen.getByLabelText(/initial stock/i));
      await user.type(screen.getByLabelText(/initial stock/i), '10');
      await user.clear(screen.getByLabelText(/minimum alert threshold/i));
      await user.type(screen.getByLabelText(/minimum alert threshold/i), '5');

      // Submit
      await user.click(screen.getByRole('button', { name: /create supply/i }));

      await waitFor(() => {
        expect(mockCreateSupply).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'New Supply',
            category: 'CUPS',
            itemsPerUnit: 50,
            currentBoxes: 10,
            minimumAlertBoxes: 5,
          })
        );
      });
    });

    it('calls updateSupply with form data in edit mode', async () => {
      const user = userEvent.setup();
      const mockUpdateSupply = vi.fn().mockResolvedValue(undefined);
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ updateSupply: mockUpdateSupply }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="edit" supply={supply} />);

      // Update name
      const nameInput = screen.getByLabelText(/supply name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Updated Supply');

      // Submit
      await user.click(screen.getByRole('button', { name: /save changes/i }));

      await waitFor(() => {
        expect(mockUpdateSupply).toHaveBeenCalledWith(
          'sup-1',
          expect.objectContaining({
            name: 'Updated Supply',
          })
        );
      });
    });

    it('navigates to supplies list after successful create', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      // Fill minimum required fields
      await user.type(screen.getByLabelText(/supply name/i), 'New Supply');
      await user.selectOptions(screen.getByLabelText(/category/i), 'CUPS');

      // Submit
      await user.click(screen.getByRole('button', { name: /create supply/i }));

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/inventory/supplies');
      });
    });

    it('navigates to supply detail after successful edit', async () => {
      const user = userEvent.setup();
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="edit" supply={supply} />);

      // Submit
      await user.click(screen.getByRole('button', { name: /save changes/i }));

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/inventory/supplies/sup-1');
      });
    });

    it('shows loading state during submission', async () => {
      const user = userEvent.setup();
      const mockCreateSupply = vi
        .fn()
        .mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ createSupply: mockCreateSupply }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      // Fill form
      await user.type(screen.getByLabelText(/supply name/i), 'New Supply');
      await user.selectOptions(screen.getByLabelText(/category/i), 'CUPS');

      // Submit
      await user.click(screen.getByRole('button', { name: /create supply/i }));

      expect(screen.getByText(/saving/i)).toBeInTheDocument();
    });
  });

  describe('save and add another', () => {
    it('calls createSupply when save and add another clicked', async () => {
      const user = userEvent.setup();
      const mockCreateSupply = vi.fn().mockResolvedValue(undefined);

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ createSupply: mockCreateSupply }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      // Fill form
      await user.type(screen.getByLabelText(/supply name/i), 'First Supply');
      await user.selectOptions(screen.getByLabelText(/category/i), 'CUPS');

      // Click save and add another
      await user.click(screen.getByRole('button', { name: /save & add another/i }));

      await waitFor(() => {
        expect(mockCreateSupply).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'First Supply',
            category: 'CUPS',
          })
        );
      });
    });
  });

  describe('error handling', () => {
    it('displays store error', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ error: 'Failed to save supply' }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      expect(screen.getByText('Failed to save supply')).toBeInTheDocument();
    });

    it('clears error on mount', () => {
      const mockClearError = vi.fn();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ clearError: mockClearError }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      expect(mockClearError).toHaveBeenCalled();
    });
  });

  describe('navigation', () => {
    it('navigates back when cancel clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      await user.click(screen.getByRole('button', { name: /cancel/i }));

      expect(mockNavigate).toHaveBeenCalledWith(-1);
    });

    it('navigates back when back arrow clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      const backButton = document.querySelector('button svg')?.closest('button');
      if (backButton) {
        await user.click(backButton);
        expect(mockNavigate).toHaveBeenCalledWith(-1);
      }
    });
  });

  describe('category options', () => {
    it('displays all category options', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      const categorySelect = screen.getByLabelText(/category/i);

      expect(categorySelect).toContainHTML('Cups');
      expect(categorySelect).toContainHTML('Lids');
      expect(categorySelect).toContainHTML('Napkins');
      expect(categorySelect).toContainHTML('Straws');
      expect(categorySelect).toContainHTML('Bags');
      expect(categorySelect).toContainHTML('Utensils');
      expect(categorySelect).toContainHTML('Cleaning');
      expect(categorySelect).toContainHTML('Other');
    });

    it('shows category description when selected', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      await user.selectOptions(screen.getByLabelText(/category/i), 'CUPS');

      expect(screen.getByText(/disposable cups and containers/i)).toBeInTheDocument();
    });
  });

  describe('unit options', () => {
    it('displays all unit options', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore() as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyForm mode="create" />);

      const unitSelect = screen.getByLabelText(/unit type/i);

      expect(unitSelect).toContainHTML('Box');
      expect(unitSelect).toContainHTML('Roll');
      expect(unitSelect).toContainHTML('Case');
      expect(unitSelect).toContainHTML('Pack');
      expect(unitSelect).toContainHTML('Bag');
      expect(unitSelect).toContainHTML('Bundle');
    });
  });
});
