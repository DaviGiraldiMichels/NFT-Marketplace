import { QueryClientProvider } from '@tanstack/react-query';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  redirect,
} from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { z } from 'zod';
import { apiClient, getStoredToken, onSessionExpired } from '@/api/client';
import type { SessionResponse } from '@/api/contracts';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { Button } from '@/components/ui/button';
import { FavoritesPage, OrdersPage } from '@/pages/AccountExtraPages';
import { LoginPage, RegisterPage } from '@/pages/AuthPages';
import { CartPage } from '@/pages/CartPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { HomePage } from '@/pages/HomePage';
import { NftDetailPage } from '@/pages/NftDetailPage';
import { OrderConfirmationPage } from '@/pages/OrderConfirmationPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { WalletsPage } from '@/pages/WalletsPage';
import { clearPrivateUserCache, queryClient } from '@/queries/queryClient';
import { SESSION_QUERY_KEY, useSession } from '@/queries/useAuth';
import { socketManager } from '@/realtime/socketManager';

function RootComponent() {
  const { data: session } = useSession();
  const [liveMessage, setLiveMessage] = useState('');

  useEffect(() => {
    socketManager.connect(session?.user?.id ?? null);
    return () => {
      socketManager.disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    socketManager.setUser(session?.user?.id ?? null);
  }, [session?.user?.id]);

  useEffect(() => {
    return socketManager.onAnnouncement((msg) => {
      setLiveMessage(msg);
    });
  }, []);

  useEffect(() => {
    return onSessionExpired(() => {
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
      clearPrivateUserCache();
      socketManager.setUser(null);
      toast.error('Sessão expirada', { description: 'Faça login novamente para continuar.' });
      const currentPath = window.location.pathname + window.location.search;
      if (!currentPath.startsWith('/login') && !currentPath.startsWith('/register')) {
        void router.navigate({ to: '/login', search: { redirect: currentPath } });
      }
    });
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#140d0a] text-[#f5f1eb]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[6px] focus:bg-[#d28a4c] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#140d0a]"
      >
        Ir para o conteúdo principal
      </a>
      <Header />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
      <div aria-live="polite" className="sr-only">
        {liveMessage}
      </div>
      <Toaster theme="dark" position="bottom-right" mobileOffset={{ bottom: 76 }} richColors />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <div className="rounded-[10px] border border-[#3f2319] bg-[#241612] p-8 space-y-4">
        <h1 className="text-2xl font-bold text-[#e89b55]">404</h1>
        <p className="text-sm font-bold text-[#f5f1eb]">Página não encontrada</p>
        <p className="text-xs text-[#cfb28c]">A rota acessada não existe no marketplace KURIO.</p>
        <Button asChild>
          <Link to="/">Voltar para o início</Link>
        </Button>
      </div>
    </div>
  );
}

async function requireAuth(locationHref: string) {
  const token = getStoredToken();
  if (!token) {
    throw redirect({ to: '/login', search: { redirect: locationHref } });
  }
  try {
    const session = await queryClient.ensureQueryData({
      queryKey: SESSION_QUERY_KEY,
      queryFn: async () => {
        const { data } = await apiClient.get<SessionResponse>('/auth/session');
        return data;
      },
    });
    if (!session?.user) {
      throw redirect({ to: '/login', search: { redirect: locationHref } });
    }
  } catch {
    throw redirect({ to: '/login', search: { redirect: locationHref } });
  }
}

const homeSearchSchema = z.object({
  q: z.string().optional(),
  tab: z.enum(['all', 'new', 'trending']).optional().catch('all'),
  category: z.string().optional(),
  network: z.string().optional(),
  minPrice: z.string().optional(),
  maxPrice: z.string().optional(),
  inStockOnly: z.boolean().optional(),
  sort: z.enum(['recent', 'price_asc', 'price_desc', 'popular']).optional().catch('recent'),
  page: z.coerce.number().int().positive().optional().catch(1),
});

const authSearchSchema = z.object({
  redirect: z.string().optional(),
});

const rootRoute = createRootRoute({
  component: () => (
    <QueryClientProvider client={queryClient}>
      <RootComponent />
    </QueryClientProvider>
  ),
  notFoundComponent: NotFoundPage,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search) => homeSearchSchema.parse(search),
  component: HomePage,
});

const nftDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/nfts/$nftId',
  component: NftDetailPage,
});

const cartRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cart',
  component: CartPage,
});

const checkoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/checkout',
  beforeLoad: async ({ location }) => {
    await requireAuth(location.href);
  },
  component: CheckoutPage,
});

const orderConfirmationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/orders/$orderId',
  beforeLoad: async ({ location }) => {
    await requireAuth(location.href);
  },
  component: OrderConfirmationPage,
});

const ordersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/orders',
  beforeLoad: async ({ location }) => {
    await requireAuth(location.href);
  },
  component: OrdersPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: (search) => authSearchSchema.parse(search),
  component: LoginPage,
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  validateSearch: (search) => authSearchSchema.parse(search),
  component: RegisterPage,
});

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile',
  beforeLoad: async ({ location }) => {
    await requireAuth(location.href);
  },
  component: ProfilePage,
});

const walletsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/wallets',
  beforeLoad: async ({ location }) => {
    await requireAuth(location.href);
  },
  component: WalletsPage,
});

const favoritesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/favorites',
  beforeLoad: async ({ location }) => {
    await requireAuth(location.href);
  },
  component: FavoritesPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  nftDetailRoute,
  cartRoute,
  checkoutRoute,
  orderConfirmationRoute,
  ordersRoute,
  loginRoute,
  registerRoute,
  profileRoute,
  walletsRoute,
  favoritesRoute,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
