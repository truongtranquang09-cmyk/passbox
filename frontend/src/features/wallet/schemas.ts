import { z } from 'zod';
import { formatVnd, parseVnd } from '@/shared/lib/money';
import { MIN_TOPUP_VND, MIN_WITHDRAW_VND } from './constants';

const amountText = (min: number, max?: number) =>
  z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập số tiền')
    .refine((v) => Number.isFinite(parseVnd(v)), 'Số tiền không hợp lệ')
    .refine((v) => parseVnd(v) >= min, `Số tiền tối thiểu ${formatVnd(min)}`)
    .refine((v) => max === undefined || parseVnd(v) <= max, 'Số tiền vượt số dư khả dụng');

export const topupSchema = z.object({ amount: amountText(MIN_TOPUP_VND) });
export type TopupForm = z.infer<typeof topupSchema>;

/** `available` chỉ để báo sớm trên form; nếu vẫn vượt thì server trả INSUFFICIENT_BALANCE. */
export function makeWithdrawSchema(available: number) {
  return z.object({
    amount: amountText(MIN_WITHDRAW_VND, available),
    bankCode: z.string().trim().min(2, 'Vui lòng nhập mã ngân hàng').max(20),
    bankAccountNumber: z
      .string()
      .trim()
      .regex(/^[0-9]{6,20}$/, 'Số tài khoản gồm 6 đến 20 chữ số'),
    bankAccountName: z.string().trim().min(2, 'Vui lòng nhập tên chủ tài khoản'),
  });
}
export type WithdrawForm = z.infer<ReturnType<typeof makeWithdrawSchema>>;
