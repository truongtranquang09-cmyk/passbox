import { useEffect, useRef, useState } from 'react';
import { serverNow } from './clock';
import { formatDuration } from './time';

export interface CountdownState {
  remainingMs: number;
  expired: boolean;
  label: string;
}

/**
 * Đếm ngược tới một mốc hạn do server gửi (ISO 8601). Bù lệch đồng hồ theo header Date.
 * Khi hết giờ chỉ gọi `onExpire` đúng một lần để component gọi lại API; không tự đổi trạng thái.
 */
export function useCountdown(
  deadlineISO: string | null | undefined,
  onExpire?: () => void,
): CountdownState {
  const deadline = deadlineISO ? Date.parse(deadlineISO) : Number.NaN;
  const valid = !Number.isNaN(deadline);
  const [now, setNow] = useState(() => serverNow());
  const firedFor = useRef<number | null>(null);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!valid) return;
    const id = window.setInterval(() => setNow(serverNow()), 1000);
    return () => window.clearInterval(id);
  }, [valid, deadline]);

  const remainingMs = valid ? Math.max(0, deadline - now) : 0;
  const expired = valid && remainingMs === 0;

  useEffect(() => {
    if (expired && firedFor.current !== deadline) {
      firedFor.current = deadline;
      onExpireRef.current?.();
    }
  }, [expired, deadline]);

  return { remainingMs, expired, label: formatDuration(remainingMs) };
}
