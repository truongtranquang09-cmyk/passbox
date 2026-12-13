import { useSyncExternalStore } from 'react';
import type { components } from '@passbox/contracts/api-types';

export type UserProfile = components['schemas']['UserProfile'];
export type AuthResponse = components['schemas']['AuthResponse'];
export type Role = UserProfile['role'];

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
}

const KEY = 'passbox.session';
const listeners = new Set<() => void>();
let current: Session | null = load();

function load(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function getSession(): Session | null {
  return current;
}

export function setSessionFromAuth(res: AuthResponse): void {
  current = { accessToken: res.accessToken, refreshToken: res.refreshToken, user: res.user };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* bộ nhớ đầy hoặc bị chặn: vẫn giữ phiên trong bộ nhớ */
  }
  emit();
}

/** Cập nhật hồ sơ (ví dụ sau POST /kyc/verify) mà không đổi token. */
export function updateUser(user: UserProfile): void {
  if (!current) return;
  current = { ...current, user };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* bỏ qua */
  }
  emit();
}

export function clearSession(): void {
  current = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* bỏ qua */
  }
  emit();
}

export function subscribeSession(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useSession(): Session | null {
  return useSyncExternalStore(subscribeSession, getSession, getSession);
}
