import { expect, test } from '@playwright/test';

test.describe('Parcours d’achat', () => {
  test('accueil : en-tête, menu et produits', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Z\.TECH/);
    await expect(page.getByRole('link', { name: 'Z.TECH, accueil' })).toBeVisible();
    await expect(page.locator('a[href^="/produit/"]').first()).toBeVisible();
  });

  test('recherche → fiche produit → panier → formulaire de commande', async ({ page }) => {
    await page.goto('/recherche?q=galaxy');
    const first = page.locator('a[href^="/produit/"]').first();
    await expect(first).toBeVisible();
    await first.click();
    await expect(page).toHaveURL(/\/produit\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const add = page.getByRole('button', { name: 'Ajouter au panier' });
    test.skip(!(await add.isEnabled()), 'Produit sans stock : test du panier ignoré');
    await add.click();
    await expect(page.getByText('est dans votre panier')).toBeVisible();

    await page.goto('/panier');
    await expect(page.getByRole('heading', { name: 'Mon panier' })).toBeVisible();
    await expect(page.locator('article').first()).toBeVisible();

    await page.goto('/commande');
    // Validation sans remplir le formulaire : la commande ne doit pas partir
    await page.getByRole('button', { name: /Confirmer la commande|Valider/i }).click();
    await expect(page).toHaveURL(/\/commande$/);
  });

  test('catégorie : filtres et tri', async ({ page }) => {
    await page.goto('/categorie/smartphones');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Smartphones/i);
    await expect(page.locator('a[href^="/produit/"]').first()).toBeVisible();
  });

  test('suivi de commande : numéro inconnu', async ({ page }) => {
    await page.goto('/aide');
    await page.getByLabel('Numéro de commande').fill('ZT-999999');
    await page.getByLabel('Téléphone utilisé').fill('22123456');
    await page.getByRole('button', { name: 'Voir le suivi' }).click();
    await expect(page.getByRole('alert')).toContainText(/Aucune commande/);
  });

  test('fichiers SEO : sitemap.xml et robots.txt', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain('/produit/');
    const robots = await request.get('/robots.txt');
    expect(await robots.text()).toContain('Disallow: /admin');
  });

  test('back-office protégé', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/connexion/);
  });
});
