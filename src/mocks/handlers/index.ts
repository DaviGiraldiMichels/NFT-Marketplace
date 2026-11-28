import { accountHandlers } from '@/mocks/handlers/account';
import { authHandlers } from '@/mocks/handlers/auth';
import { cartHandlers } from '@/mocks/handlers/cart';
import { controlHandlers } from '@/mocks/handlers/control';
import { nftHandlers } from '@/mocks/handlers/nfts';
import { orderHandlers } from '@/mocks/handlers/orders';
import { socketHandlers } from '@/mocks/socket';

export const handlers = [
  ...authHandlers,
  ...nftHandlers,
  ...cartHandlers,
  ...accountHandlers,
  ...orderHandlers,
  ...controlHandlers,
  ...socketHandlers,
];
