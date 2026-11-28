import { Link, useLocation } from '@tanstack/react-router';
import { Heart, Home, ScanLine, ShoppingCart, User } from 'lucide-react';
import { useCart } from '@/queries/useCart';

export function MobileBottomNav() {
  const location = useLocation();
  const { data: cart } = useCart();
  const cartCount = Array.isArray(cart?.items) ? cart.items.reduce((acc, item) => acc + item.quantity, 0) : 0;

  return (
    <nav
      aria-label="Navegação mobile"
      className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-[#3f2319] bg-[#241612]/95 px-2 backdrop-blur-xs md:hidden"
    >
      <Link
        to="/"
        aria-label="Início"
        className={`flex flex-col items-center p-2 ${location.pathname === '/' ? 'text-[#e89b55]' : 'text-[#cfb28c]'}`}
      >
        <Home className="h-5 w-5" />
      </Link>
      <Link
        to="/favorites"
        aria-label="Favoritos"
        className={`flex flex-col items-center p-2 ${
          location.pathname === '/favorites' ? 'text-[#e89b55]' : 'text-[#cfb28c]'
        }`}
      >
        <Heart className="h-5 w-5" />
      </Link>
      <Link
        to="/"
        search={{ tab: 'trending', page: 1 }}
        aria-label="Explorar em alta"
        className="-mt-6 flex h-12 w-12 items-center justify-center rounded-full border-4 border-[#140d0a] bg-[#d28a4c] text-[#140d0a] shadow-lg"
      >
        <ScanLine className="h-5 w-5" />
      </Link>
      <Link
        to="/cart"
        aria-label={`Carrinho (${cartCount})`}
        className={`relative flex flex-col items-center p-2 ${
          location.pathname === '/cart' ? 'text-[#e89b55]' : 'text-[#cfb28c]'
        }`}
      >
        <ShoppingCart className="h-5 w-5" />
        {cartCount > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d28a4c] px-1 text-[10px] font-bold text-[#140d0a]">
            {cartCount}
          </span>
        )}
      </Link>
      <Link
        to="/profile"
        aria-label="Perfil"
        className={`flex flex-col items-center p-2 ${
          location.pathname === '/profile' || location.pathname === '/wallets' ? 'text-[#e89b55]' : 'text-[#cfb28c]'
        }`}
      >
        <User className="h-5 w-5" />
      </Link>
    </nav>
  );
}
