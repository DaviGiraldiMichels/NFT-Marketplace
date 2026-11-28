# Arquitetura — KURIO NFT Marketplace

## 1. Visão Geral

A aplicação é construída em **React 19 + TypeScript** com **Vite**, utilizando:
- **TanStack Router**: roteamento declarativo, validação de *search params* com Zod (`/` e `/login`) e proteção de rotas privadas (`/checkout`, `/orders/$orderId`, `/orders`, `/profile`, `/wallets`, `/favorites`) via `beforeLoad`.
- **TanStack Query**: gerenciamento de estado remoto, cache isolado por `userId`, *optimistic updates* com rollback e invalidação coordenada.
- **Axios**: cliente HTTP único com interceptors de autenticação (`Bearer <token>`), tratamento de sessão expirada (`401`) e cancelamento de requisições obsoletas via `AbortSignal`.
- **Socket.IO (`socket.io-client`) + `@mswjs/socket.io-binding`**: comunicação em tempo real interceptada na camada de rede pelo Service Worker do MSW.
- **Tailwind CSS v4 + Radix UI (shadcn/ui)**: design tokens fiéis ao Figma (`#140D0A`, `#241612`, `#D28A4C`, `#E89B55`, `Roboto Mono`).

---

## 2. Precisão Decimal em ETH

Valores em ETH trafegam exclusivamente como **strings decimais** nos contratos REST e eventos Socket.IO.  
Em `src/lib/eth.ts`, toda aritmética (`addEth`, `subEth`, `mulEthInt`, `percentOfEth`, `compareEth`) converte strings para `bigint` em **wei** (`10^18`), evitando imprecisões de ponto flutuante (`IEEE 754`).

---

## 3. Contratos REST

Todos os endpoints respondem sob `/api` com erros padronizados no formato:
```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | SESSION_EXPIRED | FORBIDDEN | NOT_FOUND | CONFLICT | AVAILABILITY_CONFLICT | PRICE_CHANGED | COUPON_INVALID | COUPON_EXPIRED | PAYMENT_DECLINED | TRANSIENT_ERROR",
    "message": "Mensagem legível",
    "fieldErrors": { "campo": "erro" }
  }
}
```

| Recurso | Método & Rota | Descrição |
| --- | --- | --- |
| Sessão | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/session`, `POST /api/auth/logout` | Autenticação, merge do carrinho de visitante e controle de expiração. |
| Catálogo | `GET /api/nfts`, `GET /api/nfts/:id` | Busca, filtros combináveis (`tab`, `category`, `network`, `minPrice`, `maxPrice`, `inStockOnly`), ordenação e paginação. |
| Favoritos | `GET /api/favorites`, `POST /api/favorites/:nftId`, `DELETE /api/favorites/:nftId` | Persistência por usuário autenticado. |
| Carrinho | `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:itemId`, `DELETE /api/cart/items/:itemId`, `POST/DELETE /api/cart/coupon` | Gestão de itens, estoque por edição, cupons e cálculo de cotação (`subtotalEth`, `discountEth`, `networkFeeEth`, `totalEth`, `quoteHash`). |
| Perfil | `GET /api/profile`, `PATCH /api/profile`, `POST /api/profile/password` | Edição de dados, avatar e alteração de senha (armazenada como hash FNV-1a com salt, nunca em texto claro). |
| Carteiras | `GET /api/wallets`, `PUT /api/wallets/:slot` | Cadastro e edição de carteiras `primary` e `secondary`. |
| Pedidos | `GET /api/orders`, `GET /api/orders/:orderId`, `POST /api/orders` | Criação idempotente via cabeçalho `Idempotency-Key`; mesma chave + mesmo payload retorna o pedido existente; mesma chave + payload distinto retorna `409 Conflict`. |

---

## 4. Política de Sessão e Isolamento de Cache

- O token é persistido em `localStorage` (`kurio_auth_token`) e validado no `beforeLoad` das rotas privadas e via `GET /api/auth/session`.
- Ao expirar (`401 SESSION_EXPIRED`), o interceptor Axios limpa o token, notifica o listener global (`onSessionExpired`), limpa o cache privado (`clearPrivateUserCache()`) e redireciona para `/login?redirect=<url_atual>`, preservando o contexto para retomada.
- Chaves de cache privadas incluem o `userId` (`['favorites', userId]`, `['profile', userId]`, `['wallets', userId]`, `['orders', userId]`, `['cart', ownerKey]`).
- Logout ou troca de usuário executa `clearPrivateUserCache()` e atualiza `socketManager.setUser(...)` para impedir vazamento de dados ou eventos entre sessões.

---

## 5. Estratégia de Cache, Retries e Optimistic Updates

- **Stale time**: `30s` padrão (`60s` para sessão); `placeholderData: keepPreviousData` no catálogo para transições suaves entre páginas/filtros.
- **Cancelamento**: `useNftCatalog` e `useNftDetail` repassam `signal` do TanStack Query ao Axios (`AbortSignal`), descartando respostas obsoletas em buscas rápidas ou cenários `out_of_order`.
- **Retries**: erros `4xx` não sofrem retry automático; erros transitórios (`5xx`/rede) fazem no máximo 1 retry em queries; mutations não fazem retry automático (no checkout, o usuário aciona o reenvio mantendo a mesma `Idempotency-Key`).
- **Optimistic Updates**: `useToggleFavorite` e `useUpdateCartItem` atualizam o cache imediatamente em `onMutate` e realizam rollback completo em `onError` caso a API falhe.

---

## 6. Tempo Real (Socket.IO) e Reconciliação com REST

- `socketManager.ts` conecta `socket.io-client` com `transports: ['websocket']` ao host atual, sendo interceptado na camada de rede pelo `@mswjs/socket.io-binding`.
- Eventos suportados:
  - `nft.updated`: atualiza preço/estoque e invalida `['nfts']`, `['nft', nftId]` e `['cart']`.
  - `order.updated`: verifica se `event.userId === currentUserId`, atualiza o cache do pedido e invalida `['orders']`, `['cart']` e `['nfts']`.
- **Idempotência e Ordenação**: cada evento carrega `eventId` e `version`. Eventos duplicados (`seenEventIds`) ou antigos (`version <= lastVersionByResource`) são descartados.
- **Reconexão**: ao reconectar (`connect` após desconexão), o cliente invalida as queries ativas para reconciliar o estado com a API REST.
- **Limitações do `@mswjs/socket.io-binding`**:
  - Como o servidor Socket.IO é simulado no Service Worker do navegador, eventos são locais à aba/contexto atual e exigem `transports: ['websocket']` (sem fallback HTTP long-polling).
  - Para pedidos em `pending`, há também fallback por polling (`refetchInterval: 1200ms` enquanto `status === 'pending'`) garantindo recuperação após refresh completo da página.

---

## 7. Ajustes de UX, Acessibilidade e Figma

- **Telas sem frame mobile explícito** (Perfil, Carteiras, Confirmação): seguem o mesmo grid responsivo, paleta (`#140D0A` / `#241612` / `#D28A4C`) e barra inferior mobile.
- **Ações fora de escopo** (Criadores, Aprenda, Atividade, Ofertas, Suporte, Newsletter): exibem feedback informativo explícito de que estão fora do escopo, nunca simulando sucesso funcional.
- **Acessibilidade**: link *Skip to content*, foco visível (`#E89B55`), *focus trap* via Radix Dialog, `aria-live="polite"` para eventos Socket.IO, e skeletons com `prefers-reduced-motion: reduce`.
