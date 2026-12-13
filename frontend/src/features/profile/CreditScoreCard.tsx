import { PASSBOX_CONSTANTS } from '@passbox/contracts/constants';
import { formatVnd } from '@/shared/lib/money';

const { MIN_SCORE_THRESHOLD, HIGH_VALUE_LIMIT_VND } = PASSBOX_CONSTANTS.CREDIT;

/**
 * Hiển thị điểm tín nhiệm do server trả về. Ngưỡng 50 lấy từ contract chỉ để chọn kiểu cảnh báo;
 * việc chặn thật (HIGH_VALUE_RESTRICTED, P2P_NOT_ALLOWED) luôn do server quyết định.
 */
export function CreditScoreCard({ score }: { score: number }) {
  const restricted = score < MIN_SCORE_THRESHOLD;
  return (
    <section
      aria-label="Điểm tín nhiệm"
      className={`rounded-xl border p-4 ${restricted ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}
    >
      <p className="text-sm text-slate-600">Điểm tín nhiệm</p>
      <p className="text-3xl font-bold tabular-nums">{score}</p>
      {restricted && (
        <p role="alert" className="mt-2 text-sm text-amber-900">
          Điểm dưới {MIN_SCORE_THRESHOLD}: bạn không đăng bán được hàng giá trên{' '}
          {formatVnd(HIGH_VALUE_LIMIT_VND)} và không giao dịch trực tiếp (P2P). Hoàn tất giao dịch
          đúng hẹn để tăng điểm.
        </p>
      )}
    </section>
  );
}
