import { Link, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { RequireKyc, RequireRole } from '@/features/auth/guards';
import { CheckInPage } from '@/features/hub/CheckInPage';
import { IncidentFormPage, IncidentsPage } from '@/features/hub/IncidentsPage';
import { PickupPage } from '@/features/hub/PickupPage';
import { ReturnsPage } from '@/features/hub/ReturnsPage';
import { ScanPage } from '@/features/hub/ScanPage';
import { ApplyPage } from '@/features/partner/ApplyPage';
import { PartnerHomePage } from '@/features/partner/PartnerHomePage';
import { PartnerStaffPage } from '@/features/staff/StaffPages';
import { KycPage } from '@/features/kyc/KycPage';
import { WalletPage } from '@/features/wallet/WalletPage';
import { cn } from '@/shared/lib/cn';
import { AccountMenu } from '@/shared/ui/AccountMenu';

const STAFF_NAV = [
  { to: '/hub', label: 'Quét mã', end: true },
  { to: '/hub/pickup', label: 'Giao khách' },
  { to: '/hub/returns', label: 'Trả hàng' },
  { to: '/hub/incidents', label: 'Sự cố' },
] as const;

function HubLayout({ nav }: { nav: ReadonlyArray<{ to: string; label: string; end?: boolean }> }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col bg-white">
      <header className="flex items-center justify-between border-b border-slate-200 px-4">
        <Link to="/hub" className="py-3 text-lg font-bold text-sky-700">
          PassBox Hub
        </Link>
        <AccountMenu />
      </header>
      <nav aria-label="Điều hướng Hub" className="no-print border-b border-slate-200">
        <ul className="flex overflow-x-auto">
          {nav.map((n) => (
            <li key={n.to}>
              <NavLink
                to={n.to}
                end={n.end ?? false}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-12 items-center px-4 text-sm font-medium whitespace-nowrap',
                    isActive ? 'border-b-2 border-sky-600 text-sky-700' : 'text-slate-600',
                  )
                }
              >
                {n.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}

const PARTNER_NAV = [
  { to: '/hub/partner', label: 'Hồ sơ Trạm', end: true },
  { to: '/hub/partner/staff', label: 'Nhân viên' },
  { to: '/hub/partner/wallet', label: 'Ví đối tác' },
] as const;

export function Component() {
  return (
    <Routes>
      <Route element={<RequireRole roles={['HUB_STAFF']} />}>
        <Route element={<HubLayout nav={STAFF_NAV} />}>
          <Route index element={<ScanPage />} />
          <Route path="check-in/:orderId" element={<CheckInPage />} />
          <Route path="pickup" element={<PickupPage />} />
          <Route path="returns" element={<ReturnsPage />} />
          <Route path="incidents" element={<IncidentsPage />} />
          <Route path="incidents/:orderId" element={<IncidentFormPage />} />
        </Route>
      </Route>
      <Route path="partner" element={<RequireRole roles={['PARTNER']} />}>
        <Route element={<HubLayout nav={PARTNER_NAV} />}>
          <Route index element={<PartnerHomePage />} />
          <Route path="apply" element={<ApplyPage />} />
          <Route path="staff" element={<PartnerStaffPage />} />
          <Route path="kyc" element={<KycPage />} />
          <Route element={<RequireKyc />}>
            <Route path="wallet" element={<WalletPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
