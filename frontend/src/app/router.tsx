import {
  createBrowserRouter,
  createMemoryRouter,
  Outlet,
  useNavigate,
  type RouteObject,
} from 'react-router-dom';
import { useEffect } from 'react';
import { LoginPage, RegisterPage } from '@/features/auth/AuthPages';
import { setGlobalErrorHandler } from '@/shared/api/errorBridge';
import { useApiErrorHandler } from '@/shared/api/useApiErrorHandler';
import { LoadingState } from '@/shared/ui/States';
import { WsProvider } from '@/shared/ws/provider';

function RootLayout() {
  const handle = useApiErrorHandler();
  useNavigate(); // bảo đảm nằm trong router
  useEffect(() => {
    setGlobalErrorHandler(handle);
    return () => setGlobalErrorHandler(null);
  }, [handle]);
  return (
    <WsProvider>
      <Outlet />
    </WsProvider>
  );
}

function NotFound() {
  return <p className="p-6 text-center text-slate-600">Không tìm thấy trang.</p>;
}

/** Mỗi cổng tải lười theo route; người dùng thường không tải mã của /hub và /admin. */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    hydrateFallbackElement: <LoadingState />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/hub/*', lazy: () => import('@/portals/hub/HubPortal') },
      { path: '/admin/*', lazy: () => import('@/portals/admin/AdminPortal') },
      { path: '/*', lazy: () => import('@/portals/user/UserPortal') },
      { path: '*', element: <NotFound /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
export const createTestRouter = (initialEntries: string[]) =>
  createMemoryRouter(routes, { initialEntries });
