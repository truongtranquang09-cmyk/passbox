import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { ApiError } from '@/shared/api/errors';
import { formatVnd, parseVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { Input } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast';
import { useWithdraw } from './hooks';
import { makeWithdrawSchema, type WithdrawForm } from './schemas';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableBalance: number;
}

export function WithdrawDialog({ open, onOpenChange, availableBalance }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Rút tiền về ngân hàng"
      description={`Số dư khả dụng: ${formatVnd(availableBalance)}. Tiền đang tạm giữ không rút được.`}
    >
      <WithdrawFlow availableBalance={availableBalance} onClose={() => onOpenChange(false)} />
    </Dialog>
  );
}

function WithdrawFlow({
  availableBalance,
  onClose,
}: {
  availableBalance: number;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const withdraw = useWithdraw();
  const schema = useMemo(() => makeWithdrawSchema(availableBalance), [availableBalance]);
  const form = useForm<WithdrawForm>({
    resolver: zodResolver(schema),
    defaultValues: { amount: '', bankCode: '', bankAccountNumber: '', bankAccountName: '' },
  });

  const apiError = withdraw.error instanceof ApiError ? withdraw.error : null;
  const fieldErrors = apiError?.fieldErrors ?? {};

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((v) =>
        withdraw.mutate(
          {
            amount: parseVnd(v.amount),
            bankCode: v.bankCode.trim().toUpperCase(),
            bankAccountNumber: v.bankAccountNumber.trim(),
            bankAccountName: v.bankAccountName.trim(),
          },
          {
            onSuccess: () => {
              notify(`Đã gửi yêu cầu rút ${formatVnd(parseVnd(v.amount))}.`, 'success');
              onClose();
            },
          },
        ),
      )}
    >
      <Input
        label="Số tiền rút (₫)"
        inputMode="numeric"
        autoComplete="off"
        hint="Tối thiểu 10.000 ₫"
        error={form.formState.errors.amount?.message ?? fieldErrors.amount}
        {...form.register('amount')}
      />
      <Input
        label="Mã ngân hàng"
        autoComplete="off"
        hint="Ví dụ: VCB, TCB, MB"
        error={form.formState.errors.bankCode?.message ?? fieldErrors.bankCode}
        {...form.register('bankCode')}
      />
      <Input
        label="Số tài khoản"
        inputMode="numeric"
        autoComplete="off"
        error={form.formState.errors.bankAccountNumber?.message ?? fieldErrors.bankAccountNumber}
        {...form.register('bankAccountNumber')}
      />
      <Input
        label="Tên chủ tài khoản"
        autoComplete="off"
        error={form.formState.errors.bankAccountName?.message ?? fieldErrors.bankAccountName}
        {...form.register('bankAccountName')}
      />
      {apiError && Object.keys(fieldErrors).length === 0 && (
        <p role="alert" className="text-sm text-red-600">
          {apiError.userMessage}
        </p>
      )}
      <Button type="submit" loading={withdraw.isPending}>
        Xác nhận rút tiền
      </Button>
    </form>
  );
}
