import { expect, test } from '@playwright/test';

test.describe('Regressão Visual — Telas Principais', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      window.localStorage.clear();
      window.__MOCK_CONTROL__?.reset('default');
    });
  });

  test('Início (catálogo)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('nft-card-emerald-ape-042')).toBeVisible();
    await expect(page).toHaveScreenshot('home.png', { fullPage: false, maxDiffPixelRatio: 0.03 });
  });

  test('Detalhes do NFT', async ({ page }) => {
    await page.goto('/nfts/emerald-ape-042');
    await expect(page.getByRole('heading', { name: 'Emerald Ape #042' })).toBeVisible();
    await expect(page).toHaveScreenshot('detail.png', { fullPage: false, maxDiffPixelRatio: 0.03 });
  });

  test('Carrinho de NFTs', async ({ page }) => {
    await page.goto('/nfts/emerald-ape-042');
    await page.getByRole('button', { name: 'COMPRAR', exact: true }).click();
    await expect(page.getByTestId('cart-item-emerald-ape-042')).toBeVisible();
    await expect(page).toHaveScreenshot('cart.png', { fullPage: false, maxDiffPixelRatio: 0.03 });
  });

  test('Pagamento (Checkout)', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Marina (Demo 1)' }).click();
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL('/');

    await page.goto('/nfts/emerald-ape-042');
    await page.getByRole('button', { name: 'COMPRAR', exact: true }).click();
    await page.getByRole('button', { name: 'Conectar e finalizar' }).click();
    await expect(page.getByTestId('checkout-total')).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('[data-sonner-toast]').forEach((el) => el.remove()));
    await expect(page).toHaveScreenshot('checkout.png', {
      fullPage: false,
      maxDiffPixelRatio: 0.03,
      timeout: 15000,
    });
  });
});
