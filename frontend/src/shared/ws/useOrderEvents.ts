import { useEffect, useRef } from 'react';
import type { PassBoxWsOrderEvent } from '@passbox/contracts/ws-events';
import { subscribeOrderEvents } from './bus';

/** Lắng nghe sự kiện của một đơn (hoặc mọi đơn nếu không truyền orderId). Việc làm mới dữ liệu do WsProvider lo. */
export function useOrderEvents(
  orderId: string | undefined,
  onEvent: (e: PassBoxWsOrderEvent) => void,
): void {
  const ref = useRef(onEvent);
  useEffect(() => {
    ref.current = onEvent;
  }, [onEvent]);
  useEffect(
    () =>
      subscribeOrderEvents((e) => {
        if ('orderId' in e && (!orderId || e.orderId === orderId)) ref.current(e);
      }),
    [orderId],
  );
}
