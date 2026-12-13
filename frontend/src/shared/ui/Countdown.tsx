import { cn } from '@/shared/lib/cn';
import { useCountdown } from '@/shared/lib/countdown';

interface CountdownProps {
  deadline: string | null | undefined;
  /** Gọi đúng một lần khi hết giờ, thường để gọi lại API. */
  onExpire?: () => void;
  label?: string;
  /** Dưới ngưỡng này (mili giây) đổi sang màu cảnh báo. */
  warnBelowMs?: number;
  className?: string;
}

export function Countdown({
  deadline,
  onExpire,
  label,
  warnBelowMs = 5 * 60_000,
  className,
}: CountdownProps) {
  const { label: text, remainingMs, expired } = useCountdown(deadline, onExpire);
  if (!deadline) return null;
  return (
    <div
      role="timer"
      aria-live="off"
      className={cn(
        'inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium tabular-nums',
        expired
          ? 'bg-slate-100 text-slate-500'
          : remainingMs < warnBelowMs
            ? 'bg-amber-100 text-amber-800'
            : 'bg-emerald-50 text-emerald-800',
        className,
      )}
    >
      {label && <span className="font-normal">{label}</span>}
      <span>{expired ? 'Đã hết hạn' : text}</span>
    </div>
  );
}
