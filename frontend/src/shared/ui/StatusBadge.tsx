import type { OrderStatus } from '@passbox/contracts/ws-events';
import { cn } from '@/shared/lib/cn';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type StatusTone } from '@/shared/lib/orderStatus';

const tone: Record<StatusTone, string> = {
  neutral: 'bg-slate-100 text-slate-700',
  info: 'bg-sky-100 text-sky-800',
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-800',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium',
        tone[ORDER_STATUS_TONE[status]],
      )}
    >
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}
