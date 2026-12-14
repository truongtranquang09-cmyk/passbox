import { useEffect, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/shared/api/session';
import { useToast } from '@/shared/ui/toast';
import { rememberOrder } from '@/features/orders/store';
import { installWsSimulator, subscribeOrderEvents } from './bus';
import { handleOrderEvent, refreshAfterReconnect } from './handlers';
import { startOrderSocket } from './stomp';

/**
 * Chỉ vai trò USER nhận sự kiện qua WebSocket (theo roles-permissions.md);
 * nhân viên Hub và trọng tài không có kênh này nên phải gọi lại REST.
 */
export function WsProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const isUser = session?.user.role === 'USER';
  const userId = session?.user.userId;

  useEffect(() => {
    if (import.meta.env.VITE_ENABLE_WS_SIMULATOR === 'true') installWsSimulator();
  }, []);

  useEffect(() => {
    return subscribeOrderEvents((e) => {
      // Contract chưa có "đơn của tôi": mọi đơn nhận được qua WS đều được nhớ để hiện ở /orders.
      if (userId && 'orderId' in e) rememberOrder(userId, e.orderId);
      handleOrderEvent(e, { queryClient, notify });
    });
  }, [queryClient, notify, userId]);

  useEffect(() => {
    if (!isUser) return;
    return startOrderSocket({
      onConnect: (isReconnect) => {
        if (isReconnect) refreshAfterReconnect(queryClient);
      },
    });
  }, [isUser, queryClient]);

  return <>{children}</>;
}
