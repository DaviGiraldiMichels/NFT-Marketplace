import { useState } from 'react';
import { toast } from 'sonner';
import type { MockScenario } from '@/api/contracts';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { queryClient } from '@/queries/queryClient';

const SCENARIOS: Array<{ id: MockScenario; label: string; desc: string }> = [
  { id: 'default', label: 'Padrão', desc: 'Comportamento normal com catálogo completo e pagamentos aprovados.' },
  { id: 'empty_catalog', label: 'Catálogo vazio', desc: 'Retorna 0 NFTs para testar estado vazio.' },
  { id: 'slow_network', label: 'Rede lenta (1.4s)', desc: 'Simula latência alta para validar skeletons.' },
  { id: 'out_of_order', label: 'Respostas fora de ordem', desc: 'Requisições ímpares atrasam mais que pares.' },
  { id: 'network_error', label: 'Erro HTTP 503', desc: 'Falha transitória nas requisições REST.' },
  { id: 'session_expired', label: 'Sessão expirada (401)', desc: 'Expira a sessão atual na próxima chamada privada.' },
  { id: 'favorite_fail', label: 'Falha ao favoritar', desc: 'Força erro 500 ao favoritar para testar rollback otimista.' },
  { id: 'price_changed_on_checkout', label: 'Preço alterado no checkout', desc: 'Exige reconfirmação de cotação ao enviar pedido.' },
  { id: 'payment_declined', label: 'Pagamento recusado', desc: 'Simula recusa da transação no checkout.' },
  { id: 'order_timeout_recover', label: 'Timeout + Idempotência', desc: '1º envio dá 504, reenvio recupera o mesmo pedido.' },
];

export function ScenarioPanel() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<MockScenario>(() => window.__MOCK_CONTROL__?.getScenario() ?? 'default');

  const applyScenario = (scenario: MockScenario) => {
    window.__MOCK_CONTROL__?.setScenario(scenario);
    setCurrent(scenario);
    void queryClient.invalidateQueries();
    toast.info(`Cenário MSW ativo: ${scenario}`);
  };

  const handleReset = () => {
    window.__MOCK_CONTROL__?.reset('default');
    setCurrent('default');
    void queryClient.invalidateQueries();
    toast.success('Estado dos mocks restaurado para o padrão');
  };

  const handleEmitPriceUpdate = () => {
    window.__MOCK_CONTROL__?.updateNft({
      nftId: 'emerald-ape-042',
      priceEth: '1.49',
      reason: 'Preço do Emerald Ape #042 atualizado via Socket.IO',
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-8 text-xs">
          Cenários MSW ({current})
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Controle de Cenários MSW & Socket.IO</DialogTitle>
          <DialogDescription>
            Alterne cenários determinísticos de rede, falhas e eventos em tempo real para demonstração e avaliação.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-2">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => applyScenario(s.id)}
              className={`w-full rounded-[6px] border p-3 text-left transition-colors cursor-pointer ${
                current === s.id
                  ? 'border-[#e89b55] bg-[#38220f]'
                  : 'border-[#3f2319] bg-[#1a100c] hover:border-[#d28a4c]'
              }`}
            >
              <div className="text-sm font-bold text-[#f5f1eb]">{s.label}</div>
              <div className="text-xs text-[#cfb28c]">{s.desc}</div>
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#3f2319] pt-4">
          <Button type="button" variant="secondary" size="sm" onClick={handleEmitPriceUpdate}>
            Disparar nft.updated (Socket.IO)
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            Resetar mocks
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
