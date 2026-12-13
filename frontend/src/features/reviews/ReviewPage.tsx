import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, unwrap } from '@/shared/api/client';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { Button } from '@/shared/ui/Button';
import { Textarea } from '@/shared/ui/Field';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { createUserStore } from '@/shared/lib/userStore';
import { useOrder } from '@/features/orders/hooks';
import { Note } from '@/features/orders/OrderBlocks';
import { roleOf } from '@/features/orders/panelMap';

/** Contract chưa có endpoint đọc đánh giá: nhớ các đơn đã đánh giá trên thiết bị để không hiện lại biểu mẫu. */
const reviewed = createUserStore<string[]>('passbox.reviewed', []);

function useCreateReview(orderId: string) {
  return useMutation({
    meta: { silent: true },
    mutationFn: (v: { stars: number; comment: string }) =>
      unwrap(
        api.POST('/orders/{id}/reviews', {
          params: { path: { id: orderId } },
          body: { stars: v.stars, ...(v.comment.trim() ? { comment: v.comment.trim() } : {}) },
        }),
      ),
  });
}

function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Số sao" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} sao`}
          onClick={() => onChange(n)}
          className={`min-h-11 min-w-11 rounded-lg text-2xl ${n <= value ? 'text-amber-500' : 'text-slate-300'}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

/** /orders/:id/review (UC21): đánh giá hai chiều sau khi đơn COMPLETED. */
export function ReviewPage() {
  const { id = '' } = useParams();
  const session = useSession();
  const userId = session?.user.userId ?? '';
  const order = useOrder(id);
  const done = reviewed.useStore(userId).includes(id);
  const create = useCreateReview(id);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const o = order.data;
  const role = o ? roleOf(o, userId) : null;
  const err = create.error instanceof ApiError ? create.error.userMessage : null;

  let body: React.ReactNode;
  if (order.isPending) body = <LoadingState />;
  else if (order.isError)
    body = <ErrorState error={order.error} onRetry={() => void order.refetch()} />;
  else if (!o || !role)
    body = <Note tone="error">Bạn không phải người mua hay người bán của đơn này.</Note>;
  else if (o.status !== 'COMPLETED')
    body = <Note tone="info">Chỉ đánh giá được khi đơn đã hoàn tất.</Note>;
  else if (done || create.isSuccess) {
    body = (
      <Note tone="info">
        <p>Cảm ơn bạn đã đánh giá {role === 'BUYER' ? 'người bán' : 'người mua'}.</p>
      </Note>
    );
  } else {
    body = (
      <form
        aria-label="Đánh giá"
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (stars < 1) return;
          create.mutate(
            { stars, comment },
            { onSuccess: () => reviewed.write(userId, [...reviewed.read(userId), id]) },
          );
        }}
      >
        <p className="text-sm text-slate-600">
          Đánh giá {role === 'BUYER' ? 'người bán' : 'người mua'} của đơn {o.orderId}. Nhận xét hiển
          thị công khai.
        </p>
        <Stars value={stars} onChange={setStars} />
        <Textarea
          label="Nhận xét (không bắt buộc)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        {err && (
          <p role="alert" className="text-sm text-red-700">
            {err}
          </p>
        )}
        <Button type="submit" disabled={stars < 1} loading={create.isPending}>
          Gửi đánh giá
        </Button>
        <p className="text-xs text-slate-500">
          Hệ thống chưa có API đọc đánh giá nên chưa hiển thị đánh giá trên hồ sơ người bán.
        </p>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <Link to={`/orders/${id}`} className="min-h-11 py-2 text-sm text-slate-600 underline">
        ← Về đơn hàng
      </Link>
      <h1 className="text-xl font-semibold">Đánh giá giao dịch</h1>
      {body}
    </div>
  );
}
