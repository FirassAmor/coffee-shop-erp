import { devices, expect, test, type Locator, type Page } from '@playwright/test';

const BASE_URL = 'http://localhost:3003';
const PAUSE_SHORT = 1000;
const PAUSE_MEDIUM = 2500;

test.use({
  video: 'on',
  viewport: { width: 1600, height: 900 },
  locale: 'fr-FR',
});

interface IngredientSpec {
  name: string;
  category: 'COFFEE' | 'MILK' | 'SYRUP' | 'PASTRY' | 'PRODUCE' | 'CONDIMENT' | 'OTHER';
  purchaseUnit: 'Bag' | 'Liter' | 'Bottle' | 'Box' | 'Kilogram' | 'Piece' | 'Case' | 'Gallon';
  portionsPerUnit: string;
  currentPortions: string;
  minimumAlertPortions: string;
  costPerUnit: string;
}

interface MenuItemSpec {
  name: string;
  description: string;
  price: string;
  prepTime: string;
  calories: string;
}

// Maps raw category / unit values to French label patterns shown by the custom Select dropdown.
const CATEGORY_LABEL: Record<string, RegExp> = {
  COFFEE: /^caf/i,
  MILK: /^lait/i,
  SYRUP: /^sirop/i,
  PASTRY: /^p.tisserie/i,
  PRODUCE: /^produits frais/i,
  CONDIMENT: /^condiment/i,
  OTHER: /^autre/i,
};

const UNIT_LABEL: Record<string, RegExp> = {
  Bag: /^sac/i,
  Bottle: /^bouteille/i,
  Box: /^bo.te/i,
  Gallon: /^gallon/i,
  Kilogram: /^kilogramme/i,
  Liter: /^litre/i,
  Case: /^caisse/i,
  Piece: /^pi.ce/i,
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function pause(page: Page, ms = PAUSE_MEDIUM) {
  await page.waitForTimeout(ms);
}

/**
 * Interact with the custom Select component (button trigger + portaled ul[role="listbox"]).
 * The native <select> inside is sr-only/aria-hidden and has no id — must click the UI.
 */
async function selectCustomDropdown(page: Page, triggerId: string, optionPattern: RegExp) {
  await page.locator(`button#${triggerId}`).click();
  const listbox = page.locator('ul[role="listbox"]').first();
  await listbox.waitFor({ state: 'visible', timeout: 10000 });
  await listbox.locator('button').filter({ hasText: optionPattern }).first().click();
  // Wait for dropdown to close
  await listbox.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => undefined);
}

async function slowType(locator: Locator, value: string) {
  await locator.waitFor({ state: 'visible', timeout: 15000 });
  await locator.click({ force: true });
  await locator.fill('');
  await locator.pressSequentially(value, { delay: 45 });
}

async function fastType(locator: Locator, value: string) {
  await locator.waitFor({ state: 'visible', timeout: 15000 });
  await locator.click({ force: true });
  await locator.fill(value);
}

async function typeBySpeed(locator: Locator, value: string, slow: boolean) {
  if (slow) {
    await slowType(locator, value);
    return;
  }
  await fastType(locator, value);
}

async function loginAsOwner(page: Page) {
  await page.goto(`${BASE_URL}/login`);
  await expect(page).toHaveURL(/\/login/, { timeout: 15000 });

  const emailInput = page.locator('form input[type="email"]').first();
  const passwordInput = page
    .locator('form input[type="password"], form input[name="password"]')
    .first();
  const submitBtn = page.locator('form button[type="submit"]').first();

  await slowType(emailInput, 'owner@coffeeshop.com');
  await slowType(passwordInput, 'password123');
  await submitBtn.click();

  const isLoggedIn = (): boolean => {
    const pathname = new URL(page.url()).pathname;
    return /\/(dashboard|menu|orders|tables|inventory|kitchen)/.test(pathname);
  };

  // If first attempt fails, retry once with faster fill + Enter submit.
  if (!isLoggedIn()) {
    const stillOnLogin = new URL(page.url()).pathname.includes('/login');
    if (stillOnLogin) {
      await fastType(emailInput, 'owner@coffeeshop.com');
      await fastType(passwordInput, 'password123');
      await passwordInput.press('Enter');
    }
  }

  await expect
    .poll(
      async () => {
        const pathname = new URL(page.url()).pathname;
        if (/\/(dashboard|menu|orders|tables|inventory|kitchen)/.test(pathname)) {
          return 'ok';
        }
        if (pathname.includes('/login')) {
          const alert = page.locator('[role="alert"]').first();
          if (await alert.isVisible().catch(() => false)) {
            return `login-error: ${(await alert.innerText()).trim()}`;
          }
        }
        return `waiting:${pathname}`;
      },
      { timeout: 30000 }
    )
    .toBe('ok');
}

async function selectRestaurantIfNeeded(page: Page, preferredName: RegExp) {
  // Desktop top-bar selector button in DashboardLayout.
  const topBarSelector = page
    .locator('div.sticky.top-0 button')
    .filter({ hasText: /select restaurant|s.lectionner|maison du caf/i })
    .first();

  // If selector is not visible (e.g., mobile), skip without blocking.
  if (!(await topBarSelector.isVisible().catch(() => false))) {
    return;
  }

  // Already on preferred restaurant.
  const triggerText = (await topBarSelector.innerText().catch(() => '')).toLowerCase();
  if (preferredName.test(triggerText)) {
    return;
  }

  await topBarSelector.click();
  await pause(page, PAUSE_SHORT);

  const dropdown = page
    .locator('div.absolute.top-full')
    .filter({
      hasText: /select restaurant|s.lectionner un restaurant/i,
    })
    .first();
  await dropdown.waitFor({ state: 'visible', timeout: 10000 });

  const preferredOption = dropdown.locator('button').filter({ hasText: preferredName }).first();
  if (await preferredOption.isVisible().catch(() => false)) {
    await preferredOption.click();
    await pause(page, PAUSE_MEDIUM);
  } else {
    // Fallback: pick first visible option in dropdown.
    const firstOption = dropdown.locator('button').first();
    await firstOption.waitFor({ state: 'visible', timeout: 5000 });
    await firstOption.click();
    await pause(page, PAUSE_MEDIUM);
  }

  // Confirm selector text changed away from generic "select restaurant" state.
  await expect(topBarSelector).not.toHaveText(/select restaurant|s.lectionner un restaurant/i, {
    timeout: 15000,
  });
}

async function createIngredient(page: Page, ingredient: IngredientSpec, useSlowTyping = true) {
  await page.goto(`${BASE_URL}/inventory/ingredients/new`);
  await expect(page).toHaveURL(/\/inventory\/ingredients\/new/);

  await typeBySpeed(page.locator('input#name').first(), ingredient.name, useSlowTyping);

  // Category: custom Select — click trigger button, pick from listbox portal
  await selectCustomDropdown(
    page,
    'category',
    CATEGORY_LABEL[ingredient.category] ?? new RegExp(ingredient.category, 'i')
  );

  // Purchase Unit: custom Select
  await selectCustomDropdown(
    page,
    'purchaseUnit',
    UNIT_LABEL[ingredient.purchaseUnit] ?? new RegExp(ingredient.purchaseUnit, 'i')
  );

  await typeBySpeed(
    page.locator('input#portionsPerUnit').first(),
    ingredient.portionsPerUnit,
    useSlowTyping
  );
  await typeBySpeed(
    page.locator('input#currentPortions').first(),
    ingredient.currentPortions,
    useSlowTyping
  );
  await typeBySpeed(
    page.locator('input#minimumAlertPortions').first(),
    ingredient.minimumAlertPortions,
    useSlowTyping
  );
  await typeBySpeed(
    page.locator('input#costPerUnit').first(),
    ingredient.costPerUnit,
    useSlowTyping
  );

  await page
    .getByRole('button', { name: /cr.er l.ingr.dient|create ingredient/i })
    .first()
    .click();

  await expect(page).toHaveURL(/\/inventory\/ingredients/, { timeout: 20000 });
}

async function getIngredientCurrentPortions(page: Page, ingredientName: string): Promise<number> {
  await page.goto(`${BASE_URL}/inventory/ingredients`);
  await expect(page).toHaveURL(/\/inventory\/ingredients/);
  await pause(page, PAUSE_SHORT);

  // Use the search box to filter to just this ingredient
  const searchInput = page
    .locator('input[placeholder*="Rechercher"], input[placeholder*="Search"]')
    .first();
  if (await searchInput.isVisible().catch(() => false)) {
    await searchInput.click();
    await searchInput.fill(ingredientName.slice(0, 20)); // partial search to avoid special-char issues
    await pause(page, PAUSE_SHORT);
  }

  const row = page
    .locator('tr')
    .filter({ hasText: new RegExp(escapeRegExp(ingredientName), 'i') })
    .first();
  await row.waitFor({ state: 'visible', timeout: 30000 });

  // Column layout (IngredientList component): 0=checkbox, 1=name, 2=category, 3=units, 4=currentPortions
  const portionsCellText = await row.locator('td').nth(4).innerText();
  const match = portionsCellText.match(/\d+/);
  if (!match) {
    throw new Error(
      `Unable to parse current portions for ${ingredientName} (cell: "${portionsCellText}")`
    );
  }

  return Number.parseInt(match[0], 10);
}

async function createMenuCategory(
  page: Page,
  categoryName: string,
  description?: string,
  useSlowTyping = true
) {
  await page.goto(`${BASE_URL}/menu`);
  await expect(page).toHaveURL(/\/menu/);

  const addCategoryBtn = page
    .getByRole('button', { name: /ajouter une cat.gorie|add category/i })
    .first();
  await addCategoryBtn.click();

  const categoryModal = page
    .locator('.fixed.inset-0.z-50')
    .filter({ has: page.getByRole('heading', { name: /ajouter une cat.gorie|add category/i }) })
    .first();

  await typeBySpeed(categoryModal.locator('input#name').first(), categoryName, useSlowTyping);
  const descInput = categoryModal.locator('textarea#description').first();
  if (await descInput.isVisible().catch(() => false)) {
    await typeBySpeed(
      descInput,
      description ?? 'Sélection maison, préparée avec soin',
      useSlowTyping
    );
  }

  await categoryModal.locator('form button[type="submit"]').click();
  await expect(
    page.getByRole('button', { name: new RegExp(escapeRegExp(categoryName), 'i') }).first()
  ).toBeVisible({ timeout: 15000 });
}

async function createMenuItemWithRecipe(
  page: Page,
  categoryName: string,
  item: MenuItemSpec,
  recipe: { ingredientName: string; portionsRequired: string }[],
  useSlowTyping = true
) {
  await page.goto(`${BASE_URL}/menu`);
  await expect(page).toHaveURL(/\/menu/);

  await page
    .getByRole('button', { name: /ajouter un article|add item/i })
    .first()
    .click();

  const itemModal = page
    .locator('.fixed.inset-0.z-50')
    .filter({ has: page.getByRole('heading', { name: /ajouter un article|add item/i }) })
    .first();

  await typeBySpeed(itemModal.locator('input#name').first(), item.name, useSlowTyping);

  // categoryId uses the custom Select component (button trigger + portaled listbox)
  await itemModal.locator('button#categoryId').click();
  const categoryListbox = page.locator('ul[role="listbox"]').first();
  await categoryListbox.waitFor({ state: 'visible', timeout: 10000 });
  await categoryListbox
    .locator('button')
    .filter({ hasText: new RegExp(escapeRegExp(categoryName), 'i') })
    .first()
    .click();
  await categoryListbox.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => undefined);

  await typeBySpeed(itemModal.locator('input#price').first(), item.price, useSlowTyping);

  const description = itemModal.locator('textarea#description').first();
  if (await description.isVisible().catch(() => false)) {
    await typeBySpeed(description, item.description, useSlowTyping);
  }

  const prepTime = itemModal.locator('input#prepTime').first();
  if (await prepTime.isVisible().catch(() => false)) {
    await typeBySpeed(prepTime, item.prepTime, useSlowTyping);
  }

  const calories = itemModal.locator('input#calories').first();
  if (await calories.isVisible().catch(() => false)) {
    await typeBySpeed(calories, item.calories, useSlowTyping);
  }

  for (const row of recipe) {
    await itemModal.getByRole('button', { name: /ajouter.*ingr.dient|add ingredient/i }).click();
    // The ingredient selector modal is a fixed overlay with role="dialog" or similar.
    // Use a more flexible locator: look for the highest z-index modal (portaled element).
    const selectorModal = page.locator('[role="dialog"], [role="menu"], .fixed.inset-0').last();
    await selectorModal
      .locator('button')
      .filter({ hasText: new RegExp(escapeRegExp(row.ingredientName), 'i') })
      .first()
      .click();

    const recipeRow = itemModal
      .locator('div')
      .filter({ hasText: new RegExp(escapeRegExp(row.ingredientName), 'i') })
      .first();
    await typeBySpeed(
      recipeRow.locator('input[type="number"]').first(),
      row.portionsRequired,
      useSlowTyping
    );
  }

  await itemModal.locator('form button[type="submit"]').click();
  await expect(page.getByText(new RegExp(escapeRegExp(item.name), 'i')).first()).toBeVisible({
    timeout: 20000,
  });
}

async function getCustomerOrderUrlFromFirstTable(page: Page): Promise<string> {
  await page.goto(`${BASE_URL}/tables`);
  await expect(page).toHaveURL(/\/tables/);

  // Wait for tables to load
  await pause(page, PAUSE_MEDIUM);

  // Click first real table card in the grid (TableCard buttons contain "seats").
  const firstTableCard = page
    .locator('button[type="button"]')
    .filter({ hasText: /seats/i })
    .first();

  if (!(await firstTableCard.isVisible().catch(() => false))) {
    throw new Error('No table card found. Tables may not have been created.');
  }

  await firstTableCard.click();
  await pause(page, PAUSE_SHORT);

  // Wait for details modal, then open QR management page where URL is displayed reliably.
  const tableModal = page.locator('[role="dialog"], .fixed.inset-0').last();
  await tableModal.waitFor({ state: 'visible', timeout: 10000 });

  const manageQrBtn = tableModal.getByRole('button', { name: /g.rer qr|manage qr|qr/i }).first();
  await manageQrBtn.waitFor({ state: 'visible', timeout: 10000 });
  await manageQrBtn.click();

  await expect(page).toHaveURL(/\/tables\/.*\/qr-code/, { timeout: 15000 });
  await pause(page, PAUSE_SHORT);

  let orderUrlText = '';
  const monoText = page.locator('p.font-mono').first();
  if (await monoText.isVisible().catch(() => false)) {
    orderUrlText = (await monoText.innerText()).trim();
  } else {
    const qrPageText = await page.locator('body').innerText();
    const match = qrPageText.match(/(http[s]?:\/\/[^\s]+\/order\/[^\s]+)/);
    orderUrlText = match ? match[1] : '';
  }

  // Fallback: QR page has a "Tester le lien / Test Link" button that opens the exact order URL.
  if (!orderUrlText.includes('/order/')) {
    const testLinkBtn = page.getByRole('button', { name: /tester le lien|test link/i }).first();
    if (await testLinkBtn.isVisible().catch(() => false)) {
      const popupPromise = page.waitForEvent('popup', { timeout: 10000 });
      await testLinkBtn.click();
      const popup = await popupPromise;
      await popup.waitForLoadState('domcontentloaded');
      orderUrlText = popup.url();
      await popup.close();
    }
  }

  // If URL is still relative, normalize it.
  if (orderUrlText.startsWith('/order/')) {
    orderUrlText = `${BASE_URL}${orderUrlText}`;
  }

  if (!orderUrlText.includes('/order/')) {
    throw new Error(`Unexpected table order URL: ${orderUrlText}. Could not find /order/ path.`);
  }

  return orderUrlText;
}

async function placeOrderAsCustomer(
  customerPage: Page,
  itemName: string,
  quantity: number,
  preferredCategory?: string
) {
  await customerPage.waitForLoadState('networkidle');
  await expect(customerPage.getByText(/table/i).first()).toBeVisible({ timeout: 20000 });

  // Ensure we're on Menu tab.
  const menuTab = customerPage.getByRole('button', { name: /menu/i }).first();
  if (await menuTab.isVisible().catch(() => false)) {
    await menuTab.click();
    await pause(customerPage, PAUSE_SHORT);
  }

  const baseName = itemName.replace(/\s+\d+$/, '').trim();
  const exactNameRegex = new RegExp(`^${escapeRegExp(itemName)}$`, 'i');
  const baseNameRegex = new RegExp(escapeRegExp(baseName), 'i');

  const findItemHeading = async (): Promise<Locator | null> => {
    const exact = customerPage.locator('h3').filter({ hasText: exactNameRegex }).first();
    if (await exact.isVisible().catch(() => false)) {
      return exact;
    }
    const base = customerPage.locator('h3').filter({ hasText: baseNameRegex }).first();
    if (await base.isVisible().catch(() => false)) {
      return base;
    }
    return null;
  };

  // Try preferred category first (most deterministic).
  if (preferredCategory) {
    const preferredCategoryBtn = customerPage
      .getByRole('button', { name: new RegExp(escapeRegExp(preferredCategory), 'i') })
      .first();
    if (await preferredCategoryBtn.isVisible().catch(() => false)) {
      await preferredCategoryBtn.click();
      await pause(customerPage, PAUSE_SHORT);
    }
  }

  let itemHeading = await findItemHeading();

  // Fallback: switch through category tabs from same run id until the item appears.
  if (!itemHeading) {
    const runSuffix = itemName.match(/\d+$/)?.[0] ?? '';
    if (runSuffix) {
      const relatedCategoryTabs = customerPage
        .locator('header button')
        .filter({ hasText: new RegExp(runSuffix) });
      const tabCount = await relatedCategoryTabs.count();
      for (let i = 0; i < tabCount; i += 1) {
        await relatedCategoryTabs.nth(i).click();
        await pause(customerPage, PAUSE_SHORT);
        itemHeading = await findItemHeading();
        if (itemHeading) {
          break;
        }
      }
    }
  }

  // Last fallback with longer wait.
  if (!itemHeading) {
    const fallbackHeading = customerPage.locator('h3').filter({ hasText: baseNameRegex }).first();
    await fallbackHeading.waitFor({ state: 'visible', timeout: 30000 });
    itemHeading = fallbackHeading;
  }

  await itemHeading.scrollIntoViewIfNeeded();

  const menuCard = itemHeading
    .locator('xpath=ancestor::div[contains(@class,"rounded-2xl")]')
    .first();
  const addBtn = menuCard.locator('button').last();

  for (let i = 0; i < quantity; i += 1) {
    await addBtn.click();
    await pause(customerPage, PAUSE_SHORT);
  }

  // Open cart drawer from sticky footer CTA
  const viewOrderBtn = customerPage
    .getByRole('button', { name: /voir la commande|voir ma commande|view order/i })
    .first();
  await viewOrderBtn.waitFor({ state: 'visible', timeout: 15000 });
  await viewOrderBtn.click();

  // Drawer scope for stable checkout selectors
  const drawer = customerPage.locator('div.fixed.inset-0.z-50').last();
  await drawer.waitFor({ state: 'visible', timeout: 10000 });
  await expect(drawer.getByText(/votre commande|your order/i).first()).toBeVisible({
    timeout: 10000,
  });

  // Step review -> confirm
  const continueBtn = drawer
    .getByRole('button', { name: /continuer vers la validation|continue to checkout/i })
    .first();
  await continueBtn.waitFor({ state: 'visible', timeout: 15000 });
  await continueBtn.click();

  await expect(drawer.getByText(/confirmer.*passer|confirm.*place/i).first()).toBeVisible({
    timeout: 10000,
  });

  const nameInput = drawer
    .locator('input[placeholder*="appeler"], input[placeholder*="ready"], input[type="text"]')
    .first();
  await slowType(nameInput, 'Sara Ben Ali');

  const notesInput = drawer.locator('textarea').first();
  if (await notesInput.isVisible().catch(() => false)) {
    await slowType(notesInput, 'Sans sucre, merci');
  }

  const placeBtn = drawer.getByRole('button', { name: /passer la commande|place order/i }).first();
  await placeBtn.waitFor({ state: 'visible', timeout: 15000 });
  await placeBtn.click();

  await expect(customerPage.getByText(/commande pass.e|order placed/i).first()).toBeVisible({
    timeout: 30000,
  });
}

async function processOrderInKitchen(page: Page, itemName: string) {
  await page.goto(`${BASE_URL}/kitchen`);
  await expect(page).toHaveURL(/\/kitchen/);

  const orderCard = page
    .locator('div.border-l-4')
    .filter({ hasText: new RegExp(escapeRegExp(itemName), 'i') })
    .first();
  await orderCard.waitFor({ state: 'visible', timeout: 60000 });

  const startAllBtn = orderCard.getByRole('button', { name: /tout d.marrer|start all/i }).first();
  if (await startAllBtn.isVisible().catch(() => false)) {
    await startAllBtn.click();
    await pause(page, PAUSE_MEDIUM);
  }

  const readyAllBtn = orderCard
    .getByRole('button', { name: /tout marquer pr.t|ready all/i })
    .first();
  if (await readyAllBtn.isVisible().catch(() => false)) {
    await readyAllBtn.click();
    await pause(page, PAUSE_MEDIUM);
  }

  const serveAllBtn = orderCard.getByRole('button', { name: /tout servir|serve all/i }).first();
  if (await serveAllBtn.isVisible().catch(() => false)) {
    await serveAllBtn.click();
    await pause(page, PAUSE_MEDIUM);
  }

  const completeBtn = orderCard
    .getByRole('button', { name: /terminer la commande|complete order/i })
    .first();
  if (await completeBtn.isVisible().catch(() => false)) {
    await completeBtn.click();
    await pause(page, PAUSE_MEDIUM);
  }
}

async function createTable(
  page: Page,
  tableNumber: number,
  capacity: number,
  location?: string,
  useSlowTyping = true
) {
  // Modal: .fixed.inset-0.z-50 > div.bg-white with heading "Ajouter une nouvelle table"
  const modalOverlay = page
    .locator('.fixed.inset-0')
    .filter({
      has: page.getByRole('heading', { name: /ajouter une nouvelle table|add new table/i }),
    })
    .first();

  // Open modal only if it's not already open (prevents click interception by existing overlay).
  const modalAlreadyOpen = await modalOverlay.isVisible().catch(() => false);
  if (!modalAlreadyOpen) {
    const addTableBtn = page.getByRole('button', { name: /ajouter une table|add table/i }).first();
    await addTableBtn.waitFor({ state: 'visible', timeout: 10000 });
    await addTableBtn.click();
    await pause(page, PAUSE_SHORT);
    await modalOverlay.waitFor({ state: 'visible', timeout: 10000 });
  }

  // Inputs use react-hook-form register() — no id, only name attribute
  await typeBySpeed(
    modalOverlay.locator('input[name="tableNumber"]').first(),
    String(tableNumber),
    useSlowTyping
  );
  await typeBySpeed(
    modalOverlay.locator('input[name="capacity"]').first(),
    String(capacity),
    useSlowTyping
  );
  if (location) {
    await typeBySpeed(
      modalOverlay.locator('input[name="location"]').first(),
      location,
      useSlowTyping
    );
  }

  // Submit: button[type="submit"] with text "Ajouter une table"
  await modalOverlay.locator('button[type="submit"]').click();
  // Wait for modal to close after successful creation.
  await modalOverlay.waitFor({ state: 'hidden', timeout: 15000 });
  await pause(page, PAUSE_SHORT);
  console.log(`createTable: Created table #${tableNumber} (${capacity} seats)`);
}

test('Real full UX: ingredients trace -> customer order -> kitchen process -> stock reduced', async ({
  page,
  browser,
}) => {
  test.setTimeout(14 * 60 * 1000);

  const runId = Date.now().toString().slice(-5);

  // ── 4 Catégories menu ────────────────────────────────────────────────────
  const catHot = `Boissons Chaudes ${runId}`;
  const catCold = `Boissons Froides ${runId}`;
  const catSeasonal = `Créations Saisonnières ${runId}`;
  const catBites = `Accompagnements ${runId}`;

  // ── Produit principal tracé (pour vérification stock) ───────────────────
  const menuItem: MenuItemSpec = {
    name: `Cappuccino Maison ${runId}`,
    description: 'Espresso double, mousse de lait onctueuse, saupoudré de cacao Valrhona',
    price: '4.50',
    prepTime: '4',
    calories: '95',
  };

  // ── 8 Ingrédients ────────────────────────────────────────────────────────
  const ingCoffee: IngredientSpec = {
    name: `Arabica Éthiopie Yirgacheffe ${runId}`,
    category: 'COFFEE',
    purchaseUnit: 'Bag',
    portionsPerUnit: '200',
    currentPortions: '350',
    minimumAlertPortions: '40',
    costPerUnit: '52.00',
  };
  const ingMilk: IngredientSpec = {
    name: `Lait Entier Bio ${runId}`,
    category: 'MILK',
    purchaseUnit: 'Liter',
    portionsPerUnit: '40',
    currentPortions: '160',
    minimumAlertPortions: '20',
    costPerUnit: '1.90',
  };
  const ingOatMilk: IngredientSpec = {
    name: `Lait d'Avoine Bio ${runId}`,
    category: 'MILK',
    purchaseUnit: 'Liter',
    portionsPerUnit: '40',
    currentPortions: '80',
    minimumAlertPortions: '15',
    costPerUnit: '2.20',
  };
  const ingCream: IngredientSpec = {
    name: `Crème Liquide 35% ${runId}`,
    category: 'MILK',
    purchaseUnit: 'Liter',
    portionsPerUnit: '20',
    currentPortions: '60',
    minimumAlertPortions: '10',
    costPerUnit: '3.50',
  };
  const ingSyrupVanilla: IngredientSpec = {
    name: `Sirop Vanille Artisanal ${runId}`,
    category: 'SYRUP',
    purchaseUnit: 'Bottle',
    portionsPerUnit: '50',
    currentPortions: '200',
    minimumAlertPortions: '30',
    costPerUnit: '8.50',
  };
  const ingSyrupCaramel: IngredientSpec = {
    name: `Sirop Caramel Maison ${runId}`,
    category: 'SYRUP',
    purchaseUnit: 'Bottle',
    portionsPerUnit: '50',
    currentPortions: '180',
    minimumAlertPortions: '25',
    costPerUnit: '7.00',
  };
  const ingCacao: IngredientSpec = {
    name: `Cacao Pur Valrhona ${runId}`,
    category: 'OTHER',
    purchaseUnit: 'Box',
    portionsPerUnit: '80',
    currentPortions: '120',
    minimumAlertPortions: '15',
    costPerUnit: '22.00',
  };
  const ingAlmond: IngredientSpec = {
    name: `Extrait Amande Pure ${runId}`,
    category: 'CONDIMENT',
    purchaseUnit: 'Bottle',
    portionsPerUnit: '100',
    currentPortions: '150',
    minimumAlertPortions: '20',
    costPerUnit: '12.00',
  };

  const allIngredients = [
    ingCoffee,
    ingMilk,
    ingOatMilk,
    ingCream,
    ingSyrupVanilla,
    ingSyrupCaramel,
    ingCacao,
    ingAlmond,
  ];

  // ── 5 Produits avec recettes ─────────────────────────────────────────────
  const products: {
    item: MenuItemSpec;
    category: string;
    recipe: { ingredientName: string; portionsRequired: string }[];
  }[] = [
    {
      item: menuItem, // Cappuccino Maison — produit principal tracé
      category: catHot,
      recipe: [
        { ingredientName: ingCoffee.name, portionsRequired: '3' },
        { ingredientName: ingMilk.name, portionsRequired: '2' },
        { ingredientName: ingCacao.name, portionsRequired: '1' },
      ],
    },
    {
      item: {
        name: `Latte Vanille Douce ${runId}`,
        description: 'Espresso allongé, lait soyeux et sirop de vanille maison',
        price: '5.20',
        prepTime: '5',
        calories: '130',
      },
      category: catHot,
      recipe: [
        { ingredientName: ingCoffee.name, portionsRequired: '2' },
        { ingredientName: ingMilk.name, portionsRequired: '3' },
        { ingredientName: ingSyrupVanilla.name, portionsRequired: '1' },
      ],
    },
    {
      item: {
        name: `Iced Caramel Latte ${runId}`,
        description: "Espresso froid sur lait d'avoine et sirop caramel, servi glacé",
        price: '5.50',
        prepTime: '3',
        calories: '145',
      },
      category: catCold,
      recipe: [
        { ingredientName: ingCoffee.name, portionsRequired: '2' },
        { ingredientName: ingOatMilk.name, portionsRequired: '3' },
        { ingredientName: ingSyrupCaramel.name, portionsRequired: '2' },
      ],
    },
    {
      item: {
        name: `Mocaccino Valrhona ${runId}`,
        description: 'Espresso, chocolat Valrhona fondu, crème fouettée',
        price: '5.80',
        prepTime: '6',
        calories: '175',
      },
      category: catSeasonal,
      recipe: [
        { ingredientName: ingCoffee.name, portionsRequired: '2' },
        { ingredientName: ingMilk.name, portionsRequired: '2' },
        { ingredientName: ingCacao.name, portionsRequired: '2' },
        { ingredientName: ingCream.name, portionsRequired: '1' },
      ],
    },
    {
      item: {
        name: `Noisette Amande Frappé ${runId}`,
        description: "Café frappé à l'extrait d'amande, crème légère",
        price: '6.20',
        prepTime: '4',
        calories: '155',
      },
      category: catCold,
      recipe: [
        { ingredientName: ingCoffee.name, portionsRequired: '2' },
        { ingredientName: ingCream.name, portionsRequired: '1' },
        { ingredientName: ingAlmond.name, portionsRequired: '1' },
      ],
    },
  ];

  // ── Quantités de la recette cappuccino (pour vérification stock) ─────────
  const quantityOrdered = 2; // le client commande 2 cappuccinos
  const coffeePerDrink = 3; // portions café par cappuccino
  const milkPerDrink = 2; // portions lait par cappuccino

  console.log('STEP 1: Owner login and restaurant selection');
  await loginAsOwner(page);
  await selectRestaurantIfNeeded(page, /maison du caf/i);

  console.log('STEP 2: Create 8 ingredients with tracked quantities');
  for (const [index, ing] of allIngredients.entries()) {
    await createIngredient(page, ing, index === 0);
  }

  console.log('STEP 3: Capture cappuccino ingredient stock before order');
  const coffeeBefore = await getIngredientCurrentPortions(page, ingCoffee.name);
  const milkBefore = await getIngredientCurrentPortions(page, ingMilk.name);

  console.log('STEP 4: Create 4 categories and 5 products with recipes');
  const categories: { name: string; description: string }[] = [
    { name: catHot, description: 'Nos boissons chaudes préparées à la minute' },
    { name: catCold, description: 'Boissons glacées et frappées maison' },
    { name: catSeasonal, description: 'Créations éphémères selon la saison' },
    { name: catBites, description: 'Petites douceurs à partager' },
  ];
  for (const [index, category] of categories.entries()) {
    await createMenuCategory(page, category.name, category.description, index === 0);
  }
  for (const [index, product] of products.entries()) {
    await createMenuItemWithRecipe(
      page,
      product.category,
      product.item,
      product.recipe,
      index === 0
    );
  }

  console.log('STEP 5: Create tables for ordering');
  await page.goto(`${BASE_URL}/tables`);
  await expect(page).toHaveURL(/\/tables/);
  const baseTableNumber = (Number.parseInt(runId, 10) % 900) + 100;
  const tableSpecs: { tableNumber: number; capacity: number; location: string }[] = [
    { tableNumber: baseTableNumber, capacity: 2, location: 'Terrasse' },
    { tableNumber: baseTableNumber + 1, capacity: 4, location: 'Salle principale' },
    { tableNumber: baseTableNumber + 2, capacity: 6, location: 'Salle principale' },
    { tableNumber: baseTableNumber + 3, capacity: 2, location: 'Bar' },
  ];
  for (const [index, table] of tableSpecs.entries()) {
    await createTable(page, table.tableNumber, table.capacity, table.location, index === 0);
  }

  // Refresh to ensure tables are loaded in the grid
  await pause(page, PAUSE_MEDIUM);
  await page.reload();
  await expect(page).toHaveURL(/\/tables/);
  await pause(page, PAUSE_MEDIUM);

  console.log('STEP 6: Open customer ordering URL from table QR');
  const orderUrl = await getCustomerOrderUrlFromFirstTable(page);

  console.log('STEP 7: Customer places order from public page (mobile view)');
  const customerContext = await browser.newContext({
    ...devices['iPhone 14 Pro Max'],
    locale: 'fr-FR',
    recordVideo: { dir: 'test-results/customer-mobile-video' },
  });
  const customerPage = await customerContext.newPage();
  await customerPage.goto(orderUrl);
  await placeOrderAsCustomer(customerPage, menuItem.name, quantityOrdered, catHot);

  console.log('STEP 8: Kitchen processes the new order');
  await processOrderInKitchen(page, menuItem.name);

  console.log('STEP 9: Verify inventory reduction after order');
  const coffeeAfter = await getIngredientCurrentPortions(page, ingCoffee.name);
  const milkAfter = await getIngredientCurrentPortions(page, ingMilk.name);

  const expectedCoffeeAfter = coffeeBefore - quantityOrdered * coffeePerDrink;
  const expectedMilkAfter = milkBefore - quantityOrdered * milkPerDrink;

  expect(coffeeAfter).toBe(expectedCoffeeAfter);
  expect(milkAfter).toBe(expectedMilkAfter);

  console.log('STEP 10: Verify stock movement trace is visible');
  await page.goto(`${BASE_URL}/inventory/movements`);
  await expect(page).toHaveURL(/\/inventory\/movements/);
  await expect(page.getByText(new RegExp(escapeRegExp(ingCoffee.name), 'i')).first()).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByText(/d.duction auto|auto deduct/i).first()).toBeVisible({
    timeout: 20000,
  });

  await customerPage.close();
  await customerContext.close();
});
