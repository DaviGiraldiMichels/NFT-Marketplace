import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScenarioPanel } from '@/components/layout/ScenarioPanel';

export function Footer() {
  const [newsletterEmail, setNewsletterEmail] = useState('');

  const handleOutOfScope = (label: string) => {
    toast.info(`${label} fora do escopo`, {
      description: 'Página institucional/suporte não incluída no escopo do desafio.',
    });
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast.info('Inscrição simulada fora do escopo', {
      description: 'Alertas de lançamento editoriais não fazem parte da entrega.',
    });
    setNewsletterEmail('');
  };

  return (
    <footer className="mt-20 border-t border-[#3f2319] bg-[#1a100c] pb-20 md:pb-8">
      <div className="mx-auto max-w-[1200px] px-4 py-12 lg:px-0">
        <div className="grid grid-cols-1 gap-8 border-b border-[#3f2319] pb-10 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#d28a4c] text-lg font-bold text-[#140d0a]">
              W
            </div>
            <h3 className="text-base font-bold text-[#f5f1eb]">Segurança da carteira</h3>
            <p className="text-xs leading-5 text-[#cfb28c]">
              Proteja sua carteira e colecione arte digital verificada com confiança.
            </p>
          </div>
          <div className="space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#d28a4c] text-lg font-bold text-[#140d0a]">
              C
            </div>
            <h3 className="text-base font-bold text-[#f5f1eb]">Criadores em destaque</h3>
            <p className="text-xs leading-5 text-[#cfb28c]">
              Conheça artistas, estúdios e comunidades que moldam a cultura digital na rede.
            </p>
          </div>
          <div className="space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#d28a4c] text-lg font-bold text-[#140d0a]">
              D
            </div>
            <h3 className="text-base font-bold text-[#f5f1eb]">Alertas de lançamentos</h3>
            <p className="text-xs leading-5 text-[#cfb28c]">
              Receba calendários de cunhagem, novidades de listas de acesso e análises do mercado.
            </p>
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#f5f1eb]">Antecipe-se ao próximo lançamento</h3>
            <form onSubmit={handleNewsletterSubmit} className="flex gap-2">
              <Input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="digite seu e-mail..."
                aria-label="E-mail para alertas"
                className="h-9 text-xs"
              />
              <Button type="submit" size="sm" className="h-9 shrink-0">
                Enviar
              </Button>
            </form>
            <p className="text-[11px] leading-4 text-[#cfb28c]">
              Receba lançamentos selecionados, histórias de criadores e novidades do mercado.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-b border-[#3f2319] bg-[#241612]/60 px-4 py-4 text-xs text-[#cfb28c] sm:flex-row sm:items-center sm:justify-between">
          <span className="font-bold tracking-[1.4px] text-[#f5f1eb]">KURIO</span>
          <span>Feito para colecionadores, criadores e cultura</span>
          <span>contato@email.com</span>
          <span>+55 11 4002 8922</span>
        </div>

        <div className="grid grid-cols-2 gap-8 py-10 md:grid-cols-4">
          <div className="space-y-2.5 text-xs">
            <h4 className="text-sm font-bold text-[#f5f1eb]">Meu perfil</h4>
            <ul className="space-y-2 text-[#cfb28c]">
              <li>
                <Link to="/profile" className="hover:text-[#e89b55]">
                  Meu perfil
                </Link>
              </li>
              <li>
                <Link to="/wallets" className="hover:text-[#e89b55]">
                  Carteiras
                </Link>
              </li>
              <li>
                <Link to="/favorites" className="hover:text-[#e89b55]">
                  Lista de interesse
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-[#e89b55]">
                  Meus pedidos
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <h4 className="text-sm font-bold text-[#f5f1eb]">Central de ajuda</h4>
            <ul className="space-y-2 text-[#cfb28c]">
              {['Central de ajuda', 'Como comprar NFTs', 'Carteira e segurança', 'Política do mercado'].map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => handleOutOfScope(item)}
                    className="hover:text-[#e89b55] cursor-pointer"
                  >
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <h4 className="text-sm font-bold text-[#f5f1eb]">Coleções</h4>
            <ul className="space-y-2 text-[#cfb28c]">
              {[
                { key: 'arte-digital', label: 'Arte digital' },
                { key: 'fotografia', label: 'Fotografia' },
                { key: 'musica', label: 'Música' },
                { key: 'arte-3d', label: 'Arte 3D' },
                { key: 'utilidade', label: 'Utilidade' },
              ].map((cat) => (
                <li key={cat.key}>
                  <Link to="/" search={{ category: cat.key, page: 1 }} className="hover:text-[#e89b55]">
                    {cat.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <h4 className="mb-2 text-sm font-bold text-[#f5f1eb]">Carteiras compatíveis</h4>
              <div className="inline-flex flex-wrap gap-2 rounded-[6px] border border-[#3f2319] bg-[#241612] px-3 py-2 text-[10px] font-bold tracking-wider text-[#cfb28c]">
                <span>METAMASK</span>
                <span>•</span>
                <span>WALLETCONNECT</span>
                <span>•</span>
                <span>COINBASE</span>
              </div>
            </div>
            <ScenarioPanel />
          </div>
        </div>

        <p className="text-center text-xs text-[#9a8268]">© 2026 Kurio. Propriedade digital para todos.</p>
      </div>
    </footer>
  );
}
