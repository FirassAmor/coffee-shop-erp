import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DashboardSkeleton } from './DashboardSkeleton';

describe('DashboardSkeleton', () => {
  it('renders skeleton container', () => {
    render(<DashboardSkeleton />);

    expect(screen.getByTestId('dashboard-skeleton')).toBeInTheDocument();
  });

  it('renders all major skeleton sections', () => {
    const { container } = render(<DashboardSkeleton />);

    // Check for animated skeleton elements
    const skeletonElements = container.querySelectorAll('.animate-pulse');
    expect(skeletonElements.length).toBeGreaterThan(20);
  });

  it('renders 4 stat card skeletons', () => {
    const { container } = render(<DashboardSkeleton />);

    // Find grid sections - first grid is stats (lg:grid-cols-4)
    const grids = container.querySelectorAll('.lg\\:grid-cols-4');
    expect(grids.length).toBeGreaterThanOrEqual(1);
  });

  it('renders alert section skeletons', () => {
    const { container } = render(<DashboardSkeleton />);

    // Find lg:grid-cols-2 for alerts section
    const alertGrid = container.querySelector('.lg\\:grid-cols-2');
    expect(alertGrid).toBeInTheDocument();
  });

  it('renders movement skeletons', () => {
    const { container } = render(<DashboardSkeleton />);

    // Find rounded-lg borders (movement items)
    const roundedItems = container.querySelectorAll('.border-gray-100');
    expect(roundedItems.length).toBeGreaterThanOrEqual(5);
  });

  it('has proper spacing', () => {
    const { container } = render(<DashboardSkeleton />);

    const mainContainer = container.querySelector('.space-y-6');
    expect(mainContainer).toBeInTheDocument();
  });

  it('applies animation classes to skeleton elements', () => {
    const { container } = render(<DashboardSkeleton />);

    const animatedElements = container.querySelectorAll('.animate-pulse');
    animatedElements.forEach((el) => {
      expect(el).toHaveClass('bg-gray-200');
    });
  });
});
