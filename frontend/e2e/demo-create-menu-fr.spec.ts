import { expect, test, type Page } from '@playwright/test';

/**
 * Démo : Création d'un nouveau restaurant + catégorie + menu complet (en français)
 * Flux :
 *  1. Super admin crée un restaurant "Maison du Café"
 *  2. Admin navigue vers le détail du restaurant et usurpe l'identité
 *  3. Propriétaire crée une catégorie "Boissons Chaudes"
 *  4. Propriétaire crée 5 articles de menu
 */

const SLOW_TYPING = 70;
const PAUSE_SHORT = 1000;
const PAUSE_MEDIUM = 1800;
const PAUSE_LONG = 2800;

async function slowType(locator: import('@playwright/test').Locator, text: string) {
  // Fermer tout modal qui pourrait bloquer
  try {
    const page = locator.page();
    const backdropCount = await page.locator('.fixed.inset-0.bg-black\\/50').count();
    if (backdropCount > 0) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }
  } catch {}

  await locator.waitFor({ state: 'visible', timeout: 8_000 });
  await locator.click({ force: true });
  await locator.fill('');
  await locator.pressSequentially(text, { delay: SLOW_TYPING });
}

test.use({
  video: { mode: 'on', size: { width: 1440, height: 900 } },
  viewport: { width: 1440, height: 900 },
  locale: 'fr-FR',
});

test('démo — créer restaurant, catégorie et menu complet', async ({ page, context }) => {
  test.setTimeout(600_000); // 10 minutes

  // ══════════════════════════════════════════════════════════════
  // PARTIE 1 : Super Admin — Créer un restaurant
  // ══════════════════════════════════════════════════════════════

  await page.goto('/admin/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_LONG);

  // Connexion admin
  await slowType(page.locator('input[type="email"]').first(), 'admin@yourplatform.com');
  await page.waitForTimeout(PAUSE_SHORT);
  await slowType(page.locator('input[type="password"]').first(), 'ChangeMe123!');
  await page.waitForTimeout(PAUSE_SHORT);
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_LONG);

  // Navigation vers les restaurants
  await page.getByRole('link', { name: /restaurants/i }).first().click();
  await expect(page).toHaveURL(/\/admin\/restaurants/, { timeout: 10_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_MEDIUM);

  // Ouvrir le modal "Créer un restaurant"
  await page.getByRole('button', { name: /cr.er un restaurant/i }).click();
  await page.waitForTimeout(PAUSE_MEDIUM);

  // Remplir : Nom
  const allTextInputs = page.locator('input[type="text"]');
  await slowType(allTextInputs.first(), 'Maison du Cafe');
  await page.waitForTimeout(PAUSE_SHORT);

  // Remplir : Téléphone
  const phoneInput = page.locator('input[type="tel"]').first();
  if (await phoneInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await slowType(phoneInput, '0123456789');
    await page.waitForTimeout(PAUSE_SHORT);
  }

  // Remplir : Email
  const emailInput = page.locator('input[type="email"]').first();
  if (await emailInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await slowType(emailInput, 'contact@maisoncafe.fr');
    await page.waitForTimeout(PAUSE_SHORT);
  }

  // Remplir les champs adresse/ville/région (si présents)
  const textInputs = await allTextInputs.all();
  if (textInputs.length >= 3) {
    await slowType(textInputs[2], '12 Rue de Rivoli');
    await page.waitForTimeout(600);
  }
  if (textInputs.length >= 4) {
    await slowType(textInputs[3], 'Paris');
    await page.waitForTimeout(600);
  }

  await page.waitForTimeout(PAUSE_MEDIUM);

  // Capture du nombre de lignes avant soumission
  const rowsBefore = await page.locator('table tbody tr').count();

  // Soumettre le formulaire
  // Le bouton submit est le dernier dans le modal
  const submitBtn = page.locator('.fixed.inset-0 button[type="submit"], .fixed.inset-0 button').last();
  await submitBtn.click();
  await page.waitForTimeout(PAUSE_LONG);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_MEDIUM);

  // ── Attendre que le modal se ferme ────────────────────────────────────────
  // Attendre que la backdrop (overlay) disparaisse
  const backdrop = page.locator('.fixed.inset-0.bg-black\\/50').first();
  try {
    await backdrop.waitFor({ state: 'hidden', timeout: 10_000 });
  } catch {
    // Si le backdrop n'existe pas, c'est ok aussi
    // Sinon, essayer de presser Escape pour le fermer
    await page.keyboard.press('Escape');
    await page.waitForTimeout(PAUSE_SHORT);
  }
  await page.waitForTimeout(PAUSE_MEDIUM);

  // ── Trouver et naviguer vers le restaurant créé ─────────────────────────
  // Attendre que la table soit rechargée avec plus de lignes
  await page.waitForTimeout(PAUSE_SHORT);

  // Chercher dans la barre de recherche
  const searchBox = page.locator('input[placeholder*="echercher"]').first();
  await searchBox.waitFor({ state: 'visible', timeout: 8_000 });
  await page.waitForTimeout(PAUSE_SHORT);
  
  // S'assurer qu'aucun modal n'est ouvert
  try {
    const anyBackdrop = page.locator('.fixed.inset-0.bg-black\\/50');
    const count = await anyBackdrop.count();
    if (count > 0) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(PAUSE_SHORT);
    }
  } catch {}

  await slowType(searchBox, 'Maison du Cafe');
  await page.waitForTimeout(PAUSE_MEDIUM);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_SHORT);

  // Cliquer sur la première ligne du tableau (notre restaurant)
  const firstRow = page.locator('table tbody tr').first();
  if (await firstRow.isVisible({ timeout: 5_000 }).catch(() => false)) {
    await firstRow.click();
  } else {
    // Fallback: effacer la recherche et cliquer sur la dernière ligne
    await searchBox.fill('');
    await page.waitForTimeout(PAUSE_SHORT);
    await page.waitForLoadState('networkidle');
    const lastRow = page.locator('table tbody tr').last();
    await lastRow.click();
  }

  await page.waitForURL(/\/admin\/restaurants\//, { timeout: 15_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_LONG);

  // ══════════════════════════════════════════════════════════════
  // PARTIE 2 : Usurpation d'identité → Menu
  // ══════════════════════════════════════════════════════════════

  // Chercher le bouton d'impersonation (dans le tableau Staff ou Overview)
  const impersonateBtn = page
    .getByRole('button', { name: /emprunter|impersonat/i })
    .first();
  const hasImpersonateBtn = await impersonateBtn
    .isVisible({ timeout: 5_000 })
    .catch(() => false);

  let menuPage: Page;

  if (hasImpersonateBtn) {
    // Intercepter window.open
    const [newPage] = await Promise.all([
      context.waitForEvent('page', { timeout: 15_000 }),
      impersonateBtn.click(),
    ]);
    await newPage.waitForLoadState('networkidle');
    await page.waitForTimeout(PAUSE_LONG);
    menuPage = newPage;
  } else {
    // Fallback: login propriétaire existant
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(PAUSE_MEDIUM);
    await slowType(page.locator('input[type="email"]').first(), 'owner@coffeeshop.com');
    await page.waitForTimeout(PAUSE_SHORT);
    await slowType(page.locator('input[type="password"]').first(), 'password123');
    await page.waitForTimeout(PAUSE_SHORT);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await page.waitForTimeout(PAUSE_LONG);
    menuPage = page;
  }

  await createCategoryAndMenu(menuPage);
});

async function createCategoryAndMenu(page: Page) {
  // ══════════════════════════════════════════════════════════════
  // PARTIE 3 : Créer une catégorie de menu
  // ══════════════════════════════════════════════════════════════

  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_LONG);

  // Sélectionner un restaurant si le sélecteur est présent
  const restaurantBtn = page
    .getByRole('button', { name: /s.lectionner|select restaurant/i })
    .first();
  if (await restaurantBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await restaurantBtn.click();
    await page.waitForTimeout(PAUSE_SHORT);
    const anyOption = page.getByRole('button').filter({ hasText: /caf|coffee|maison/i }).first();
    if (await anyOption.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await anyOption.click();
      await page.waitForTimeout(PAUSE_MEDIUM);
    }
  }

  // Naviguer vers le menu
  await page.getByRole('link', { name: /^menu$/i }).click();
  await page.waitForURL(/\/menu/, { timeout: 15_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_LONG);

  // Cliquer sur "Ajouter une catégorie"
  const addCategoryBtn = page
    .getByRole('button', { name: /ajouter une cat.gorie|add category/i })
    .first();
  await addCategoryBtn.waitFor({ state: 'visible', timeout: 15_000 });
  await addCategoryBtn.click();
  await page.waitForTimeout(PAUSE_MEDIUM);

  // Remplir le nom de la catégorie
  const catNameInput = page
    .getByPlaceholder(/boissons chaudes|cat.gorie|category name/i)
    .first();
  await catNameInput.waitFor({ state: 'visible', timeout: 8_000 });
  await slowType(catNameInput, 'Boissons Chaudes');
  await page.waitForTimeout(PAUSE_SHORT);

  // Description de la catégorie
  const catDescInput = page.getByPlaceholder(/description/i).first();
  if (await catDescInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await slowType(catDescInput, 'Nos cafes et thes chauds artisanaux');
    await page.waitForTimeout(PAUSE_SHORT);
  }

  // Soumettre la catégorie
  await page
    .getByRole('button', { name: /cr.er la cat.gorie|enregistrer|sauvegarder/i })
    .last()
    .click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(PAUSE_LONG);

  // ══════════════════════════════════════════════════════════════
  // PARTIE 4 : Créer les articles du menu
  // ══════════════════════════════════════════════════════════════

  const menuItems = [
    {
      name: 'Espresso',
      description: 'Un cafe espresso intense et corse, extrait avec precision',
      price: '2.50',
      prepTime: '3',
      calories: '5',
    },
    {
      name: 'Cappuccino',
      description: 'Espresso onctueux surmonte de lait chaud et de mousse cremeux',
      price: '4.20',
      prepTime: '5',
      calories: '120',
    },
    {
      name: 'Latte Caramel',
      description: 'Cafe au lait veloute avec un filet de caramel maison',
      price: '5.00',
      prepTime: '6',
      calories: '180',
    },
    {
      name: 'The Matcha',
      description: 'The vert matcha japonais bio prepare a la facon traditionnelle',
      price: '4.50',
      prepTime: '4',
      calories: '70',
    },
    {
      name: 'Chocolat Chaud',
      description: 'Chocolat belge fondu avec lait entier, servi avec chantilly',
      price: '4.80',
      prepTime: '5',
      calories: '320',
    },
    {
      name: 'Americano',
      description: 'Espresso allonge avec de leau chaude pour un cafe doux',
      price: '3.00',
      prepTime: '3',
      calories: '10',
    },
  ];

  for (const item of menuItems) {
    // Bouton "Ajouter un article"
    const addItemBtn = page
      .getByRole('button', { name: /ajouter un article|add item/i })
      .first();
    await addItemBtn.waitFor({ state: 'visible', timeout: 15_000 });
    await addItemBtn.click();
    await page.waitForTimeout(PAUSE_MEDIUM);

    // Nom de l'article
    const itemNameInput = page
      .getByPlaceholder(/espresso|nom de l.article|item name/i)
      .first();
    await itemNameInput.waitFor({ state: 'visible', timeout: 8_000 });
    await slowType(itemNameInput, item.name);
    await page.waitForTimeout(PAUSE_SHORT);

    // Catégorie — tenter plusieurs stratégies
    try {
      const catSelect = page.locator('select').first();
      if (await catSelect.isVisible({ timeout: 2_000 })) {
        await catSelect.selectOption({ index: 1 });
        await page.waitForTimeout(600);
      }
    } catch {
      // Ignorer si pas de select
    }

    // Prix
    const priceInput = page.getByLabel(/prix|price/i).first();
    if (await priceInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await slowType(priceInput, item.price);
      await page.waitForTimeout(600);
    }

    // Description
    const descInput = page.getByPlaceholder(/d.crire|description/i).first();
    if (await descInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await slowType(descInput, item.description);
      await page.waitForTimeout(600);
    }

    // Temps de préparation
    const prepInput = page.getByLabel(/pr.paration|prep time/i).first();
    if (await prepInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await slowType(prepInput, item.prepTime);
      await page.waitForTimeout(600);
    }

    // Calories
    const caloriesInput = page.getByLabel(/calories/i).first();
    if (await caloriesInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await slowType(caloriesInput, item.calories);
      await page.waitForTimeout(600);
    }

    await page.waitForTimeout(PAUSE_SHORT);

    // Soumettre l'article
    await page
      .getByRole('button', { name: /cr.er l.article|cr.er|ajouter|enregistrer/i })
      .last()
      .click();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(PAUSE_LONG);
  }

  // Vue finale
  await page.waitForTimeout(PAUSE_LONG);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(PAUSE_LONG + 1000);
}

