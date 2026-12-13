import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ApiError } from '@/shared/api/errors';
import { getIntentKey, releaseKey } from '@/shared/lib/idempotency';
import { formatVnd, parseVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { Countdown } from '@/shared/ui/Countdown';
import { Dialog } from '@/shared/ui/Dialog';
import { Input } from '@/shared/ui/Field';
import { QrDisplay } from '@/shared/ui/QrDisplay';
import { useToast } from '@/shared/ui/toast';
import { TOPUP_POLL_MS, TOPUP_PRESETS_VND } from './constants';
import { useCreateTopup, useWallet } from './hooks';
import { topupSchema, type TopupForm } from './schemas';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TopupDialog({ open, onOpenChange }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Nạp tiền vào ví"
      description="Quét mã VietQR bằng ứng dụng ngân hàng."
    >
      <TopupFlow onClose={() => onOpenChange(false)} />
    </Dialog>
  );
}

interface Pending {
  amount: number;
  qrContent: string | null;
  expiresAt: string | null;
  /** Số dư khả dụng lúc tạo lệnh, để nhận biết tiền đã về. */
  baseline: number;
  intent: string;
}

/** Chỉ được gắn khi hộp thoại mở, nên mỗi lần mở là một luồng sạch. */
function TopupFlow({ onClose }: { onClose: () => void }) {
  const { notify } = useToast();
  const create = useCreateTopup();
  const [pending, setPending] = useState<Pending | null>(null);
  const [expired, setExpired] = useState(false);
  const wallet = useWallet(pending && !expired ? TOPUP_POLL_MS : false);
  const form = useForm<TopupForm>({
    resolver: zodResolver(topupSchema),
    defaultValues: { amount: '' },
  });

  // Suy ra từ dữ liệu: số dư đã tăng đủ số tiền nạp thì coi như đã nạp xong.
  const paid =
    pending !== null &&
    wallet.data !== undefined &&
    wallet.data.availableBalance >= pending.baseline + pending.amount;

  const paidIntent = paid ? pending.intent : null;
  const paidAmount = paid ? pending.amount : 0;
  useEffect(() => {
    if (paidIntent === null) return;
    releaseKey(paidIntent);
    notify(`Đã nạp ${formatVnd(paidAmount)} vào ví.`, 'success');
  }, [paidIntent, paidAmount, notify]);

  const apiError = create.error instanceof ApiError ? create.error : null;

  if (paid && pending) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p role="status" className="text-lg font-semibold text-emerald-700">
          Nạp thành công {formatVnd(pending.amount)}
        </p>
        <Button onClick={onClose}>Đóng</Button>
      </div>
    );
  }

  if (pending) {
    const gone = expired || !pending.qrContent;
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="text-sm text-slate-600">Số tiền nạp</p>
        <p className="text-2xl font-bold tabular-nums">{formatVnd(pending.amount)}</p>
        {pending.qrContent && !expired ? (
          <>
            <QrDisplay value={pending.qrContent} caption="Quét mã bằng ứng dụng ngân hàng" />
            <Countdown
              deadline={pending.expiresAt}
              label="Mã hết hạn sau"
              onExpire={() => {
                releaseKey(pending.intent);
                setExpired(true);
              }}
            />
            <p className="text-xs text-slate-500">
              Số dư sẽ tự cập nhật khi ngân hàng báo đã nhận tiền.
            </p>
          </>
        ) : (
          <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            {expired
              ? 'Mã QR đã hết hạn. Nếu bạn đã chuyển tiền, số dư sẽ cập nhật sau khi hệ thống đối soát.'
              : 'Không nhận được mã QR. Vui lòng thử lại.'}
          </p>
        )}
        <div className="flex gap-2">
          {gone && (
            <Button
              onClick={() => {
                releaseKey(pending.intent);
                setPending(null);
                setExpired(false);
                create.reset();
              }}
            >
              Tạo mã mới
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((v) => {
        const amount = parseVnd(v.amount);
        // Cùng số tiền, cùng ý định: bấm đúp hay thử lại sau lỗi mạng dùng lại một khóa nên chỉ tạo một lệnh nạp.
        const intent = `topup:${amount}`;
        const baseline = wallet.data?.availableBalance ?? 0;
        create.mutate(
          { amount, idempotencyKey: getIntentKey(intent) },
          {
            onSuccess: (res) =>
              setPending({
                amount: res.amount,
                qrContent: res.qrContent ?? null,
                expiresAt: res.expiresAt ?? null,
                baseline,
                intent,
              }),
          },
        );
      })}
    >
      <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn nhanh số tiền">
        {TOPUP_PRESETS_VND.map((p) => (
          <Button
            key={p}
            variant="secondary"
            onClick={() => form.setValue('amount', String(p), { shouldValidate: true })}
          >
            {formatVnd(p)}
          </Button>
        ))}
      </div>
      <Input
        label="Số tiền nạp (₫)"
        inputMode="numeric"
        autoComplete="off"
        hint="Tối thiểu 10.000 ₫"
        error={form.formState.errors.amount?.message}
        {...form.register('amount')}
      />
      {apiError && (
        <p role="alert" className="text-sm text-red-600">
          {apiError.userMessage}
        </p>
      )}
      <Button type="submit" loading={create.isPending}>
        Tạo mã QR
      </Button>
    </form>
  );
}
