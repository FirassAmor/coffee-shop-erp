import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StockStatusBadge } from './StockStatusBadge';

describe('StockStatusBadge', () => {
  describe('status display', () => {
    it('renders IN_STOCK status with correct label and styling', () => {
      const { container } = render(<StockStatusBadge status="IN_STOCK" />);

      expect(screen.getByText('In Stock')).toBeInTheDocument();
      const badge = container.querySelector('span');
      expect(badge).toHaveClass('bg-green-50');
      expect(badge).toHaveClass('text-green-700');
      expect(badge).toHaveClass('border-green-200');
    });

    it('renders LOW_STOCK status with correct label and styling', () => {
      const { container } = render(<StockStatusBadge status="LOW_STOCK" />);

      expect(screen.getByText('Low Stock')).toBeInTheDocument();
      const badge = container.querySelector('span');
      expect(badge).toHaveClass('bg-yellow-50');
      expect(badge).toHaveClass('text-yellow-700');
      expect(badge).toHaveClass('border-yellow-200');
    });

    it('renders OUT_OF_STOCK status with correct label and styling', () => {
      const { container } = render(<StockStatusBadge status="OUT_OF_STOCK" />);

      expect(screen.getByText('Out of Stock')).toBeInTheDocument();
      const badge = container.querySelector('span');
      expect(badge).toHaveClass('bg-red-50');
      expect(badge).toHaveClass('text-red-700');
      expect(badge).toHaveClass('border-red-200');
    });
  });

  describe('size variations', () => {
    it('renders small size correctly', () => {
      const { container } = render(
        <StockStatusBadge status="IN_STOCK" size="sm" />
      );

      const badge = container.querySelector('span');
      expect(badge).toHaveClass('px-2');
      expect(badge).toHaveClass('py-0.5');
      expect(badge).toHaveClass('text-xs');
    });

    it('renders medium size correctly (default)', () => {
      const { container } = render(<StockStatusBadge status="IN_STOCK" />);

      const badge = container.querySelector('span');
      expect(badge).toHaveClass('px-2.5');
      expect(badge).toHaveClass('py-1');
    });

    it('renders large size correctly', () => {
      const { container } = render(
        <StockStatusBadge status="IN_STOCK" size="lg" />
      );

      const badge = container.querySelector('span');
      expect(badge).toHaveClass('px-3');
      expect(badge).toHaveClass('py-1.5');
      expect(badge).toHaveClass('text-sm');
    });
  });

  describe('icon display', () => {
    it('shows icon by default', () => {
      const { container } = render(<StockStatusBadge status="IN_STOCK" />);

      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
    });

    it('hides icon when showIcon is false', () => {
      const { container } = render(
        <StockStatusBadge status="IN_STOCK" showIcon={false} />
      );

      const svg = container.querySelector('svg');
      expect(svg).not.toBeInTheDocument();
    });

    it('shows correct icon for each status', () => {
      const { container: inStockContainer } = render(
        <StockStatusBadge status="IN_STOCK" />
      );
      expect(inStockContainer.querySelector('svg')).toBeInTheDocument();

      const { container: lowStockContainer } = render(
        <StockStatusBadge status="LOW_STOCK" />
      );
      expect(lowStockContainer.querySelector('svg')).toBeInTheDocument();

      const { container: outOfStockContainer } = render(
        <StockStatusBadge status="OUT_OF_STOCK" />
      );
      expect(outOfStockContainer.querySelector('svg')).toBeInTheDocument();
    });
  });

  describe('accessibility', () => {
    it('renders as a span element', () => {
      const { container } = render(<StockStatusBadge status="IN_STOCK" />);

      const span = container.querySelector('span');
      expect(span).toBeInTheDocument();
    });

    it('has visible text content', () => {
      render(<StockStatusBadge status="LOW_STOCK" />);

      expect(screen.getByText('Low Stock')).toBeVisible();
    });
  });
});
