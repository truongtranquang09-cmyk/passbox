import { NavLink, Outlet, Route, Routes, Link } from 'react-router-dom';
import { RequireKyc, RequireRole } from '@/features/auth/guards';
import { useSession } from '@/shared/api/session';
import { cn } from '@/shared/lib/cn';
import { AccountMenu } from '@/shared/ui/AccountMenu';
import { ListingDetailPage } from '@/features/listings/ListingDetailPage';
import { ListingFormPage } from '@/features/listings/ListingFormPage';
import { SearchPage } from '@/features/listings/SearchPage';
import { SellPage } from '@/features/listings/SellPage';
import { CheckoutPage } from '@/features/orders/CheckoutPage';
import { DisputePage } from '@/features/disputes/DisputePage';
import { ReviewPage } from '@/features/reviews/ReviewPage';
import { SwapPage } from '@/features/swap/SwapPage';
import { WantedFormPage, WantedPage } from '@/features/wanted/WantedPages';
import { OrderPage } from '@/features/orders/OrderPage';
import { OrdersPage } from '@/features/orders/OrdersPage';
import { OffersPage } from '@/features/offers/OffersPage';
import { useMyOffers } from '@/features/offers/hooks';
import { KycPage } from '@/features/kyc/KycPage';
import { MePage } from '@/features/profile/MePage';
import { WalletPage } from '@/features/wallet/WalletPage';

const NAV = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/sell', label: 'Đăng bán' },
  { to: '/wallet', label: 'Ví' },
  { to: '/orders', label: 'Đơn hàng' },
  { to: '/offers', label: 'Đề xuất' },
  { to: '/me', label: 'Tôi' },
] as const;

/** Số đề xuất đang chờ chính người dùng phản hồi, gộp cả hai vai trò và bỏ trùng theo offerId. */
function usePendingOfferCount(): number {
  const session = useSession();
  const buyer = useMyOffers('BUYER', undefined, { enabled: !!session });
  const seller = useMyOffers('SELLER', undefined, { enabled: !!session });
  if (!session) return 0;
  const userId = session.user.userId;
  return new Set(
    [...(buyer.data?.items ?? []), ...(seller.data?.items ?? [])]
      .filter((o) => o.status === 'PENDING' && o.responderId === userId)
      .map((o) => o.offerId),
  ).size;
}

function KycBanner() {
  const session = useSession();
  if (!session || session.user.role !== 'USER' || session.user.ekycStatus === 'VERIFIED')
    return null;
  return (
    <div role="status" className="bg-amber-50 px-4 py-2 text-sm text-amber-900">
      Bạn chưa xác thực eKYC nên chưa thể đăng tin, đặt hàng, nạp hoặc rút tiền.{' '}
      <Link to="/kyc" className="font-medium underline">
        Xác thực ngay
      </Link>
    </div>
  );
}

function UserLayout() {
  const pendingOffers = usePendingOfferCount();
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col bg-white">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4">
        <Link to="/" className="py-3 text-lg font-bold text-emerald-700">
          PassBox
        </Link>
        <AccountMenu />
      </header>
      <KycBanner />
      <main className="flex-1 pb-20">
        <Outlet />
      </main>
      <nav
        aria-label="Điều hướng chính"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto flex max-w-2xl">
          {NAV.map((n) => (
            <li key={n.to} className="flex-1">
              <NavLink
                to={n.to}
                end={'end' in n ? n.end : false}
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-14 items-center justify-center text-xs font-medium',
                    isActive ? 'text-emerald-700' : 'text-slate-500',
                  )
                }
              >
                {n.label}
                {n.to === '/offers' && pendingOffers > 0 && (
                  <span
                    aria-label={`${pendingOffers} đề xuất chờ phản hồi`}
                    className="absolute top-2 right-1/2 translate-x-5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white"
                  >
                    {pendingOffers}
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function Component() {
  return (
    <Routes>
      <Route element={<UserLayout />}>
        {/* Công khai: khách chưa đăng nhập vẫn xem được tin đăng. */}
        <Route index element={<SearchPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="listings/:id" element={<ListingDetailPage />} />

        <Route element={<RequireRole roles={['USER']} />}>
          <Route path="kyc" element={<KycPage />} />
          <Route path="me" element={<MePage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="offers" element={<OffersPage />} />
          <Route path="orders/:id" element={<OrderPage />} />
          <Route path="orders/:id/dispute" element={<DisputePage />} />
          <Route path="orders/:id/review" element={<ReviewPage />} />
          <Route element={<RequireKyc />}>
            <Route path="wallet" element={<WalletPage />} />
            <Route path="sell" element={<SellPage />} />
            <Route path="sell/new" element={<ListingFormPage />} />
            <Route path="sell/:id/edit" element={<ListingFormPage />} />
            <Route path="checkout/:offerId" element={<CheckoutPage />} />
            <Route path="wanted" element={<WantedPage />} />
            <Route path="wanted/new" element={<WantedFormPage />} />
            <Route path="swap" element={<SwapPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
