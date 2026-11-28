# KURIO — NFT Marketplace (Desafio Frontend)

Aplicação web de Marketplace de NFTs desenvolvida em **React + TypeScript**, seguindo o layout do Figma e os requisitos de estado assíncrono, tempo real, mocking em rede, acessibilidade, testes E2E e performance.

## Stack Utilizada

- **Interface:** React 19 + TypeScript + Vite
- **Estilização & Componentes:** Tailwind CSS v4 + Radix UI (padrão shadcn/ui)
- **Roteamento:** TanStack Router (com validação Zod nos search params e guards de autenticação)
- **Estado Remoto & HTTP:** TanStack Query v5 + Axios
- **Tempo Real:** Socket.IO (`socket.io-client`)
- **Mocking na camada de rede:** MSW (`msw` + `@mswjs/socket.io-binding`)
- **Testes E2E & Regressão Visual:** Playwright
- **Auditoria:** Lighthouse

---

## Setup e Execução Local

```bash
# 1. Instalar dependências
npm install

# 2. Copiar variáveis de ambiente (opcional, já há .env padrão)
cp .env.example .env

# 3. Rodar em desenvolvimento (com MSW + Socket.IO simulado)
npm run dev

# 4. Build de produção e preview local
npm run build
npm run preview
```

### Variáveis de Ambiente

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `VITE_ENABLE_MOCKS` | `true` | Ativa o Service Worker do MSW em dev e no build de demonstração |
| `VITE_API_BASE_URL` | `/api` | Prefixo das requisições REST do Axios |
| `VITE_SOCKET_URL` | `http://localhost:5173` | Origem usada pelo `socket.io-client` |

---

## Comandos Disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia servidor de desenvolvimento Vite |
| `npm run build` | Valida tipos (`tsc -b`) e gera bundle em `dist/` |
| `npm run preview` | Sobe preview de produção na porta `4173` |
| `npm run typecheck` | Executa `tsc --noEmit` |
| `npm run lint` | Executa ESLint |
| `npm run test:e2e` | Executa os testes E2E e regressão visual com Playwright |
| `npm run audit:lighthouse` | Executa 3 medições Lighthouse (Home e Detalhe, Mobile e Desktop) |

---

## Credenciais Fictícias (Demo)

Na tela `/login`, você pode usar os botões de preenchimento rápido ou digitar:

- **Colecionadora 1 (Marina):** `marina@kurio.art` / `Kurio@2026`
- **Colecionador 2 (Lucas):** `lucas@kurio.art` / `Collector@123`

Cupons promocionais disponíveis no carrinho:
- `KURIO10` (10% de desconto)
- `VIP20` (20% de desconto)
- `EXPIRED50` (simula erro de cupom expirado)

---

## Reproduzindo Cenários de Falha, Latência e Tempo Real

No rodapé da aplicação, clique em **`Cenários MSW`** para abrir o painel de controle (ou utilize `window.__MOCK_CONTROL__` no console):

- **Rede lenta (`slow_network`):** exibe *skeletons* com *shimmer effect* durante 1.4s.
- **Erro HTTP (`network_error`):** força respostas `503` com botão de recuperação (*Tentar novamente*).
- **Falha ao favoritar (`favorite_fail`):** testa *optimistic update* com rollback automático.
- **Sessão expirada (`session_expired`):** simula `401` e redireciona para `/login` preservando o fluxo para retomada.
- **Alteração de preço via Socket.IO:** clique em *Disparar `nft.updated`* para atualizar preço em catálogo/carrinho/checkout em tempo real.
- **Timeout + Idempotência (`order_timeout_recover`):** o primeiro envio no checkout retorna `504`, e o reenvio recupera o mesmo pedido sem duplicar a compra.
- **Resetar mocks:** restaura todo o estado persistido em `localStorage` para o cenário inicial.

---

## Arquitetura e Decisões Técnicas

Consulte [ARCHITECTURE.md](./ARCHITECTURE.md) para detalhes de contratos REST, eventos Socket.IO, política de sessão, precisão decimal em ETH e estratégia de cache.
