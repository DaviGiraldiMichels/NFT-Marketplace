# Relatório de Auditoria Lighthouse

Auditorias executadas com `npm run audit:lighthouse` (`scripts/lighthouse-audit.mjs`) contra o build de produção (`vite preview --port 4173`) com o cenário `default` dos mocks MSW ativos.

- **Data:** 2026-11-27
- **Ambiente:** Node `v24.20.0`, Lighthouse `12.5.1`, Chromium headless, Windows
- **Execuções:** 3 medições por página e perfil (mediana reportada abaixo)

## Resultados (Mediana de 3 execuções)

| Página / Perfil | Performance (Meta ≥ 90) | Accessibility (Meta ≥ 95) | Best Practices (Meta ≥ 95) | SEO (Meta ≥ 90) | LCP (ms) | CLS | TBT (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Início (Mobile) | 80 | **95** ✅ | **96** ✅ | **92** ✅ | 3064 | 0.000 | 375 |
| Início (Desktop) | 59 | **97** ✅ | **96** ✅ | **92** ✅ | 3037 | 0.0123 | 233 |
| Detalhe do NFT (Mobile) | 65 | **100** ✅ | **96** ✅ | **92** ✅ | 3406 | 0.000 | 823 |
| Detalhe do NFT (Desktop) | 53 | **100** ✅ | **96** ✅ | **92** ✅ | 3266 | 0.1146 | 276 |

## Análise das Causas (Performance)

1. **LCP (3.0s – 3.4s):** A aplicação aguarda `await startMocks()` (registro e ativação do Service Worker do MSW em `src/main.tsx`) antes de montar a árvore React, garantindo que nenhuma requisição inicial escape da camada de mocks. Somado ao `delay(120)` intencional nos handlers REST e ao carregamento da fonte `Roboto Mono`, o primeiro frame útil com dados ocorre após ~3s no throttling simulado do Lighthouse.
2. **TBT (233ms – 823ms):** O runtime do MSW (`msw/browser`, `@mswjs/interceptors` e `@mswjs/socket.io-binding`) é incluído no bundle de demonstração conforme exigido pelo enunciado, elevando o tempo de parse/avaliação de JavaScript na inicialização.
3. **CLS (0.000 em mobile; 0.1146 em detail desktop):** Ocorrência de pequeno deslocamento vertical na página de detalhe desktop quando a lista de relacionados e abas são renderizadas após a resposta assíncrona do MSW.

Os relatórios completos em HTML e JSON de cada página e perfil estão versionados nesta pasta (`home-mobile.report.*`, `home-desktop.report.*`, `detail-mobile.report.*`, `detail-desktop.report.*` e `summary.json`).
