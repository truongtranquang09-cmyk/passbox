import type { PassBoxWsOrderEvent } from '@passbox/contracts/ws-events';

type Listener = (e: PassBoxWsOrderEvent) => void;
const listeners = new Set<Listener>();

export function subscribeOrderEvents(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function publishOrderEvent(e: PassBoxWsOrderEvent): void {
  listeners.forEach((l) => l(e));
}

/** Bộ giả lập sự kiện cho môi trường dev (Prism không có WebSocket). Dùng trong console: window.__passboxEmit(...). */
export function installWsSimulator(): void {
  (window as unknown as { __passboxEmit?: Listener }).__passboxEmit = publishOrderEvent;
}
