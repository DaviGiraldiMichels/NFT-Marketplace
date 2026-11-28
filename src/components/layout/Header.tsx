import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { Heart, LogIn, LogOut, Search, ShoppingCart, User as UserIcon, Wallet } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AuthModal } from '@/components/auth/AuthModal';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useLogout, useSession } from '@/queries/useAuth';
import { useCart } from '@/queries/useCart';

export function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: session } = useSession();
  const { data: cart } = useCart();
  const logout = useLogout();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const cartCount = Array.isArray(cart?.items) ? cart.items.reduce((acc, item) => acc + item.quantity, 0) : 0;
  const isMarketFlow =
    location.pathname.startsWith('/nfts') ||
    location.pathname.startsWith('/cart') ||
    location.pathname.startsWith('/checkout') ||
    location.pathname.startsWith('/orders');

  const isHome = location.pathname === '/';

  const handleOutOfScope = () => {
    // Seção fora do escopo do desafio: não executa ação simulada nem exibe toast
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    void navigate({
      to: '/',
      search: (prev) => ({ ...prev, q: searchTerm.trim() || undefined, page: 1 }),
    });
  };

  return (
    <header className="w-full border-b border-[#3f2319] bg-[#140d0a]/95 backdrop-blur-xs sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 lg:px-0">
        <Link
          to="/"
          className="text-sm font-bold tracking-[1.4px] text-[#f5f1eb] hover:text-[#e89b55] transition-colors"
        >
          KURIO
        </Link>

        <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-10">
          <Link
            to="/"
            className={`relative py-5 text-base transition-colors ${
              isHome && !isMarketFlow ? 'font-bold text-[#e89b55]' : 'font-normal text-[#f5f1eb] hover:text-[#e89b55]'
            }`}
          >
            Início
            {isHome && !isMarketFlow && (
              <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#e89b55]" aria-hidden="true" />
            )}
          </Link>
          <Link
            to="/"
            search={{ tab: 'all', page: 1 }}
            hash="catalogo"
            onClick={() => {
              document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className={`relative py-5 text-base transition-colors ${
              isMarketFlow ? 'font-bold text-[#e89b55]' : 'font-normal text-[#f5f1eb] hover:text-[#e89b55]'
            }`}
          >
            Mercado
            {isMarketFlow && (
              <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#e89b55]" aria-hidden="true" />
            )}
          </Link>
          <button
            type="button"
            title="Fora do escopo do desafio"
            onClick={handleOutOfScope}
            className="py-5 text-base font-normal text-[#f5f1eb] hover:text-[#e89b55] transition-colors cursor-pointer"
          >
            Criadores
          </button>
          <button
            type="button"
            title="Fora do escopo do desafio"
            onClick={handleOutOfScope}
            className="py-5 text-base font-normal text-[#f5f1eb] hover:text-[#e89b55] transition-colors cursor-pointer"
          >
            Aprenda
          </button>
        </nav>

        <div className="flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            aria-label="Buscar NFTs"
            onClick={() => setSearchOpen(true)}
            className="p-1.5 text-[#f5f1eb] hover:text-[#e89b55] transition-colors cursor-pointer"
          >
            <Search className="h-5 w-5" />
          </button>

          <Link
            to="/cart"
            aria-label={`Carrinho com ${cartCount} itens`}
            className="relative p-1.5 text-[#f5f1eb] hover:text-[#e89b55] transition-colors"
          >
            <ShoppingCart className="h-5 w-5" />
            <span
              data-testid="header-cart-badge"
              className="absolute -right-1 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d28a4c] px-1 text-[10px] font-bold text-[#140d0a]"
            >
              {cartCount}
            </span>
          </Link>

          {session?.user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/favorites"
                aria-label="Favoritos"
                className="hidden sm:inline-flex p-1.5 text-[#cfb28c] hover:text-[#e89b55] transition-colors"
              >
                <Heart className="h-5 w-5" />
              </Link>
              <Link
                to="/wallets"
                aria-label="Carteiras"
                className="hidden sm:inline-flex p-1.5 text-[#cfb28c] hover:text-[#e89b55] transition-colors"
              >
                <Wallet className="h-5 w-5" />
              </Link>
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-[6px] border border-[#3f2319] bg-[#241612] px-3 py-1.5 text-sm font-medium text-[#f5f1eb] hover:border-[#d28a4c] transition-colors"
              >
                <UserIcon className="h-4 w-4 text-[#e89b55]" />
                <span className="max-w-[100px] truncate">{session.user.name.split(' ')[0]}</span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Sair da conta"
                onClick={() => {
                  logout.mutate(undefined, {
                    onSuccess: () => {
                      toast.info('Sessão encerrada');
                      void navigate({ to: '/' });
                    },
                  });
                }}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button type="button" size="sm" onClick={() => setAuthModalOpen(true)} className="h-9 px-4 text-sm font-bold">
              <LogIn className="h-4 w-4" />
              Entrar
            </Button>
          )}
        </div>
      </div>

      <AuthModal open={authModalOpen} onOpenChange={setAuthModalOpen} initialMode="login" />

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buscar no catálogo</DialogTitle>
            <DialogDescription>Pesquise por nome do NFT, criador, coleção ou token ID.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSearchSubmit} className="mt-4 flex gap-2">
            <Input
              autoFocus
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Ex.: Emerald Ape, Nova Sato, #0042..."
              aria-label="Termo de busca"
            />
            <Button type="submit">Buscar</Button>
          </form>
        </DialogContent>
      </Dialog>
    </header>
  );
}
