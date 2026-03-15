import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BusinessHoursEditor } from './BusinessHoursEditor';
import { useRestaurantStore } from '@/store/restaurantStore';
import toast from 'react-hot-toast';

// Mock dependencies
vi.mock('@/store/restaurantStore');
vi.mock('react-hot-toast');

const mockFetchBusinessHours = vi.fn();
const mockUpdateBusinessHours = vi.fn();

describe('BusinessHoursEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    (useRestaurantStore as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      fetchBusinessHours: mockFetchBusinessHours,
      updateBusinessHours: mockUpdateBusinessHours,
    });

    // Default mock return value
    mockFetchBusinessHours.mockResolvedValue([
      { dayOfWeek: 0, isOpen: false, openTime: '09:00', closeTime: '21:00' },
      { dayOfWeek: 1, isOpen: true, openTime: '09:00', closeTime: '21:00' },
      { dayOfWeek: 2, isOpen: true, openTime: '09:00', closeTime: '21:00' },
      { dayOfWeek: 3, isOpen: true, openTime: '09:00', closeTime: '21:00' },
      { dayOfWeek: 4, isOpen: true, openTime: '09:00', closeTime: '21:00' },
      { dayOfWeek: 5, isOpen: true, openTime: '09:00', closeTime: '21:00' },
      { dayOfWeek: 6, isOpen: true, openTime: '10:00', closeTime: '22:00' },
    ]);
  });

  it('renders loading state initially', () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    mockFetchBusinessHours.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<BusinessHoursEditor restaurantId="test-id" />);

    // Should show loading spinner
    expect(document.querySelector('.animate-spin')).toBeInTheDocument();
  });

  it('renders all seven days after loading', async () => {
    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      expect(screen.getByText('Sunday')).toBeInTheDocument();
      expect(screen.getByText('Monday')).toBeInTheDocument();
      expect(screen.getByText('Tuesday')).toBeInTheDocument();
      expect(screen.getByText('Wednesday')).toBeInTheDocument();
      expect(screen.getByText('Thursday')).toBeInTheDocument();
      expect(screen.getByText('Friday')).toBeInTheDocument();
      expect(screen.getByText('Saturday')).toBeInTheDocument();
    });
  });

  it('shows closed for days that are not open', async () => {
    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      // Sunday is closed in our mock data
      expect(screen.getByText('Closed')).toBeInTheDocument();
    });
  });

  it('toggles day open/closed when clicking switch', async () => {
    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      expect(screen.getByText('Sunday')).toBeInTheDocument();
    });

    // Find all toggle buttons
    const toggleButtons = screen.getAllByRole('switch');
    
    // Sunday should be closed initially (first toggle)
    expect(toggleButtons[0]).toHaveAttribute('aria-checked', 'false');

    // Click to open
    fireEvent.click(toggleButtons[0]!);

    // Should now be checked
    expect(toggleButtons[0]).toHaveAttribute('aria-checked', 'true');
  });

  it('calls updateBusinessHours on save', async () => {
    mockUpdateBusinessHours.mockResolvedValue(undefined);

    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      expect(screen.getByText('Sunday')).toBeInTheDocument();
    });

    // Click save button
    const saveButton = screen.getByRole('button', { name: /save business hours/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mockUpdateBusinessHours).toHaveBeenCalledWith('test-id', expect.any(Array));
    });
  });

  it('shows success toast on successful save', async () => {
    mockUpdateBusinessHours.mockResolvedValue(undefined);

    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      expect(screen.getByText('Sunday')).toBeInTheDocument();
    });

    const saveButton = screen.getByRole('button', { name: /save business hours/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Business hours updated');
    });
  });

  it('shows error toast on failed save', async () => {
    mockUpdateBusinessHours.mockRejectedValue(new Error('Failed'));

    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      expect(screen.getByText('Sunday')).toBeInTheDocument();
    });

    const saveButton = screen.getByRole('button', { name: /save business hours/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to update business hours');
    });
  });

  it('applies preset when clicking Mon-Fri 9-5', async () => {
    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      expect(screen.getByText('Sunday')).toBeInTheDocument();
    });

    const presetButton = screen.getByRole('button', { name: /mon-fri 9-5/i });
    fireEvent.click(presetButton);

    // All toggles should be updated - weekend closed, weekdays open
    const toggleButtons = screen.getAllByRole('switch');
    
    // Sunday (0) should be closed
    expect(toggleButtons[0]).toHaveAttribute('aria-checked', 'false');
    
    // Monday (1) should be open
    expect(toggleButtons[1]).toHaveAttribute('aria-checked', 'true');
    
    // Saturday (6) should be closed
    expect(toggleButtons[6]).toHaveAttribute('aria-checked', 'false');
  });

  it('applies preset when clicking Everyday 9-9', async () => {
    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      expect(screen.getByText('Sunday')).toBeInTheDocument();
    });

    const presetButton = screen.getByRole('button', { name: /everyday 9-9/i });
    fireEvent.click(presetButton);

    // All days should be open
    const toggleButtons = screen.getAllByRole('switch');
    toggleButtons.forEach((toggle) => {
      expect(toggle).toHaveAttribute('aria-checked', 'true');
    });
  });

  it('copies hours to all days when clicking copy to all', async () => {
    render(<BusinessHoursEditor restaurantId="test-id" />);

    await waitFor(() => {
      expect(screen.getByText('Monday')).toBeInTheDocument();
    });

    // Find copy buttons (should be on open days)
    const copyButtons = screen.getAllByRole('button', { name: /copy to all/i });
    
    // Click first copy button
    fireEvent.click(copyButtons[0]!);

    // All days should have same open/closed state as Monday
    const toggleButtons = screen.getAllByRole('switch');
    const mondayState = toggleButtons[1]!.getAttribute('aria-checked');
    
    toggleButtons.forEach((toggle) => {
      expect(toggle).toHaveAttribute('aria-checked', mondayState);
    });
  });

  it('fetches business hours on mount', async () => {
    render(<BusinessHoursEditor restaurantId="test-restaurant-123" />);

    await waitFor(() => {
      expect(mockFetchBusinessHours).toHaveBeenCalledWith('test-restaurant-123');
    });
  });
});
