import { useSyncExternalStore } from 'react';

export interface LatLng {
  lat: number;
  lng: number;
}

/** Điểm mặc định để hiển thị bản đồ khi chưa có vị trí người dùng (khu vực Hà Nội). Không dùng để tìm kiếm. */
export const DEFAULT_MAP_CENTER: LatLng = { lat: 21.0054, lng: 105.8433 };

export type LocationSource = 'gps' | 'manual';
export type LocationStatus = 'idle' | 'locating' | 'denied' | 'unavailable';

export interface LocationState {
  pos: LatLng | null;
  source: LocationSource | null;
  status: LocationStatus;
}

const KEY = 'passbox.location';
const listeners = new Set<() => void>();

function load(): LocationState {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as { pos: LatLng; source: LocationSource };
      if (Number.isFinite(p.pos?.lat) && Number.isFinite(p.pos?.lng)) {
        return { pos: p.pos, source: p.source, status: 'idle' };
      }
    }
  } catch {
    /* bỏ qua: dùng trạng thái rỗng */
  }
  return { pos: null, source: null, status: 'idle' };
}

let state: LocationState = load();

function set(next: LocationState) {
  state = next;
  if (next.pos && next.source) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ pos: next.pos, source: next.source }));
    } catch {
      /* bộ nhớ bị chặn: giữ trong bộ nhớ */
    }
  }
  listeners.forEach((l) => l());
}

export function getLocationState(): LocationState {
  return state;
}

export function setManualLocation(pos: LatLng): void {
  set({ pos, source: 'manual', status: 'idle' });
}

export function resetLocation(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* bỏ qua */
  }
  state = { pos: null, source: null, status: 'idle' };
  listeners.forEach((l) => l());
}

/** Xin vị trí hiện tại; bị từ chối hoặc không hỗ trợ thì giao diện chuyển sang chọn điểm trên bản đồ. */
/** `onFound` giúp biểu mẫu có điểm riêng (không dùng vị trí chung) nhận được kết quả GPS. */
export function requestGeolocation(onFound?: (pos: LatLng) => void): void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    set({ ...state, status: 'unavailable' });
    return;
  }
  set({ ...state, status: 'locating' });
  navigator.geolocation.getCurrentPosition(
    (p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      set({ pos, source: 'gps', status: 'idle' });
      onFound?.(pos);
    },
    (err) => set({ ...state, status: err.code === 1 ? 'denied' : 'unavailable' }),
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
  );
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useLocationState(): LocationState {
  return useSyncExternalStore(subscribe, getLocationState, getLocationState);
}

/** Khoảng cách hiển thị từ mét; server trả `distanceMeters` nên không tự tính lại. */
export function formatDistance(meters: number | null | undefined): string | null {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return null;
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}
