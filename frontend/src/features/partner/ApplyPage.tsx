import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Field';
import { FileUploader } from '@/shared/ui/FileUploader';
import { LocationPicker } from '@/features/listings/LocationPicker';
import { Note } from '@/features/orders/OrderBlocks';
import {
  EMPTY_FORM,
  FACILITY_CHOICES,
  saveApplication,
  useSubmitApplication,
  validateApplication,
  type ApplicationForm,
} from './application';

function Err({ text }: { text: string | undefined }) {
  return text ? (
    <p role="alert" className="text-sm text-red-700">
      {text}
    </p>
  ) : null;
}

/** /hub/partner/apply: đối tác nộp hồ sơ Trạm Hub (UC10). */
export function ApplyPage() {
  const session = useSession();
  const userId = session?.user.userId ?? '';
  const submit = useSubmitApplication();
  const [f, setF] = useState<ApplicationForm>(EMPTY_FORM);
  const [tried, setTried] = useState(false);
  const errors = validateApplication(f);
  const show = (k: keyof ApplicationForm) => (tried ? errors[k] : undefined);
  const set = <K extends keyof ApplicationForm>(k: K, v: ApplicationForm[K]) =>
    setF((s) => ({ ...s, [k]: v }));
  const apiErr =
    submit.error instanceof ApiError
      ? submit.error.userMessage
      : submit.error
        ? 'Có lỗi xảy ra, vui lòng thử lại.'
        : null;

  if (submit.data) {
    return (
      <div className="flex flex-col gap-3 p-4">
        <h1 className="text-xl font-semibold">Đã nộp hồ sơ Trạm</h1>
        <Note tone="info">
          <p>
            Hồ sơ của <b>{submit.data.organizationName}</b> đang chờ Admin duyệt. Khi được duyệt,
            Trạm sẽ xuất hiện trên bản đồ và bạn có thể tạo tài khoản nhân viên.
          </p>
        </Note>
        <Link
          to="/hub/partner"
          className="inline-flex min-h-11 items-center text-emerald-700 underline"
        >
          Xem hồ sơ Trạm
        </Link>
      </div>
    );
  }

  return (
    <form
      aria-label="Hồ sơ Trạm"
      className="flex flex-col gap-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (Object.keys(errors).length > 0) return;
        submit.mutate(f, { onSuccess: (a) => saveApplication(userId, a) });
      }}
    >
      <h1 className="text-xl font-semibold">Nộp hồ sơ Trạm Hub</h1>
      <Input
        label="Tên đơn vị / cửa hàng"
        value={f.organizationName}
        onChange={(e) => set('organizationName', e.target.value)}
        error={show('organizationName')}
      />
      <Input
        label="Tên Trạm"
        value={f.hubName}
        onChange={(e) => set('hubName', e.target.value)}
        error={show('hubName')}
      />
      <Input
        label="Địa chỉ"
        value={f.address}
        onChange={(e) => set('address', e.target.value)}
        error={show('address')}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="font-medium">Vị trí trên bản đồ</legend>
        <LocationPicker value={f.location} onChange={(p) => set('location', p)} />
        <Err text={show('location')} />
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-medium">Giờ mở cửa</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.always}
            onChange={(e) => set('always', e.target.checked)}
          />
          Mở cửa 24/7
        </label>
        {!f.always && (
          <div className="flex gap-3">
            <div className="flex-1">
              <Input
                label="Mở cửa"
                type="time"
                value={f.open}
                onChange={(e) => set('open', e.target.value)}
              />
            </div>
            <div className="flex-1">
              <Input
                label="Đóng cửa"
                type="time"
                value={f.close}
                onChange={(e) => set('close', e.target.value)}
              />
            </div>
          </div>
        )}
        <Err text={show('open')} />
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-medium">Cơ sở vật chất</legend>
        {FACILITY_CHOICES.map((c) => (
          <label key={c} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={f.facilities.includes(c)}
              onChange={(e) =>
                set(
                  'facilities',
                  e.target.checked ? [...f.facilities, c] : f.facilities.filter((x) => x !== c),
                )
              }
            />
            {c}
          </label>
        ))}
        <Err text={show('facilities')} />
      </fieldset>

      <FileUploader
        label="Ảnh Trạm"
        kind="image"
        max={6}
        value={f.photos}
        onChange={(v) => set('photos', v)}
        error={show('photos')}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="font-medium">Số ngăn chứa theo cỡ</legend>
        <div className="grid grid-cols-3 gap-3">
          {(['S', 'M', 'L'] as const).map((k) => (
            <Input
              key={k}
              label={`Cỡ ${k}`}
              inputMode="numeric"
              value={f.slots[k]}
              onChange={(e) => set('slots', { ...f.slots, [k]: e.target.value.replace(/\D/g, '') })}
            />
          ))}
        </div>
        <Err text={show('slots')} />
      </fieldset>

      <Err text={apiErr ?? undefined} />
      <Button type="submit" loading={submit.isPending}>
        Nộp hồ sơ
      </Button>
    </form>
  );
}
