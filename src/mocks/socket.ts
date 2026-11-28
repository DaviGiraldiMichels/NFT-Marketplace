import { ws } from 'msw';
import { toSocketIo } from '@mswjs/socket.io-binding';
import type { NftUpdatedEvent, OrderUpdatedEvent } from '@/api/contracts';

type SocketClientHandle = ReturnType<typeof toSocketIo>['client'];

const activeClients = new Set<SocketClientHandle>();

const socketApi = ws.link('*');

export const socketHandlers = [
  socketApi.addEventListener('connection', (connection) => {
    const { client } = toSocketIo(connection);
    activeClients.add(client);

    client.on('subscribe:session', (_event, data) => {
      client.emit('session:subscribed', { ok: true, userId: (data as { userId?: string })?.userId ?? null });
    });

    connection.client.addEventListener('close', () => {
      activeClients.delete(client);
    });
  }),
];

export function emitNftUpdated(event: NftUpdatedEvent): void {
  for (const client of activeClients) {
    try {
      client.emit('nft.updated', event);
    } catch {
      activeClients.delete(client);
    }
  }
}

export function emitOrderUpdated(event: OrderUpdatedEvent): void {
  for (const client of activeClients) {
    try {
      client.emit('order.updated', event);
    } catch {
      activeClients.delete(client);
    }
  }
}

export function disconnectAllMockSockets(): void {
  activeClients.clear();
}
