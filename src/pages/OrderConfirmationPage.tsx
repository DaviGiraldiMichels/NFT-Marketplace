import { Link, useParams } from '@tanstack/react-router';
import { CheckCircle2, ExternalLink, Loader2, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { formatEthDisplay } from '@/lib/eth';
import { useOrderDetail } from '@/queries/useOrders';

export function OrderConfirmationPage() {
  const { orderId } = useParams({ from: '/orders/$orderId' });
  const { data: order, isLoading, isError, refetch } = useOrderDetail(orderId);
  const [explorerOpen, setExplorerOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[680px] px-4 py-12">
        <Skeleton className="h-[520px] w-full rounded-[10px]" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-[680px] px-4 py-14 text-center">
        <div className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-8 space-y-4">
          <h1 className="text-lg font-bold text-[#f5f1eb]">Pedido não encontrado</h1>
          <p className="text-xs text-[#cfb28c]">Verifique se você está autenticado na conta correta.</p>
          <div className="flex justify-center gap-3">
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
            <Button asChild>
              <Link to="/">Voltar ao início</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (order.status === 'pending') {
    return (
      <div className="mx-auto max-w-[680px] px-4 py-14 text-center">
        <div
          data-testid="order-pending-card"
          className="rounded-[10px] border border-[#3f2319] bg-[#241612] p-10 space-y-4"
        >
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#e89b55]" />
          <h1 className="text-xl font-bold text-[#f5f1eb]">Aguardando confirmação na rede...</h1>
          <p className="text-xs text-[#cfb28c]">
            Pedido <strong className="text-[#f5f1eb]">{order.id}</strong> enviado pela carteira{' '}
            <strong className="text-[#f5f1eb]">{order.walletLabel}</strong>. Você pode recarregar esta página sem
            duplicar a compra.
          </p>
        </div>
      </div>
    );
  }

  if (order.status === 'declined') {
    return (
      <div className="mx-auto max-w-[680px] px-4 py-14 text-center">
        <div
          data-testid="order-declined-card"
          className="rounded-[10px] border border-[#7f1d1d] bg-[#241612] p-10 space-y-4"
        >
          <XCircle className="mx-auto h-10 w-10 text-[#f87171]" />
          <h1 className="text-xl font-bold text-[#f5f1eb]">Pagamento recusado</h1>
          <p className="text-xs text-[#cfb28c]">
            {order.declineReason ?? 'A transação foi recusada pela carteira ou pela rede.'} Seus itens continuam salvos
            no carrinho.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button asChild>
              <Link to="/checkout">Tentar novamente no checkout</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/cart">Voltar ao carrinho</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const formattedDate = new Date(order.createdAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="mx-auto max-w-[640px] px-4 py-10">
      <div
        data-testid="order-confirmed-card"
        className="relative overflow-hidden rounded-[10px] border border-[#3f2319] border-b-4 border-b-[#d28a4c] bg-[#241612] p-6 sm:p-8"
      >
        <div className="text-center space-y-2 pb-6 border-b border-[#3f2319]">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#e89b55]" />
          <h1 className="text-lg font-bold text-[#f5f1eb]">Seus NFTs agora estão na sua carteira</h1>
        </div>

        <dl className="grid grid-cols-2 gap-4 border-b border-[#3f2319] py-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-[#cfb28c]">ID da transação</dt>
            <dd className="mt-1 truncate font-bold text-[#f5f1eb]">{order.transactionHash}</dd>
          </div>
          <div>
            <dt className="text-[#cfb28c]">Data</dt>
            <dd className="mt-1 font-bold text-[#f5f1eb]">{formattedDate}</dd>
          </div>
          <div>
            <dt className="text-[#cfb28c]">Total</dt>
            <dd className="mt-1 font-bold text-[#e89b55]">{formatEthDisplay(order.totalEth)}</dd>
          </div>
          <div>
            <dt className="text-[#cfb28c]">Carteira</dt>
            <dd className="mt-1 truncate font-bold text-[#f5f1eb]">{order.walletLabel}</dd>
          </div>
        </dl>

        <div className="py-5 space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#f5f1eb] border-b border-[#3f2319] pb-2">
            <span>Detalhes da transação</span>
            <span>Subtotal</span>
          </div>

          <div className="space-y-3">
            {order.items.map((item) => (
              <div key={`${item.nftId}-${item.editionId}`} className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={item.imageUrl} alt={item.title} className="h-11 w-11 rounded-[6px] object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#f5f1eb]">{item.title}</p>
                    <p className="text-[#cfb28c]">
                      ID do token: {item.tokenId} · (x {item.quantity})
                    </p>
                  </div>
                </div>
                <span className="font-bold text-[#e89b55] shrink-0">{formatEthDisplay(item.lineTotalEth)}</span>
              </div>
            ))}
          </div>

          <dl className="space-y-1.5 border-t border-[#3f2319] pt-4 text-xs">
            {order.discountEth !== '0.00' && (
              <div className="flex justify-between">
                <dt className="text-[#cfb28c]">Desconto</dt>
                <dd className="text-[#f5f1eb]">(-) {formatEthDisplay(order.discountEth)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[#cfb28c]">Taxa de rede</dt>
              <dd className="text-[#f5f1eb]">{formatEthDisplay(order.networkFeeEth)}</dd>
            </div>
            <div className="flex justify-between text-sm pt-1">
              <dt className="font-bold text-[#f5f1eb]">Total</dt>
              <dd className="font-bold text-[#e89b55]">{formatEthDisplay(order.totalEth)}</dd>
            </div>
          </dl>
        </div>

        <div className="border-t border-[#3f2319] pt-5 text-center space-y-4">
          <p className="text-xs leading-5 text-[#cfb28c]">
            Transação confirmada na {order.network.toUpperCase()}. A propriedade foi transferida para sua carteira
            conectada e registrada na rede.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button type="button" onClick={() => setExplorerOpen(true)}>
              Ver no Etherscan <ExternalLink className="h-4 w-4" />
            </Button>
            <Button asChild variant="outline">
              <Link to="/">Voltar ao catálogo</Link>
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={explorerOpen} onOpenChange={setExplorerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Explorador Simulado (Etherscan)</DialogTitle>
            <DialogDescription>
              Registro simulado da transação confirmada no ambiente de mocks da Kurio.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-3 space-y-2 rounded-[6px] border border-[#3f2319] bg-[#140d0a] p-4 text-xs">
            <p>
              <strong className="text-[#f5f1eb]">Hash:</strong>{' '}
              <span className="text-[#e89b55]">{order.transactionHash}</span>
            </p>
            <p>
              <strong className="text-[#f5f1eb]">Rede:</strong> {order.network.toUpperCase()}
            </p>
            <p>
              <strong className="text-[#f5f1eb]">Destinatário:</strong> {order.walletAddress}
            </p>
            <p>
              <strong className="text-[#f5f1eb]">Valor liquidado:</strong> {formatEthDisplay(order.totalEth)}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
