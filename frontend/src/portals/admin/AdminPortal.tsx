import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { RequireRole } from '@/features/auth/guards';
import { useSession } from '@/shared/api/session';
import { cn } from '@/shared/lib/cn';
import { AccountMenu } from '@/shared/ui/AccountMenu';
import { DisputeDetailPage } from '@/features/admin/DisputeDetailPage';
import { DisputeQueuePage } from '@/features/admin/DisputeQueuePage';
import { HubApplicationsPage } from '@/features/admin/HubApplicationsPage';
import { ArbitratorsPage } from '@/features/staff/StaffPages';
import { PoliciesPage } from '@/features/admin/PoliciesPage';

function AdminLayout() {
  const session = useSession();
  const isAdmin = session?.user.role === 'ADMIN';
  // Chỉ ADMIN thấy các mục cấu hình; /admin/disputes mở cho cả ADMIN và ARBITRATOR (D-15).
  const nav = [
    { to: '/admin/disputes', label: 'Tranh chấp' },
    ...(isAdmin
      ? [
          { to: '/admin/hub-applications', label: 'Duyệt Hub' },
          { to: '/admin/policies', label: 'Chính sách phí' },
          { to: '/admin/arbitrators', label: 'Trọng tài' },
        ]
      : []),
  ];
  return (
    <div className="flex min-h-dvh bg-slate-50">
      <aside className="no-print hidden w-56 shrink-0 border-r border-slate-200 bg-white md:block">
        <p className="p-4 text-lg font-bold text-slate-800">PassBox Admin</p>
        <nav aria-label="Điều hướng quản trị" className="flex flex-col">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                cn(
                  'min-h-11 px-4 py-2.5 text-sm font-medium',
                  isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600',
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4">
          <nav
            aria-label="Điều hướng quản trị (di động)"
            className="flex gap-3 overflow-x-auto md:hidden"
          >
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} className="min-h-11 py-3 text-sm whitespace-nowrap">
                {n.label}
              </NavLink>
            ))}
          </nav>
          <span className="hidden md:block" />
          <AccountMenu />
        </header>
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function Component() {
  return (
    <Routes>
      <Route element={<RequireRole roles={['ADMIN', 'ARBITRATOR']} />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/disputes" replace />} />
          <Route path="disputes" element={<DisputeQueuePage />} />
          <Route path="disputes/:id" element={<DisputeDetailPage />} />
          <Route element={<RequireRole roles={['ADMIN']} />}>
            <Route path="hub-applications" element={<HubApplicationsPage />} />
            <Route path="policies" element={<PoliciesPage />} />
            <Route path="arbitrators" element={<ArbitratorsPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
