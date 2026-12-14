import { useEffect, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/shared/api/session';
import { useToast } from '@/shared/ui/toast';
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

  useEffect(() => {
    if (import.meta.env.VITE_ENABLE_WS_SIMULATOR === 'true') installWsSimulator();
  }, []);

  useEffect(() => {
    return subscribeOrderEvents((e) => handleOrderEvent(e, { queryClient, notify }));
  }, [queryClient, notify]);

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
