import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { formatVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/Dialog';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/States';
import { useToast } from '@/shared/ui/toast';
import { type Listing } from './constants';
import { useCloseListing, useMyListings } from './hooks';
import { ListingStatusBadge } from './ListingCard';

/** Tin của tôi: đọc từ GET /users/me/listings; tin đang có đơn xử lý (RESERVED) không sửa hay đóng được. */
export function SellPage() {
  const listings = useMyListings();
  const { notify } = useToast();
  const close = useCloseListing();
  const [closing, setClosing] = useState<Listing | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  const items = listings.data?.items ?? [];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Tin của tôi</h1>
        <Link
          to="/sell/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white"
        >
          Đăng tin mới
        </Link>
      </div>

      {listings.isPending ? (
        <LoadingState />
      ) : listings.isError ? (
        <ErrorState error={listings.error} onRetry={() => void listings.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Bạn chưa đăng tin nào"
          description="Tin bạn đăng sẽ hiện ở đây và trong kết quả tìm kiếm."
        />
      ) : (
        <ul aria-label="Tin của tôi" className="flex flex-col gap-3">
          {items.map((l) => {
            const editable = l.status === 'OPEN'; // chưa có đơn đang xử lý
            return (
              <li
                key={l.listingId}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/listings/${l.listingId}`} className="font-medium text-slate-900">
                    {l.title}
                  </Link>
                  <ListingStatusBadge status={l.status} />
                </div>
                <p className="font-semibold text-emerald-700 tabular-nums">{formatVnd(l.price)}</p>
                {l.status === 'RESERVED' && (
                  <p className="text-xs text-amber-800">
                    Đang có đơn xử lý nên chưa sửa hoặc đóng được.
                  </p>
                )}
                <div className="flex gap-2">
                  {editable ? (
                    <Link
                      to={`/sell/${l.listingId}/edit`}
                      className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm"
                    >
                      Sửa
                    </Link>
                  ) : (
                    <Button variant="secondary" disabled>
                      Sửa
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    disabled={!editable}
                    onClick={() => {
                      setCloseError(null);
                      setClosing(l);
                    }}
                  >
                    Đóng tin
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={closing !== null}
        onOpenChange={(o) => !o && setClosing(null)}
        title="Đóng tin đăng?"
        description={closeError ?? 'Tin sẽ không còn hiện trong tìm kiếm. Bạn không mở lại được.'}
        confirmLabel="Đóng tin"
        danger
        loading={close.isPending}
        onConfirm={() => {
          if (!closing) return;
          close.mutate(closing.listingId, {
            onSuccess: () => {
              notify('Đã đóng tin.', 'success');
              setClosing(null);
            },
            onError: (e) =>
              setCloseError(e instanceof ApiError ? e.userMessage : 'Không đóng được tin.'),
          });
        }}
      />
    </div>
  );
}
