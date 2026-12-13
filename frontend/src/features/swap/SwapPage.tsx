import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, unwrap } from '@/shared/api/client';
import { ApiError } from '@/shared/api/errors';
import { formatVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Field';
import { Note } from '@/features/orders/OrderBlocks';

/**
 * UC09 trao đổi bù trừ (Could). Contract mới có POST /swaps, chưa có bước phản hồi, thanh toán hay trạng thái đơn;
 * nên đây chỉ là màn khung gửi đề nghị, không tự thiết kế luồng tiền.
 */
export function SwapPage() {
  const [params] = useSearchParams();
  const [offered, setOffered] = useState('');
  const [target, setTarget] = useState(params.get('target') ?? '');
  const [topUp, setTopUp] = useState('0');
  const send = useMutation({
    meta: { silent: true },
    mutationFn: () =>
      unwrap(
        api.POST('/swaps', {
          body: {
            offeredListingId: offered.trim(),
            targetListingId: target.trim(),
            topUpAmount: Number(topUp || 0),
          },
        }),
      ),
  });
  const ok = offered.trim() !== '' && target.trim() !== '' && offered.trim() !== target.trim();
  const e =
    send.error instanceof ApiError
      ? send.error.userMessage
      : send.error
        ? 'Có lỗi xảy ra, vui lòng thử lại.'
        : null;

  return (
    <form
      aria-label="Đề nghị trao đổi"
      className="flex flex-col gap-4 p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (ok) send.mutate();
      }}
    >
      <h1 className="text-xl font-semibold">Trao đổi bù trừ</h1>
      <Note tone="warn">
        <p>
          Tính năng thử nghiệm. Hiện chỉ gửi được đề nghị; chưa có bước người kia phản hồi, bù tiền
          hay giao nhận qua hệ thống. Chưa có tiền nào được khóa hay chuyển.
        </p>
      </Note>
      <Input
        label="Mã tin của bạn (món đưa ra)"
        value={offered}
        onChange={(ev) => setOffered(ev.target.value)}
      />
      <Input
        label="Mã tin muốn đổi lấy"
        value={target}
        onChange={(ev) => setTarget(ev.target.value)}
      />
      <Input
        label="Tiền bù thêm (VNĐ)"
        inputMode="numeric"
        value={topUp}
        onChange={(ev) => setTopUp(ev.target.value.replace(/\D/g, ''))}
      />
      {offered.trim() !== '' && offered.trim() === target.trim() && (
        <p role="alert" className="text-sm text-red-700">
          Hai tin phải khác nhau.
        </p>
      )}
      {e && (
        <p role="alert" className="text-sm text-red-700">
          {e}
        </p>
      )}
      {send.data && (
        <Note tone="info">
          <p>
            Đã gửi đề nghị <b>{send.data.swapId}</b> (đang chờ, bù{' '}
            {formatVnd(send.data.topUpAmount)}).
          </p>
        </Note>
      )}
      <Button type="submit" disabled={!ok} loading={send.isPending}>
        Gửi đề nghị
      </Button>
    </form>
  );
}
