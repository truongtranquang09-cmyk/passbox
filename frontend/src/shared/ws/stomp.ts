import { Client } from '@stomp/stompjs';
import { WS_USER_ORDERS_DESTINATION } from '@passbox/contracts/ws-events';
import { getSession } from '@/shared/api/session';
import { refreshAccessToken } from '@/shared/api/client';
import { isOrderEvent } from './events';
import { publishOrderEvent } from './bus';

/** `VITE_WS_URL` có thể là đường dẫn tương đối (`/ws/orders`) khi nginx cùng origin: đổi thành ws(s):// theo trang hiện tại. */
export function resolveWsUrl(raw: string, loc: Pick<Location, 'protocol' | 'host'>): string {
  if (!raw.startsWith('/')) return raw;
  return `${loc.protocol === 'https:' ? 'wss:' : 'ws:'}//${loc.host}${raw}`;
}

export const WS_URL = resolveWsUrl(
  import.meta.env.VITE_WS_URL ?? 'ws://localhost:8080/ws/orders',
  typeof window === 'undefined' ? { protocol: 'http:', host: 'localhost' } : window.location,
);

export interface OrderSocketOptions {
  onConnect?: (isReconnect: boolean) => void;
  onDisconnect?: () => void;
  url?: string;
}

/** Nối STOMP /ws/orders (CONNECT kèm JWT), nhận sự kiện ở /user/queue/orders, tự nối lại. */
export function startOrderSocket(opts: OrderSocketOptions = {}): () => void {
  let connectedBefore = false;
  const client = new Client({
    brokerURL: opts.url ?? WS_URL,
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    beforeConnect: () => {
      // Token luôn lấy mới nhất vì access token chỉ sống 15 phút.
      const s = getSession();
      client.connectHeaders = s ? { Authorization: `Bearer ${s.accessToken}` } : {};
    },
    onConnect: () => {
      client.subscribe(WS_USER_ORDERS_DESTINATION, (msg) => {
        try {
          const body: unknown = JSON.parse(msg.body);
          if (isOrderEvent(body)) publishOrderEvent(body);
        } catch {
          /* bỏ qua gói tin không phải JSON */
        }
      });
      opts.onConnect?.(connectedBefore);
      connectedBefore = true;
    },
    onStompError: () => {
      // Thường do token hết hạn: làm mới rồi để reconnectDelay tự nối lại.
      void refreshAccessToken();
    },
    onWebSocketClose: () => opts.onDisconnect?.(),
  });
  client.activate();
  return () => {
    void client.deactivate();
  };
}
