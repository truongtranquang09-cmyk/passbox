import { useEffect, useState } from 'react';
import { refreshAccessToken } from '@/shared/api/client';
import { useSession } from '@/shared/api/session';
import { formatDateTime } from '@/shared/lib/time';
import { formatVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/States';
import { CreditScoreCard } from '@/features/profile/CreditScoreCard';
import { TRANSACTIONS_PAGE_SIZE } from './constants';
import { useWallet, useWalletTransactions } from './hooks';
import { TX_DIRECTION, TX_TYPE_LABEL } from './labels';
import { TopupDialog } from './TopupDialog';
import { WithdrawDialog } from './WithdrawDialog';

/** Ví dùng chung cho người dùng và đối tác; chỉ USER mới được nạp tiền (POST /wallet/topups). */
export function WalletPage() {
  const session = useSession();
  const wallet = useWallet();
  const [page, setPage] = useState(0);
  const txs = useWalletTransactions(page);
  const [topupOpen, setTopupOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  // Không có GET hồ sơ: làm mới token để lấy creditScore mới nhất từ AuthResponse.user.
  useEffect(() => {
    void refreshAccessToken();
  }, []);

  if (!session) return null;
  const canTopup = session.user.role === 'USER';

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Ví PassBox</h1>

      {wallet.isPending ? (
        <LoadingState />
      ) : wallet.isError ? (
        <ErrorState error={wallet.error} onRetry={() => void wallet.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <BalanceCard
              label="Khả dụng"
              value={wallet.data.availableBalance}
              hint="Dùng để thanh toán và rút"
              tone="text-emerald-700"
            />
            <BalanceCard
              label="Tạm giữ"
              value={wallet.data.holdingBalance}
              hint="Tiền ký quỹ đang chờ giải ngân"
              tone="text-amber-700"
            />
          </div>
          <div className="flex gap-2">
            {canTopup && (
              <Button className="flex-1" onClick={() => setTopupOpen(true)}>
                Nạp tiền
              </Button>
            )}
            <Button variant="secondary" className="flex-1" onClick={() => setWithdrawOpen(true)}>
              Rút tiền
            </Button>
          </div>
          {canTopup && <TopupDialog open={topupOpen} onOpenChange={setTopupOpen} />}
          <WithdrawDialog
            open={withdrawOpen}
            onOpenChange={setWithdrawOpen}
            availableBalance={wallet.data.availableBalance}
          />
        </>
      )}

      <CreditScoreCard score={session.user.creditScore} />

      <section aria-label="Lịch sử giao dịch" className="flex flex-col gap-2">
        <h2 className="font-semibold">Lịch sử giao dịch</h2>
        {txs.isPending ? (
          <LoadingState />
        ) : txs.isError ? (
          <ErrorState error={txs.error} onRetry={() => void txs.refetch()} />
        ) : txs.data.items.length === 0 ? (
          <EmptyState
            title="Chưa có giao dịch nào"
            description="Giao dịch nạp, rút và ký quỹ sẽ hiện ở đây."
          />
        ) : (
          <>
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {txs.data.items.map((t) => {
                const d = TX_DIRECTION[t.direction];
                return (
                  <li key={t.txId} className="flex items-center justify-between gap-3 px-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{TX_TYPE_LABEL[t.type]}</p>
                      <p className="truncate text-xs text-slate-500">
                        {formatDateTime(t.createdAt)} · {t.ref}
                      </p>
                      {t.note && <p className="truncate text-xs text-slate-500">{t.note}</p>}
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-semibold tabular-nums ${d.tone}`}>
                        {d.sign}
                        {formatVnd(t.amount)}
                      </p>
                      <p className="text-xs text-slate-500">{d.note}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <nav aria-label="Phân trang" className="flex items-center justify-between">
              <Button
                variant="secondary"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Trước
              </Button>
              <span className="text-sm text-slate-600">
                Trang {txs.data.page + 1}/{Math.max(1, txs.data.totalPages)} ·{' '}
                {txs.data.totalElements} giao dịch
              </span>
              <Button
                variant="secondary"
                disabled={page + 1 >= txs.data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </Button>
            </nav>
            <p className="sr-only">Mỗi trang {TRANSACTIONS_PAGE_SIZE} giao dịch</p>
          </>
        )}
      </section>
    </div>
  );
}

function BalanceCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  tone: string;
}) {
  return (
    <section
      aria-label={`Số dư ${label.toLowerCase()}`}
      className="rounded-xl border border-slate-200 bg-white p-3"
    >
      <p className="text-sm text-slate-600">{label}</p>
      <p className={`text-xl font-bold tabular-nums ${tone}`}>{formatVnd(value)}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </section>
  );
}
