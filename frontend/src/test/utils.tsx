import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { RouterProvider } from 'react-router-dom';
import { createQueryClient } from '@/app/queryClient';
import { createTestRouter } from '@/app/router';
import { ToastProvider } from '@/shared/ui/toast';
import { setSessionFromAuth, type UserProfile } from '@/shared/api/session';

export function fakeUser(over: Partial<UserProfile> = {}): UserProfile {
  return {
    userId: 'USR-1',
    fullName: 'Nguyễn Văn A',
    phone: '0901234567',
    ekycStatus: 'VERIFIED',
    role: 'USER',
    creditScore: 80,
    isActive: true,
    ...over,
  } as UserProfile;
}

export function loginAs(over: Partial<UserProfile> = {}) {
  setSessionFromAuth({
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    tokenType: 'Bearer',
    expiresInSeconds: 900,
    user: fakeUser(over),
  });
}

export function renderApp(path: string) {
  const router = createTestRouter([path]);
  const queryClient = createQueryClient();
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient, ...utils };
}
