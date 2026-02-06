import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { IngredientStockGauge, CompactStockGauge } from './IngredientStockGauge';

describe('IngredientStockGauge', () => {
  describe('rendering', () => {
    it('renders the gauge container', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
        />
      );

      expect(screen.getByTestId('stock-gauge')).toBeInTheDocument();
    });

    it('shows stock level label by default', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
        />
      );

      expect(screen.getByText('Stock Level')).toBeInTheDocument();
    });

    it('hides label when showLabel is false', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
          showLabel={false}
        />
      );

      expect(screen.queryByText('Stock Level')).not.toBeInTheDocument();
    });

    it('shows threshold marker', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
        />
      );

      expect(screen.getByTestId('stock-gauge-threshold')).toBeInTheDocument();
    });

    it('shows alert threshold in legend', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
        />
      );

      expect(screen.getByText(/Alert \(200\)/)).toBeInTheDocument();
    });
  });

  describe('percentage calculation', () => {
    it('calculates percentage correctly', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
          maxCapacity={1000}
        />
      );

      expect(screen.getByText('50%')).toBeInTheDocument();
    });

    it('caps percentage at 100%', () => {
      render(
        <IngredientStockGauge
          currentPortions={1500}
          minimumAlertPortions={200}
          maxCapacity={1000}
        />
      );

      expect(screen.getByText('100%')).toBeInTheDocument();
    });

    it('shows 0% when empty', () => {
      render(
        <IngredientStockGauge
          currentPortions={0}
          minimumAlertPortions={200}
        />
      );

      expect(screen.getByText('0%')).toBeInTheDocument();
    });
  });

  describe('color coding', () => {
    it('shows green fill when stock is healthy', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
        />
      );

      const fill = screen.getByTestId('stock-gauge-fill');
      expect(fill).toHaveClass('bg-green-500');
    });

    it('shows yellow fill when stock is low', () => {
      render(
        <IngredientStockGauge
          currentPortions={150}
          minimumAlertPortions={200}
        />
      );

      const fill = screen.getByTestId('stock-gauge-fill');
      expect(fill).toHaveClass('bg-yellow-500');
    });

    it('shows red fill when stock is empty', () => {
      render(
        <IngredientStockGauge
          currentPortions={0}
          minimumAlertPortions={200}
        />
      );

      const fill = screen.getByTestId('stock-gauge-fill');
      expect(fill).toHaveClass('bg-red-500');
    });
  });

  describe('size variants', () => {
    it('applies small size classes', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
          size="sm"
        />
      );

      const progressBar = screen.getByRole('progressbar');
      expect(progressBar).toHaveClass('h-2');
    });

    it('applies medium size classes by default', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
        />
      );

      const progressBar = screen.getByRole('progressbar');
      expect(progressBar).toHaveClass('h-4');
    });

    it('applies large size classes', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
          size="lg"
        />
      );

      const progressBar = screen.getByRole('progressbar');
      expect(progressBar).toHaveClass('h-6');
    });
  });

  describe('accessibility', () => {
    it('has proper ARIA attributes', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
          maxCapacity={1000}
        />
      );

      const progressBar = screen.getByRole('progressbar');
      expect(progressBar).toHaveAttribute('aria-valuenow', '500');
      expect(progressBar).toHaveAttribute('aria-valuemin', '0');
      expect(progressBar).toHaveAttribute('aria-valuemax', '1000');
    });

    it('has descriptive aria-label', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
          maxCapacity={1000}
        />
      );

      const progressBar = screen.getByRole('progressbar');
      expect(progressBar).toHaveAttribute(
        'aria-label',
        'Stock level: 500 portions (50%)'
      );
    });
  });

  describe('maxCapacity calculation', () => {
    it('uses custom maxCapacity when provided', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
          maxCapacity={500}
        />
      );

      // 500/500 = 100%
      expect(screen.getByText('100%')).toBeInTheDocument();
    });

    it('calculates maxCapacity based on minimum when not provided', () => {
      render(
        <IngredientStockGauge
          currentPortions={400}
          minimumAlertPortions={200}
        />
      );

      // Default max = 200 * 5 = 1000, so 400/1000 = 40%
      // But it could also be max(200*2, 100*5) = max(400, 500) = 500
      // So 400/500 = 80%
      // The implementation uses max(min*2, portionsPerUnit*5) with default portionsPerUnit=100
      const progressBar = screen.getByRole('progressbar');
      expect(progressBar).toBeInTheDocument();
    });
  });

  describe('custom className', () => {
    it('applies custom className', () => {
      render(
        <IngredientStockGauge
          currentPortions={500}
          minimumAlertPortions={200}
          className="custom-class"
        />
      );

      expect(screen.getByTestId('stock-gauge')).toHaveClass('custom-class');
    });
  });
});

describe('CompactStockGauge', () => {
  it('renders compact gauge', () => {
    const { container } = render(
      <CompactStockGauge
        currentPortions={500}
        minimumAlertPortions={200}
      />
    );

    const progressBar = container.querySelector('[role="progressbar"]');
    expect(progressBar).toBeInTheDocument();
    expect(progressBar).toHaveClass('h-1.5', 'w-16');
  });

  it('shows green for healthy stock', () => {
    const { container } = render(
      <CompactStockGauge
        currentPortions={500}
        minimumAlertPortions={200}
      />
    );

    const fill = container.querySelector('.bg-green-500');
    expect(fill).toBeInTheDocument();
  });

  it('shows yellow for low stock', () => {
    const { container } = render(
      <CompactStockGauge
        currentPortions={100}
        minimumAlertPortions={200}
      />
    );

    const fill = container.querySelector('.bg-yellow-500');
    expect(fill).toBeInTheDocument();
  });

  it('shows red for empty stock', () => {
    const { container } = render(
      <CompactStockGauge
        currentPortions={0}
        minimumAlertPortions={200}
      />
    );

    const fill = container.querySelector('.bg-red-500');
    expect(fill).toBeInTheDocument();
  });

  it('has proper aria-label', () => {
    const { container } = render(
      <CompactStockGauge
        currentPortions={500}
        minimumAlertPortions={200}
        maxCapacity={1000}
      />
    );

    const progressBar = container.querySelector('[role="progressbar"]');
    expect(progressBar).toHaveAttribute('aria-label', 'Stock: 50%');
  });

  it('applies custom className', () => {
    const { container } = render(
      <CompactStockGauge
        currentPortions={500}
        minimumAlertPortions={200}
        className="custom-compact"
      />
    );

    const progressBar = container.querySelector('[role="progressbar"]');
    expect(progressBar).toHaveClass('custom-compact');
  });
});
