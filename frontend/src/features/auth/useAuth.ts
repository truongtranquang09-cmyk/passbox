import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { clearSession, setSessionFromAuth } from '@/shared/api/session';
import type { LoginForm, RegisterForm } from './schemas';

export function useLogin() {
  return useMutation({
    meta: { silent: true },
    mutationFn: async (body: LoginForm) => unwrap(api.POST('/auth/login', { body })),
    onSuccess: (res) => setSessionFromAuth(res),
  });
}

export function useRegister() {
  return useMutation({
    meta: { silent: true },
    mutationFn: async (body: RegisterForm) => unwrap(api.POST('/auth/register', { body })),
    onSuccess: (res) => setSessionFromAuth(res),
  });
}

export function logout(): void {
  clearSession();
}
