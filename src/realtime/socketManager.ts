import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import type { NftUpdatedEvent, Order, OrderUpdatedEvent } from '@/api/contracts';
import { queryClient } from '@/queries/queryClient';

class RealtimeSocketManager {
  private socket: Socket | null = null;
  private currentUserId: string | null = null;
  private seenEventIds = new Set<string>();
  private lastVersionByResource = new Map<string, number>();
  private hasConnectedOnce = false;
  private liveListeners = new Set<(message: string) => void>();

  onAnnouncement(cb: (message: string) => void): () => void {
    this.liveListeners.add(cb);
    return () => this.liveListeners.delete(cb);
  }

  private announce(message: string): void {
    for (const cb of this.liveListeners) {
      cb(message);
    }
  }

  connect(userId: string | null): void {
    this.currentUserId = userId;

    if (this.socket) {
      if (this.socket.connected) {
        this.socket.emit('subscribe:session', { userId });
      }
      return;
    }

    const url = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    this.socket = io(url, {
      transports: ['websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
    });

    this.socket.on('connect', () => {
      this.socket?.emit('subscribe:session', { userId: this.currentUserId });
      if (this.hasConnectedOnce) {
        // Reconcile active resources with REST after reconnection
        void queryClient.invalidateQueries({ queryKey: ['nfts'] });
        void queryClient.invalidateQueries({ queryKey: ['nft'] });
        void queryClient.invalidateQueries({ queryKey: ['cart'] });
        if (this.currentUserId) {
          void queryClient.invalidateQueries({ queryKey: ['orders', this.currentUserId] });
          void queryClient.invalidateQueries({ queryKey: ['order'] });
        }
        this.announce('Conexão em tempo real restabelecida. Dados reconciliados.');
      }
      this.hasConnectedOnce = true;
    });

    this.socket.on('nft.updated', (event: NftUpdatedEvent) => {
      this.handleNftUpdated(event);
    });

    this.socket.on('order.updated', (event: OrderUpdatedEvent) => {
      this.handleOrderUpdated(event);
    });
  }

  setUser(userId: string | null): void {
    const prev = this.currentUserId;
    this.currentUserId = userId;
    if (prev !== userId) {
      // Clear order-specific version tracking on user switch
      for (const key of this.lastVersionByResource.keys()) {
        if (key.startsWith('order:')) {
          this.lastVersionByResource.delete(key);
        }
      }
    }
    if (this.socket?.connected) {
      this.socket.emit('subscribe:session', { userId });
    }
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.hasConnectedOnce = false;
  }

  private isDuplicateOrStale(resourceKey: string, eventId: string, version: number): boolean {
    if (this.seenEventIds.has(eventId)) {
      return true;
    }
    const lastVersion = this.lastVersionByResource.get(resourceKey) ?? 0;
    if (version <= lastVersion) {
      return true;
    }
    this.seenEventIds.add(eventId);
    this.lastVersionByResource.set(resourceKey, version);
    return false;
  }

  private handleNftUpdated(event: NftUpdatedEvent): void {
    const resourceKey = `nft:${event.resourceId}`;
    if (this.isDuplicateOrStale(resourceKey, event.eventId, event.version)) {
      return;
    }

    void queryClient.invalidateQueries({ queryKey: ['nfts'] });
    void queryClient.invalidateQueries({ queryKey: ['nft', event.payload.nftId] });
    void queryClient.invalidateQueries({ queryKey: ['cart'] });

    const msg = `${event.payload.reason}: novo preço ${event.payload.priceEth} ETH (estoque: ${event.payload.stock}).`;
    toast.info('Atualização de mercado', { description: msg });
    this.announce(msg);
  }

  private handleOrderUpdated(event: OrderUpdatedEvent): void {
    if (!this.currentUserId || event.userId !== this.currentUserId) {
      return;
    }

    const resourceKey = `order:${event.resourceId}`;
    if (this.isDuplicateOrStale(resourceKey, event.eventId, event.version)) {
      return;
    }

    queryClient.setQueryData<{ order: Order }>(['order', this.currentUserId, event.payload.orderId], (old) => {
      if (!old) return old;
      return {
        order: {
          ...old.order,
          status: event.payload.status,
          transactionHash: event.payload.transactionHash ?? old.order.transactionHash,
          explorerUrl: event.payload.explorerUrl ?? old.order.explorerUrl,
          declineReason: event.payload.declineReason ?? old.order.declineReason,
          version: event.version,
        },
      };
    });

    void queryClient.invalidateQueries({ queryKey: ['orders', this.currentUserId] });
    void queryClient.invalidateQueries({ queryKey: ['order', this.currentUserId, event.payload.orderId] });
    void queryClient.invalidateQueries({ queryKey: ['cart'] });
    void queryClient.invalidateQueries({ queryKey: ['nfts'] });

    if (event.payload.status === 'confirmed') {
      const msg = `Pedido ${event.payload.orderId} confirmado na rede!`;
      toast.success('Compra confirmada', { description: msg });
      this.announce(msg);
    } else if (event.payload.status === 'declined') {
      const msg = event.payload.declineReason ?? `Pedido ${event.payload.orderId} recusado.`;
      toast.error('Pagamento recusado', { description: msg });
      this.announce(msg);
    }
  }
}

export const socketManager = new RealtimeSocketManager();
