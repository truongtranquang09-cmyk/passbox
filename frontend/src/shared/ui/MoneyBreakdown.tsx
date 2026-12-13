import { formatVnd } from '@/shared/lib/money';

interface MoneyBreakdownProps {
  agreedPrice: number;
  platformFee: number;
  vat: number;
  totalAmount: number;
}

/** Hiển thị đúng ba thành phần giá và tổng do server trả về; KHÔNG tự tính toán. */
export function MoneyBreakdown({
  agreedPrice,
  platformFee,
  vat,
  totalAmount,
}: MoneyBreakdownProps) {
  return (
    <dl
      className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-sm"
      aria-label="Chi tiết giá"
    >
      <Row label="Giá thỏa thuận" value={agreedPrice} />
      <Row label="Phí sàn" value={platformFee} />
      <Row label="VAT trên phí sàn" value={vat} />
      <Row label="Tổng thanh toán" value={totalAmount} strong />
    </dl>
  );
}

function Row({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between px-3 py-2 ${strong ? 'bg-slate-50 font-semibold' : ''}`}
    >
      <dt className="text-slate-600">{label}</dt>
      <dd className="tabular-nums text-slate-900">{formatVnd(value)}</dd>
    </div>
  );
}
