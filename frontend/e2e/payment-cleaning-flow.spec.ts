import { test, expect } from '@playwright/test';

/**
 * E2E test for the full payment -> cleaning notification -> mark cleaned flow.
 *
 * Prerequisites (run before this test):
 *   docker compose up -d
 *   docker compose exec backend go run cmd/migrate/main.go up
 *   docker compose exec backend go run cmd/seed/main.go
 *   docker compose exec -T postgres psql -U coffee_admin -d coffee_shop_erp \
 *     < backend/migrations/seed_full_data.sql
 *
 * The seed data creates orders in various statuses including "served"
 * which are eligible for payment processing.
 */

const STAFF_EMAIL = 'staff@coffeeshop.com';
const STAFF_PASSWORD = 'password123';
const LOGIN_URL = '/login';
const ORDERS_URL = '/orders';

test.describe('Payment -> Cleaning -> Available flow', () => {
  test.beforeEach(async ({ page }) => {
    // Log in as staff
    await page.goto(LOGIN_URL);
    await page.getByLabel(/email/i).fill(STAFF_EMAIL);
    await page.getByLabel(/password/i).fill(STAFF_PASSWORD);
    await page.getByRole('button', { name: /sign in|log in/i }).click();

    // Wait for dashboard to load
    await page.waitForURL(/\/(dashboard|orders|tables)/);
  });

  test('full payment lifecycle: order -> payment -> cleaning alert -> table available', async ({ page }) => {
    // Navigate to orders page
    await page.goto(ORDERS_URL);
    await page.waitForSelector('[data-testid="order-list"], table, .order-card', {
      timeout: 10000,
    });

    // Find an order with SERVED status and click it
    const servedOrder = page.locator('text=SERVED').first();
    const orderExists = await servedOrder.isVisible().catch(() => false);

    if (!orderExists) {
      test.skip(true, 'No served orders in seed data to test with');
      return;
    }

    // Click the served order to open the detail modal
    await servedOrder.click();

    // Verify the order detail modal is open
    await expect(page.getByText('Order #')).toBeVisible({ timeout: 5000 });

    // Look for the "Process Payment" button (only visible for READY/SERVED orders)
    const paymentButton = page.getByRole('button', { name: /process payment/i });
    await expect(paymentButton).toBeVisible({ timeout: 5000 });

    // Click "Process Payment" to open the payment modal
    await paymentButton.click();

    // Verify the payment modal opened
    await expect(page.getByText('Payment Method')).toBeVisible({ timeout: 3000 });
    await expect(page.getByText('Cash')).toBeVisible();
    await expect(page.getByText('Card')).toBeVisible();
    await expect(page.getByText('Mobile')).toBeVisible();

    // Verify the amount input has a default value
    const amountInput = page.getByLabel(/amount/i);
    await expect(amountInput).toBeVisible();
    const amountValue = await amountInput.inputValue();
    expect(parseFloat(amountValue)).toBeGreaterThan(0);

    // Select card as payment method
    await page.getByText('Card').click();

    // Confirm payment
    await page.getByRole('button', { name: /confirm payment/i }).click();

    // Wait for success toast
    await expect(page.getByText(/payment processed/i)).toBeVisible({ timeout: 10000 });

    // The order should now show as COMPLETED
    // Wait for the modal to close or status to update
    await page.waitForTimeout(2000);

    // Check that the cleaning alert appears within the polling interval (10s)
    // The CleaningRequestAlert should show "Tables to Clean"
    const cleaningAlert = page.getByText(/tables to clean/i);
    await expect(cleaningAlert).toBeVisible({ timeout: 15000 });

    // Find the "Mark as clean" button in the cleaning alert
    const markCleanButton = page.getByTitle(/mark as clean/i).first();
    await expect(markCleanButton).toBeVisible({ timeout: 5000 });

    // Click to mark the table as cleaned
    await markCleanButton.click();

    // Verify the success toast for cleaning
    await expect(page.getByText(/table marked as clean/i)).toBeVisible({ timeout: 5000 });

    // The cleaning alert for this table should disappear
    // (it may take a moment for the polling to update)
    await page.waitForTimeout(2000);
  });

  test('payment modal closes on cancel', async ({ page }) => {
    await page.goto(ORDERS_URL);
    await page.waitForSelector('[data-testid="order-list"], table, .order-card', {
      timeout: 10000,
    });

    const servedOrder = page.locator('text=SERVED').first();
    const orderExists = await servedOrder.isVisible().catch(() => false);

    if (!orderExists) {
      test.skip(true, 'No served orders in seed data to test with');
      return;
    }

    await servedOrder.click();
    await expect(page.getByText('Order #')).toBeVisible({ timeout: 5000 });

    const paymentButton = page.getByRole('button', { name: /process payment/i });
    await expect(paymentButton).toBeVisible({ timeout: 5000 });
    await paymentButton.click();

    // Verify modal opened
    await expect(page.getByText('Payment Method')).toBeVisible({ timeout: 3000 });

    // Click cancel
    await page.getByRole('button', { name: /^cancel$/i }).click();

    // Modal should close -- payment method text should disappear
    await expect(page.getByText('Payment Method')).not.toBeVisible({ timeout: 3000 });
  });

  test('cannot process payment on non-served order', async ({ page }) => {
    await page.goto(ORDERS_URL);
    await page.waitForSelector('[data-testid="order-list"], table, .order-card', {
      timeout: 10000,
    });

    // Find a PENDING or PREPARING order
    const pendingOrder = page.locator('text=PENDING').first();
    const orderExists = await pendingOrder.isVisible().catch(() => false);

    if (!orderExists) {
      test.skip(true, 'No pending orders in seed data to test with');
      return;
    }

    await pendingOrder.click();
    await expect(page.getByText('Order #')).toBeVisible({ timeout: 5000 });

    // The "Process Payment" button should NOT be visible
    const paymentButton = page.getByRole('button', { name: /process payment/i });
    await expect(paymentButton).not.toBeVisible({ timeout: 2000 });
  });
});
