import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { Heart, LogOut, Package, ShieldAlert, User as UserIcon, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { useLogout } from '@/queries/useAuth';

export function AccountLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useLogout();

  const handleOutOfScope = (label: string) => {
    toast.info(`${label} fora do escopo`, {
      description: 'Esta seção auxiliar não faz parte da entrega deste desafio.',
    });
  };

  const navItems = [
    { to: '/profile' as const, label: 'Dados do perfil', icon: UserIcon },
    { to: '/wallets' as const, label: 'Carteiras', icon: Wallet },
    { to: '/favorites' as const, label: 'Lista de interesse', icon: Heart },
    { to: '/orders' as const, label: 'Meus pedidos', icon: Package },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-0">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[260px_1fr]">
        <aside className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-4 h-fit">
          <h2 className="mb-4 px-2 text-base font-bold text-[#f5f1eb]">Meu perfil</h2>
          <nav aria-label="Menu da conta" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-sm transition-colors ${
                    active
                      ? 'border-l-2 border-[#e89b55] bg-[#1a100c] font-bold text-[#e89b55]'
                      : 'text-[#cfb28c] hover:bg-[#1a100c]/60 hover:text-[#f5f1eb]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {['Atividade', 'Ofertas', 'Arquivos baixados', 'Suporte'].map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => handleOutOfScope(label)}
                className="flex w-full items-center gap-3 rounded-[6px] px-3 py-2.5 text-left text-sm text-[#9a8268] hover:bg-[#1a100c]/40 hover:text-[#cfb28c] cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}

            <div className="my-2 border-t border-[#3f2319]" />

            <button
              type="button"
              onClick={() => {
                logout.mutate(undefined, {
                  onSuccess: () => {
                    toast.info('Você saiu da conta');
                    void navigate({ to: '/' });
                  },
                });
              }}
              className="flex w-full items-center gap-3 rounded-[6px] px-3 py-2.5 text-left text-sm font-medium text-[#e89b55] hover:bg-[#1a100c] cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Sair</span>
            </button>
          </nav>
        </aside>

        <section className="min-w-0 rounded-[8px] border border-[#3f2319] bg-[#1a100c] p-5 sm:p-8">{children}</section>
      </div>
    </div>
  );
}
