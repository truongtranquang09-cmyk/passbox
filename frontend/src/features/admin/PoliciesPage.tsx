import { useState } from 'react';
import { ApiError } from '@/shared/api/errors';
import { formatVnd } from '@/shared/lib/money';
import { formatDateTime } from '@/shared/lib/time';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/Dialog';
import { Input } from '@/shared/ui/Field';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { usePolicies, useUpdatePolicies, type FeePolicy, type FeePolicyInput } from './hooks';

type RateKey = 'feeRate' | 'vatRate' | 'hubShareRate' | 'storageFeeCapRate';
type IntKey = 'storageFeePerDay' | 'minScore' | 'highValueLimit';

const RATES: { key: RateKey; label: string }[] = [
  { key: 'feeRate', label: 'Phí sàn (%)' },
  { key: 'vatRate', label: 'VAT trên phí sàn (%)' },
  { key: 'hubShareRate', label: 'Tỷ lệ chia cho Hub (%)' },
  { key: 'storageFeeCapRate', label: 'Trần phí lưu kho theo giá (%)' },
];
const INTS: { key: IntKey; label: string; money: boolean }[] = [
  { key: 'storageFeePerDay', label: 'Phí lưu kho mỗi ngày (VNĐ)', money: true },
  { key: 'minScore', label: 'Điểm tín nhiệm tối thiểu', money: false },
  { key: 'highValueLimit', label: 'Ngưỡng hàng giá trị cao (VNĐ)', money: true },
];

/** Tỷ lệ server là số thập phân 0..1; hiển thị dạng phần trăm, gửi lại đúng số thập phân. */
export const rateToPercent = (r: number): string => String(Number((r * 100).toFixed(4)));
export const percentToRate = (p: string): number => Number((Number(p) / 100).toFixed(6));

function PolicyForm({ policy }: { policy: FeePolicy }) {
  const update = useUpdatePolicies();
  const [rates, setRates] = useState<Record<RateKey, string>>(() => ({
    feeRate: rateToPercent(policy.feeRate),
    vatRate: rateToPercent(policy.vatRate),
    hubShareRate: rateToPercent(policy.hubShareRate),
    storageFeeCapRate: rateToPercent(policy.storageFeeCapRate),
  }));
  const [ints, setInts] = useState<Record<IntKey, string>>(() => ({
    storageFeePerDay: String(policy.storageFeePerDay),
    minScore: String(policy.minScore),
    highValueLimit: String(policy.highValueLimit),
  }));
  const [confirm, setConfirm] = useState(false);

  const rateErr = (k: RateKey): string | undefined => {
    const v = rates[k];
    const n = Number(v);
    return v === '' || Number.isNaN(n) || n < 0 || n > 100 ? 'Nhập từ 0 đến 100' : undefined;
  };
  const intErr = (k: IntKey): string | undefined => {
    const n = Number(ints[k]);
    return ints[k] === '' || !Number.isInteger(n) || n < 0 ? 'Nhập số nguyên không âm' : undefined;
  };
  const valid = RATES.every((r) => !rateErr(r.key)) && INTS.every((i) => !intErr(i.key));

  const body: FeePolicyInput = {
    feeRate: percentToRate(rates.feeRate),
    vatRate: percentToRate(rates.vatRate),
    hubShareRate: percentToRate(rates.hubShareRate),
    storageFeeCapRate: percentToRate(rates.storageFeeCapRate),
    storageFeePerDay: Number(ints.storageFeePerDay),
    minScore: Number(ints.minScore),
    highValueLimit: Number(ints.highValueLimit),
  };

  const changes: string[] = [];
  for (const r of RATES) {
    if (body[r.key] !== policy[r.key]) {
      changes.push(`${r.label}: ${rateToPercent(policy[r.key])} → ${rates[r.key]}`);
    }
  }
  for (const i of INTS) {
    if (body[i.key] !== policy[i.key]) {
      const f = (n: number) => (i.money ? formatVnd(n) : String(n));
      changes.push(`${i.label}: ${f(policy[i.key])} → ${f(body[i.key])}`);
    }
  }

  const err = update.error instanceof ApiError ? update.error.userMessage : null;

  return (
    <form
      aria-label="Chính sách phí"
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && changes.length > 0) setConfirm(true);
      }}
    >
      <p className="text-sm text-slate-600">
        Đang áp dụng từ {formatDateTime(policy.validFrom)}. Thay đổi chỉ áp dụng cho đơn tạo sau
        thời điểm lưu.
      </p>
      {RATES.map((r) => (
        <Input
          key={r.key}
          label={r.label}
          inputMode="decimal"
          value={rates[r.key]}
          onChange={(e) => setRates((s) => ({ ...s, [r.key]: e.target.value }))}
          error={rateErr(r.key)}
          hint={`Hiện tại: ${rateToPercent(policy[r.key])}%`}
        />
      ))}
      {INTS.map((i) => (
        <Input
          key={i.key}
          label={i.label}
          inputMode="numeric"
          value={ints[i.key]}
          onChange={(e) => setInts((s) => ({ ...s, [i.key]: e.target.value.replace(/\D/g, '') }))}
          error={intErr(i.key)}
          hint={`Hiện tại: ${i.money ? formatVnd(policy[i.key]) : policy[i.key]}`}
        />
      ))}
      {err && (
        <p role="alert" className="text-sm text-red-700">
          {err}
        </p>
      )}
      {update.isSuccess && <p className="text-sm text-emerald-700">Đã lưu chính sách mới.</p>}
      <Button type="submit" disabled={!valid || changes.length === 0}>
        Lưu thay đổi
      </Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Xác nhận đổi chính sách"
        description={`Các thay đổi: ${changes.join('; ')}. Áp dụng cho đơn tạo sau khi lưu.`}
        confirmLabel="Lưu chính sách"
        loading={update.isPending}
        onConfirm={() => update.mutate(body, { onSettled: () => setConfirm(false) })}
      />
    </form>
  );
}

/** /admin/policies */
export function PoliciesPage() {
  const q = usePolicies();
  return (
    <div className="flex max-w-xl flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Chính sách phí</h1>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <PolicyForm key={q.data.policyId} policy={q.data} />
      )}
    </div>
  );
}
