import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { updateServerClock } from './clock';
import { useCountdown } from './countdown';
import { formatDuration } from './time';

describe('formatDuration', () => {
  it('định dạng mm:ss và hh:mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(-5000)).toBe('00:00');
    expect(formatDuration(65_000)).toBe('01:05');
    expect(formatDuration(3_661_000)).toBe('01:01:01');
  });
});

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T05:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('đếm ngược tới mốc hạn của server', () => {
    const { result } = renderHook(() => useCountdown('2026-01-01T05:15:00Z'));
    expect(result.current.label).toBe('15:00');
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current.label).toBe('14:00');
    expect(result.current.expired).toBe(false);
  });

  it('bù lệch đồng hồ theo header Date của server', () => {
    // Máy người dùng chậm 2 phút so với server.
    updateServerClock('Thu, 01 Jan 2026 05:02:00 GMT', Date.now());
    const { result } = renderHook(() => useCountdown('2026-01-01T05:15:00Z'));
    expect(result.current.label).toBe('13:00');
  });

  it('gọi onExpire đúng một lần khi hết giờ và không tự đổi gì khác', () => {
    const onExpire = vi.fn();
    const { result } = renderHook(() => useCountdown('2026-01-01T05:00:03Z', onExpire));
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current.expired).toBe(true);
    expect(result.current.label).toBe('00:00');
    act(() => vi.advanceTimersByTime(5000));
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('không lỗi khi chưa có mốc hạn', () => {
    const { result } = renderHook(() => useCountdown(undefined));
    expect(result.current.expired).toBe(false);
    expect(result.current.label).toBe('00:00');
  });
});
