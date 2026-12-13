/**
 * Đồng hồ máy chủ. Chênh lệch giữa đồng hồ thiết bị và máy chủ được học từ header `Date`
 * của mỗi phản hồi API, để đếm ngược không bị sai khi đồng hồ người dùng lệch.
 */
let offsetMs = 0;

export function updateServerClock(dateHeader: string | null, receivedAt = Date.now()): void {
  if (!dateHeader) return;
  const server = Date.parse(dateHeader);
  if (Number.isNaN(server)) return;
  offsetMs = server - receivedAt;
}

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function getClockOffset(): number {
  return offsetMs;
}

/** Chỉ dùng trong test. */
export function resetServerClock(): void {
  offsetMs = 0;
}
