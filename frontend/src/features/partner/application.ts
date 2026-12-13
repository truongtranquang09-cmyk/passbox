import { useMutation } from '@tanstack/react-query';
import type { components } from '@passbox/contracts/api-types';
import { api, unwrap } from '@/shared/api/client';
import { createUserStore } from '@/shared/lib/userStore';
import type { LatLng } from '@/shared/lib/geo';

export type HubApplication = components['schemas']['HubApplicationDto'];
type ListingSize = components['schemas']['ListingSize'];

/** Contract chưa có "hồ sơ của tôi": giữ HubApplicationDto trả về lúc nộp để màn Hồ sơ Trạm còn hiển thị. */
const store = createUserStore<HubApplication | null>('passbox.hubApplication', null);
export const useStoredApplication = (userId: string) => store.useStore(userId);
export const saveApplication = (userId: string, a: HubApplication) => store.write(userId, a);

export const FACILITY_CHOICES = [
  'Camera giám sát',
  'Tủ khóa riêng',
  'Bảo vệ',
  'Điều hòa',
  'Ổ cắm để thử hàng',
] as const;

export interface ApplicationForm {
  organizationName: string;
  hubName: string;
  address: string;
  location: LatLng | null;
  open: string;
  close: string;
  always: boolean;
  facilities: string[];
  photos: string[];
  slots: Record<ListingSize, string>;
}

export const EMPTY_FORM: ApplicationForm = {
  organizationName: '',
  hubName: '',
  address: '',
  location: null,
  open: '08:00',
  close: '22:00',
  always: false,
  facilities: [],
  photos: [],
  slots: { S: '', M: '', L: '' },
};

const toMin = (t: string): number => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Số giờ mở cửa mỗi ngày; giờ đóng nhỏ hơn giờ mở nghĩa là qua nửa đêm. */
export function openHours(open: string, close: string): number {
  const diff = toMin(close) - toMin(open);
  return (diff > 0 ? diff : diff + 24 * 60) / 60;
}

export function openingHoursText(f: Pick<ApplicationForm, 'always' | 'open' | 'close'>): string {
  return f.always ? '24/7' : `${f.open}-${f.close}`;
}

export type FormErrors = Partial<Record<keyof ApplicationForm, string>>;

/** QT14: mở cửa tối thiểu 12 giờ/ngày hoặc 24/7. Chỉ báo sớm; server là bên quyết định. */
export function validateApplication(f: ApplicationForm): FormErrors {
  const e: FormErrors = {};
  if (f.organizationName.trim().length < 2) e.organizationName = 'Nhập tên đơn vị';
  if (f.hubName.trim().length < 2) e.hubName = 'Nhập tên Trạm';
  if (f.address.trim().length < 5) e.address = 'Nhập địa chỉ đầy đủ';
  if (!f.location) e.location = 'Hãy ghim vị trí Trạm trên bản đồ';
  if (!f.always && openHours(f.open, f.close) < 12)
    e.open = 'Trạm phải mở cửa tối thiểu 12 giờ mỗi ngày hoặc 24/7';
  if (f.facilities.length === 0) e.facilities = 'Chọn ít nhất một cơ sở vật chất';
  if (f.photos.length === 0) e.photos = 'Tải lên ít nhất một ảnh Trạm';
  const counts = (['S', 'M', 'L'] as const).map((k) => Number(f.slots[k] || 0));
  if (counts.some((n) => !Number.isInteger(n) || n < 0))
    e.slots = 'Số ngăn phải là số nguyên không âm';
  else if (counts.every((n) => n === 0)) e.slots = 'Cần ít nhất một ngăn chứa';
  return e;
}

export function useSubmitApplication() {
  return useMutation({
    meta: { silent: true },
    mutationFn: (f: ApplicationForm) =>
      unwrap(
        api.POST('/hub-applications', {
          body: {
            organizationName: f.organizationName.trim(),
            hubName: f.hubName.trim(),
            address: f.address.trim(),
            location: f.location!,
            facilities: f.facilities,
            openingHours: openingHoursText(f),
            photos: f.photos,
            slotSpecs: (['S', 'M', 'L'] as const)
              .map((size) => ({ size, count: Number(f.slots[size] || 0) }))
              .filter((s) => s.count > 0),
          },
        }),
      ),
  });
}
