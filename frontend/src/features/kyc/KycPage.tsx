import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Field';
import { homeForRole } from '@/features/auth/routing';
import { kycSchema, type KycForm } from './schemas';
import { useVerifyKyc } from './useKyc';

const STATUS_COPY = {
  UNVERIFIED: null,
  PENDING: {
    tone: 'bg-sky-50 text-sky-900',
    text: 'Hồ sơ đang được xác minh. Vui lòng quay lại sau ít phút.',
  },
  VERIFIED: { tone: 'bg-emerald-50 text-emerald-900', text: 'Tài khoản đã được xác thực eKYC.' },
  REJECTED: {
    tone: 'bg-red-50 text-red-900',
    text: 'Xác thực không thành công. Vui lòng kiểm tra lại thông tin và thử lại.',
  },
} as const;

export function KycPage() {
  const session = useSession();
  const verify = useVerifyKyc();
  const form = useForm<KycForm>({
    resolver: zodResolver(kycSchema),
    defaultValues: { phone: session?.user.phone ?? '' },
  });
  if (!session) return null;

  const status = session.user.ekycStatus;
  const copy = STATUS_COPY[status];
  const apiError = verify.error instanceof ApiError ? verify.error : null;
  const fieldErrors = apiError?.fieldErrors ?? {};

  return (
    <div className="flex flex-col gap-5 p-4">
      <h1 className="text-xl font-semibold">Xác thực eKYC</h1>
      <p className="text-sm text-slate-600">
        Cần xác thực danh tính trước khi đăng tin, đặt hàng, nạp hoặc rút tiền. Thông tin chỉ dùng
        để đối chiếu CCCD với số điện thoại.
      </p>

      {copy && (
        <p role="status" className={`rounded-lg p-3 text-sm ${copy.tone}`}>
          {copy.text}
        </p>
      )}

      {status === 'VERIFIED' ? (
        <Link
          to={homeForRole(session.user.role)}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white"
        >
          Tiếp tục
        </Link>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit((v) => verify.mutate(v))}
        >
          <Input
            label="Số CCCD"
            inputMode="numeric"
            maxLength={12}
            autoComplete="off"
            hint="12 chữ số trên căn cước công dân"
            error={form.formState.errors.cccdNumber?.message ?? fieldErrors.cccdNumber}
            {...form.register('cccdNumber')}
          />
          <Input
            label="Số điện thoại"
            inputMode="tel"
            autoComplete="tel"
            error={form.formState.errors.phone?.message ?? fieldErrors.phone}
            {...form.register('phone')}
          />
          {apiError && Object.keys(fieldErrors).length === 0 && (
            <p role="alert" className="text-sm text-red-600">
              {apiError.userMessage}
            </p>
          )}
          <Button type="submit" loading={verify.isPending}>
            {status === 'REJECTED' ? 'Thử lại' : 'Xác thực'}
          </Button>
        </form>
      )}
    </div>
  );
}
