import { expect, test } from '@playwright/test';

test.use({
  video: 'on',
  viewport: { width: 1366, height: 768 },
});

test('marketing demo flow', async ({ page }) => {
  test.setTimeout(120000);

  await page.goto('/login');

  await page.getByLabel('Email').fill('owner@coffeeshop.com');
  await page.getByPlaceholder('Enter your password').fill('password123');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/dashboard/);
  await page.waitForTimeout(3000);

  const selectRestaurant = page.getByRole('button', { name: /Select Restaurant|Downtown Coffee House/i }).first();
  if (await selectRestaurant.isVisible()) {
    await selectRestaurant.click();
    const downtownOption = page.getByRole('button', { name: /Downtown Coffee House/i }).first();
    if (await downtownOption.isVisible()) {
      await downtownOption.click();
      await page.waitForTimeout(2000);
    }
  }

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.waitForTimeout(6000);

  await page.getByRole('link', { name: 'Menu' }).click();
  await expect(page).toHaveURL(/\/menu/);
  await page.waitForTimeout(6000);

  await page.getByRole('link', { name: 'Tables' }).click();
  await expect(page).toHaveURL(/\/tables/);
  await page.waitForTimeout(6000);

  await page.getByRole('link', { name: 'Orders' }).click();
  await expect(page).toHaveURL(/\/orders/);
  await page.waitForTimeout(6000);

  await page.waitForTimeout(3000);

  await page.getByRole('link', { name: 'Kitchen' }).click();
  await expect(page).toHaveURL(/\/kitchen/);
  await page.waitForTimeout(6000);

  await page.getByRole('link', { name: 'Inventory' }).click();
  await expect(page).toHaveURL(/\/inventory/);
  await page.waitForTimeout(6000);

  await page.getByRole('link', { name: 'Claims' }).click();
  await expect(page).toHaveURL(/\/claims/);
  await page.waitForTimeout(6000);

  await page.getByRole('button', { name: 'Logout' }).click();
  await page.waitForTimeout(2000);
});
