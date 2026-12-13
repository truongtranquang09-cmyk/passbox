import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { components } from '@passbox/contracts/api-types';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { createUserStore } from '@/shared/lib/userStore';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/Dialog';
import { Input } from '@/shared/ui/Field';
import { EmptyState } from '@/shared/ui/States';

export type Staff = components['schemas']['UserProfile'];
export interface StaffInput {
  fullName: string;
  phone: string;
  password: string;
}

/** Contract chỉ có POST tạo và DELETE khóa tài khoản, chưa có danh sách: nhớ các tài khoản đã tạo trên thiết bị này. */
export const staffStore = createUserStore<Staff[]>('passbox.staff', []);

const PHONE_RE = /^0[0-9]{9,10}$/;
const msg = (e: unknown) =>
  e instanceof ApiError ? e.userMessage : e ? 'Có lỗi xảy ra, vui lòng thử lại.' : null;

interface Props {
  title: string;
  noun: string;
  /** Khóa lưu danh sách; tách theo Hub hoặc theo loại để không lẫn. */
  scope: string;
  create: (v: StaffInput) => Promise<Staff>;
  deactivate: (userId: string) => Promise<Staff>;
  /** Ô nhập thêm phía trên (ví dụ mã Hub); trả về lỗi nếu chưa hợp lệ. */
  header?: React.ReactNode;
  disabledReason?: string | null;
}

/** Tạo và khóa tài khoản: dùng cho nhân viên Hub (Đối tác) và trọng tài (Admin). Có xác nhận trước khi khóa. */
export function StaffManager({
  title,
  noun,
  scope,
  create,
  deactivate,
  header,
  disabledReason,
}: Props) {
  const session = useSession();
  const key = `${session?.user.userId ?? ''}.${scope}`;
  const list = staffStore.useStore(key);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [target, setTarget] = useState<Staff | null>(null);
  const [manualId, setManualId] = useState('');

  const add = useMutation({
    meta: { silent: true },
    mutationFn: create,
    onSuccess: (s) => {
      staffStore.write(key, [s, ...staffStore.read(key).filter((x) => x.userId !== s.userId)]);
      setFullName('');
      setPhone('');
      setPassword('');
      setTried(false);
    },
  });
  const lock = useMutation({
    meta: { silent: true },
    mutationFn: deactivate,
    onSuccess: (s) => {
      const cur = staffStore.read(key);
      staffStore.write(
        key,
        cur.some((x) => x.userId === s.userId)
          ? cur.map((x) => (x.userId === s.userId ? s : x))
          : [s, ...cur],
      );
      setTarget(null);
      setManualId('');
    },
  });

  const errors = {
    fullName: fullName.trim().length < 2 ? 'Nhập họ và tên' : undefined,
    phone: !PHONE_RE.test(phone) ? 'Số điện thoại gồm 10–11 số, bắt đầu bằng 0' : undefined,
    password: password.length < 8 ? 'Mật khẩu tối thiểu 8 ký tự' : undefined,
  };
  const valid = !errors.fullName && !errors.phone && !errors.password && !disabledReason;

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      {header}
      <form
        aria-label={`Tạo ${noun}`}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (valid) add.mutate({ fullName: fullName.trim(), phone, password });
        }}
      >
        <h2 className="font-semibold">Tạo tài khoản {noun}</h2>
        <Input
          label="Họ và tên"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={tried ? errors.fullName : undefined}
        />
        <Input
          label="Số điện thoại"
          inputMode="numeric"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={tried ? errors.phone : undefined}
        />
        <Input
          label="Mật khẩu tạm"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={tried ? errors.password : undefined}
        />
        {disabledReason && <p className="text-sm text-amber-800">{disabledReason}</p>}
        {msg(add.error) && (
          <p role="alert" className="text-sm text-red-700">
            {msg(add.error)}
          </p>
        )}
        <Button type="submit" loading={add.isPending}>
          Tạo tài khoản
        </Button>
      </form>

      <section aria-label={`Danh sách ${noun}`} className="flex flex-col gap-2">
        <h2 className="font-semibold">Tài khoản đã tạo trên thiết bị này</h2>
        {list.length === 0 ? (
          <EmptyState title={`Chưa có ${noun} nào`} />
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map((s) => (
              <li
                key={s.userId}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{s.fullName}</p>
                  <p className="text-slate-600">
                    {s.phone} · {s.userId} · {s.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                  </p>
                </div>
                {s.isActive && (
                  <Button variant="secondary" onClick={() => setTarget(s)}>
                    Khóa
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        <details className="rounded-xl border border-slate-200 p-3 text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium">
            Khóa theo mã tài khoản
          </summary>
          <p className="mb-2 text-slate-600">
            Dùng khi tài khoản được tạo trên thiết bị khác (hệ thống chưa có danh sách).
          </p>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input
                label="Mã tài khoản (userId)"
                value={manualId}
                onChange={(e) => setManualId(e.target.value)}
              />
            </div>
            <Button
              variant="secondary"
              disabled={!manualId.trim() || !!disabledReason}
              onClick={() =>
                setTarget({
                  userId: manualId.trim(),
                  fullName: manualId.trim(),
                  phone: '',
                  isActive: true,
                } as Staff)
              }
            >
              Khóa mã này
            </Button>
          </div>
        </details>
      </section>

      <ConfirmDialog
        open={!!target}
        onOpenChange={(v) => !v && setTarget(null)}
        danger
        title={`Khóa tài khoản ${noun}?`}
        description={`Tài khoản ${target?.fullName ?? ''} sẽ không đăng nhập được nữa. Hành động này không thể hoàn tác từ giao diện.`}
        confirmLabel="Khóa tài khoản"
        loading={lock.isPending}
        onConfirm={() => target && lock.mutate(target.userId)}
      />
      {msg(lock.error) && (
        <p role="alert" className="text-sm text-red-700">
          {msg(lock.error)}
        </p>
      )}
    </div>
  );
}
