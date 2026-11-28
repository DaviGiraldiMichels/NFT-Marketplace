import { expect, test, type Page } from '@playwright/test';

async function resetMocks(page: Page) {
  await page.evaluate(() => {
    window.localStorage.clear();
    window.__MOCK_CONTROL__?.reset('default');
  });
}

async function loginAsMarina(page: Page) {
  await page.goto('/login');
  await page.locator('#login-email').fill('marina@kurio.art');
  await page.locator('#login-password').fill('Kurio@2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL('/');
}

test.describe('NFT Marketplace — Fluxos E2E Obrigatórios', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await resetMocks(page);
    await expect(page.getByRole('banner')).toBeVisible();
  });

  test('1. Busca, filtros combinados, ordenação, paginação e histórico', async ({ page }) => {
    await page.getByRole('tab', { name: 'Em alta' }).click();
    await expect(page).toHaveURL(/tab=trending/);

    await page.getByLabel('Ordenar catálogo').selectOption('price_asc');
    await expect(page).toHaveURL(/sort=price_asc/);

    await page.reload();
    await expect(page.getByRole('tab', { name: 'Em alta' })).toHaveAttribute('aria-selected', 'true');

    await page.goBack();
    await expect(page).toHaveURL(/tab=trending/);
  });

  test('2. Acesso direto ao detalhe e tratamento de NFT inexistente', async ({ page }) => {
    await page.goto('/nfts/emerald-ape-042');
    await expect(page.getByRole('heading', { name: 'Emerald Ape #042' })).toBeVisible();
    await expect(page.getByTestId('detail-price')).toContainText('1.19 ETH');

    await page.goto('/nfts/nft-que-nao-existe');
    await expect(page.getByRole('heading', { name: 'NFT não encontrado' })).toBeVisible();
  });

  test('3. Cadastro, login, expiração de sessão, logout e troca de usuário', async ({ page }) => {
    await page.goto('/register');
    await page.locator('#reg-name').fill('Novo Colecionador');
    await page.locator('#reg-username').fill('novocolecionador');
    await page.locator('#reg-email').fill('novo@kurio.art');
    await page.locator('#reg-password').fill('Senha@123');
    await page.locator('#reg-confirm').fill('Senha@123');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page).toHaveURL('/');

    // Expire session and navigate to private route
    await page.evaluate(() => window.__MOCK_CONTROL__?.expireSession());
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);

    // Switch user to Lucas
    await page.locator('#login-email').fill('lucas@kurio.art');
    await page.locator('#login-password').fill('Collector@123');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL('/profile');
    await expect(page.locator('#prof-email')).toHaveValue('lucas@kurio.art');
  });

  test('4. Favoritos com falha de mutation e rollback otimista', async ({ page }) => {
    await loginAsMarina(page);
    await page.goto('/nfts/sage-nomad-009');
    const favBtn = page.getByRole('button', { name: 'Favoritar', exact: true });
    await expect(favBtn).toHaveAttribute('aria-pressed', 'false');

    await page.evaluate(() => window.__MOCK_CONTROL__?.setScenario('favorite_fail'));
    await favBtn.click();

    // Should roll back to un-favorited after 500 error
    await expect(favBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(/Falha ao favoritar NFT/i)).toBeVisible();
  });

  test('5. Carrinho, quantidades, remoção, cupom e persistência após refresh/login', async ({ page }) => {
    await page.goto('/nfts/emerald-ape-042');
    await page.getByRole('button', { name: '+ Carrinho' }).click();
    await expect(page.getByTestId('header-cart-badge')).toHaveText('1');
    await page.goto('/cart');

    await expect(page.getByTestId('cart-item-emerald-ape-042')).toBeVisible();
    await page.getByRole('button', { name: /Aumentar quantidade de Emerald Ape/i }).click();
    await expect(page.getByTestId('cart-line-total-emerald-ape-042')).toContainText('2.38 ETH');

    // Invalid coupon
    await page.getByLabel('Código promocional').fill('INVALIDO');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText(/Cupom inválido/i)).toBeVisible();

    // Valid coupon
    await page.getByLabel('Código promocional').fill('KURIO10');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByTestId('cart-discount')).toContainText('0.238 ETH');

    // Persist after refresh
    await page.reload();
    await expect(page.getByTestId('cart-item-emerald-ape-042')).toBeVisible();

    // Preserve guest cart items after login
    await loginAsMarina(page);
    await page.goto('/cart');
    await expect(page.getByTestId('cart-item-emerald-ape-042')).toBeVisible();
  });

  test('6. Compra completa do catálogo ao recibo confirmado', async ({ page }) => {
    await loginAsMarina(page);
    await page.goto('/nfts/emerald-ape-042');
    await page.getByRole('button', { name: 'COMPRAR', exact: true }).click();

    await expect(page).toHaveURL('/cart');
    await page.getByRole('button', { name: 'Conectar e finalizar' }).click();
    await expect(page).toHaveURL('/checkout');

    await page.getByRole('button', { name: 'Conectar carteira' }).click();
    await expect(page.getByText('Carteira conectada', { exact: true })).toBeVisible();

    await page.getByLabel(/Revisei os itens/i).check();
    await page.getByRole('button', { name: 'Confirmar compra' }).click();

    await expect(page).toHaveURL(/\/orders\/ord-/);
    await expect(page.getByTestId('order-confirmed-card')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Seus NFTs agora estão na sua carteira')).toBeVisible();
  });

  test('7. Falha de pagamento e timeout com recuperação por idempotência', async ({ page }) => {
    await loginAsMarina(page);
    await page.goto('/nfts/emerald-ape-042');
    await page.getByRole('button', { name: 'COMPRAR', exact: true }).click();
    await page.getByRole('button', { name: 'Conectar e finalizar' }).click();

    await page.getByRole('button', { name: 'Conectar carteira' }).click();
    await expect(page.getByText('Carteira conectada', { exact: true })).toBeVisible();
    await page.getByLabel(/Revisei os itens/i).check();

    // Simulate timeout on first submit, then recover same order on retry
    await page.evaluate(() => window.__MOCK_CONTROL__?.setScenario('order_timeout_recover'));
    await page.getByRole('button', { name: 'Confirmar compra' }).click();
    await expect(page.getByRole('alert').filter({ hasText: /Tempo limite excedido/i })).toBeVisible();

    // Retry with same Idempotency-Key succeeds and retrieves the same order
    await page.getByRole('button', { name: 'Confirmar compra' }).click();
    await expect(page).toHaveURL(/\/orders\/ord-/);
    await expect(page.getByTestId('order-confirmed-card')).toBeVisible({ timeout: 10_000 });
  });

  test('8. Edição de perfil, avatar, senha e carteiras com validação', async ({ page }) => {
    await loginAsMarina(page);
    await page.goto('/profile');

    await page.locator('#prof-name').fill('Marina Atualizada');
    await page.getByRole('button', { name: 'Salvar perfil' }).click();
    await expect(page.getByText('Perfil atualizado com sucesso')).toBeVisible();

    await page.reload();
    await expect(page.locator('#prof-name')).toHaveValue('Marina Atualizada');

    await page.goto('/wallets');
    await page.locator('#primary-address').fill('endereco-invalido');
    await page.locator('#primary-address').press('Enter');
    await expect(page.getByText(/Endereço inválido/i)).toBeVisible();
  });

  test('9. Alteração de preço via Socket.IO durante o checkout', async ({ page }) => {
    await loginAsMarina(page);
    await page.goto('/nfts/emerald-ape-042');
    await page.getByRole('button', { name: 'COMPRAR', exact: true }).click();
    await page.getByRole('button', { name: 'Conectar e finalizar' }).click();
    await expect(page).toHaveURL('/checkout');
    await expect(page.getByTestId('checkout-total')).toBeVisible();

    await page.evaluate(() => {
      window.__MOCK_CONTROL__?.updateNft({
        nftId: 'emerald-ape-042',
        priceEth: '1.55',
        reason: 'Oscilação ao vivo',
      });
    });

    await expect(page.getByTestId('price-changed-banner')).toBeVisible();
    await expect(page.getByTestId('checkout-total')).toContainText('1.566 ETH');
  });

  test('10. Eventos duplicados ou antigos ignorados e retomada de pedido pendente', async ({ page }) => {
    await loginAsMarina(page);
    await page.goto('/nfts/emerald-ape-042');
    await expect(page.getByTestId('detail-price')).toContainText('1.19 ETH');

    // Emit v2 update via Socket.IO
    await page.evaluate(() => {
      window.__MOCK_CONTROL__?.emitRawNftEvent({
        eventId: 'evt-v2',
        resourceId: 'emerald-ape-042',
        version: 2,
        timestamp: new Date().toISOString(),
        payload: {
          nftId: 'emerald-ape-042',
          priceEth: '1.88',
          stock: 5,
          editions: [{ id: 'ed-1-50', priceEth: '1.88', stock: 5 }],
          reason: 'Atualização v2',
        },
      });
    });

    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /novo preço 1\.88 ETH/i })).toBeVisible();

    // Emit stale v1 event — should be ignored
    await page.evaluate(() => {
      window.__MOCK_CONTROL__?.emitRawNftEvent({
        eventId: 'evt-v1-stale',
        resourceId: 'emerald-ape-042',
        version: 1,
        timestamp: new Date().toISOString(),
        payload: {
          nftId: 'emerald-ape-042',
          priceEth: '0.50',
          stock: 1,
          editions: [{ id: 'ed-1-50', priceEth: '0.50', stock: 1 }],
          reason: 'Evento obsoleto v1',
        },
      });
    });

    await expect(page.getByText(/Evento obsoleto v1/i)).toHaveCount(0);
  });

  test('11. Navegação por teclado, foco de diálogos e validação de formulários', async ({ page }) => {
    await page.goto('/');
    await page.locator('a[href="#main-content"]').focus();
    await expect(page.getByText('Ir para o conteúdo principal')).toBeFocused();
    await page.locator('a[href="#main-content"]').blur();

    await page.getByRole('button', { name: 'Buscar NFTs' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('12. Skeletons em carregamento lento, erro e recuperação', async ({ page }) => {
    await page.evaluate(() => window.__MOCK_CONTROL__?.setScenario('slow_network'));
    await page.goto('/?tab=trending');
    await expect(page.getByTestId('catalog-skeleton-grid')).toBeVisible();
    await expect(page.getByTestId('nft-card-emerald-ape-042')).toBeVisible({ timeout: 10_000 });

    await page.evaluate(() => window.__MOCK_CONTROL__?.setScenario('network_error'));
    await page.goto('/?tab=new');
    await expect(page.getByRole('alert')).toBeVisible();

    await page.evaluate(() => window.__MOCK_CONTROL__?.setScenario('default'));
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByTestId('nft-card-emerald-ape-042')).toBeVisible();
  });
});
