import { useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, unwrap } from '@/shared/api/client';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { formatVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/Dialog';
import { EmptyState } from '@/shared/ui/States';
import { useToast } from '@/shared/ui/toast';
import { type Listing } from './constants';
import { listingKeys, useCloseListing } from './hooks';
import { ListingStatusBadge } from './ListingCard';
import { forgetListing, useMyListingIds } from './myListings';

/** Tin của tôi: danh sách lấy từ các listingId lưu cục bộ, mỗi tin đọc lại bằng GET /listings/{id}. */
export function SellPage() {
  const session = useSession();
  const userId = session?.user.userId ?? '';
  const ids = useMyListingIds(userId);
  const { notify } = useToast();
  const close = useCloseListing();
  const [closing, setClosing] = useState<Listing | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);

  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: listingKeys.detail(id),
      queryFn: () => unwrap(api.GET('/listings/{id}', { params: { path: { id } } })),
      meta: { silent: true },
    })),
  });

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

      {ids.length === 0 ? (
        <EmptyState
          title="Bạn chưa đăng tin nào"
          description="Tin đăng ở thiết bị này sẽ hiện ở đây."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {ids.map((id, i) => {
            const r = results[i];
            if (!r || r.isPending) {
              return (
                <li
                  key={id}
                  className="h-20 animate-pulse rounded-xl bg-slate-100"
                  aria-busy="true"
                />
              );
            }
            if (r.isError) {
              const gone = r.error instanceof ApiError && r.error.code === 'NOT_FOUND';
              return (
                <li
                  key={id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm"
                >
                  <span className="text-slate-600">
                    {gone ? 'Tin không còn tồn tại.' : 'Không tải được tin.'}
                  </span>
                  {gone ? (
                    <Button variant="secondary" onClick={() => forgetListing(userId, id)}>
                      Gỡ khỏi danh sách
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={() => void r.refetch()}>
                      Thử lại
                    </Button>
                  )}
                </li>
              );
            }
            const l = r.data;
            const editable = l.status === 'OPEN'; // chưa có đơn đang xử lý
            return (
              <li
                key={id}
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
