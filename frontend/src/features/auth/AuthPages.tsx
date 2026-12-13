import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/ui/Field';
import { homeForRole } from './routing';
import { loginSchema, registerSchema, type LoginForm, type RegisterForm } from './schemas';
import { useLogin, useRegister } from './useAuth';

function safeNext(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-5">
      <h1 className="text-2xl font-bold text-emerald-700">PassBox</h1>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </main>
  );
}

export function LoginPage() {
  const session = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const login = useLogin();
  const form = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  if (session)
    return <Navigate to={safeNext(params.get('next')) ?? homeForRole(session.user.role)} replace />;

  const apiError = login.error instanceof ApiError ? login.error : null;
  const fieldErrors = apiError?.fieldErrors ?? {};

  return (
    <AuthShell title="Đăng nhập">
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={form.handleSubmit((v) =>
          login.mutate(v, {
            onSuccess: (res) =>
              navigate(safeNext(params.get('next')) ?? homeForRole(res.user.role), {
                replace: true,
              }),
          }),
        )}
      >
        <Input
          label="Số điện thoại"
          inputMode="tel"
          autoComplete="tel"
          error={form.formState.errors.phone?.message ?? fieldErrors.phone}
          {...form.register('phone')}
        />
        <Input
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          error={form.formState.errors.password?.message ?? fieldErrors.password}
          {...form.register('password')}
        />
        {apiError && Object.keys(fieldErrors).length === 0 && (
          <p role="alert" className="text-sm text-red-600">
            {apiError.userMessage}
          </p>
        )}
        <Button type="submit" loading={login.isPending}>
          Đăng nhập
        </Button>
      </form>
      <p className="text-sm text-slate-600">
        Chưa có tài khoản?{' '}
        <Link to="/register" className="font-medium text-emerald-700 underline">
          Đăng ký
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const session = useSession();
  const navigate = useNavigate();
  const register = useRegister();
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'USER' },
  });

  if (session) return <Navigate to={homeForRole(session.user.role)} replace />;

  const apiError = register.error instanceof ApiError ? register.error : null;
  const fieldErrors = apiError?.fieldErrors ?? {};

  return (
    <AuthShell title="Tạo tài khoản">
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={form.handleSubmit((v) =>
          register.mutate(v, {
            onSuccess: (res) => navigate(homeForRole(res.user.role), { replace: true }),
          }),
        )}
      >
        <Input
          label="Họ và tên"
          autoComplete="name"
          error={form.formState.errors.fullName?.message ?? fieldErrors.fullName}
          {...form.register('fullName')}
        />
        <Input
          label="Số điện thoại"
          inputMode="tel"
          autoComplete="tel"
          error={form.formState.errors.phone?.message ?? fieldErrors.phone}
          {...form.register('phone')}
        />
        <Input
          label="Mật khẩu"
          type="password"
          autoComplete="new-password"
          hint="Tối thiểu 8 ký tự"
          error={form.formState.errors.password?.message ?? fieldErrors.password}
          {...form.register('password')}
        />
        <Select
          label="Bạn đăng ký với tư cách"
          options={[
            { value: 'USER', label: 'Người dùng (mua và bán đồ cũ)' },
            { value: 'PARTNER', label: 'Đối tác Hub (cửa hàng nhận ký gửi)' },
          ]}
          {...form.register('role')}
        />
        {apiError && Object.keys(fieldErrors).length === 0 && (
          <p role="alert" className="text-sm text-red-600">
            {apiError.userMessage}
          </p>
        )}
        <Button type="submit" loading={register.isPending}>
          Đăng ký
        </Button>
      </form>
      <p className="text-sm text-slate-600">
        Đã có tài khoản?{' '}
        <Link to="/login" className="font-medium text-emerald-700 underline">
          Đăng nhập
        </Link>
      </p>
    </AuthShell>
  );
}
