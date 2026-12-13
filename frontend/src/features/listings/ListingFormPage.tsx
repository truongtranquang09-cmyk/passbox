import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { getLocationState } from '@/shared/lib/geo';
import { formatVndNumber, parseVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { FileUploader } from '@/shared/ui/FileUploader';
import { Input, Select, Textarea } from '@/shared/ui/Field';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { useToast } from '@/shared/ui/toast';
import {
  CATEGORIES,
  CATEGORY_LABEL,
  SIZE_LABEL,
  requiresSerial,
  type Listing,
  type ListingSize,
} from './constants';
import { useCreateListing, useListing, useUpdateListing } from './hooks';
import { LocationPicker } from './LocationPicker';
import { rememberListing } from './myListings';
import { listingSchema, type ListingFormValues } from './schemas';

/** Tên trường server dùng → tên trường trên form. */
const SERVER_FIELD: Record<string, keyof ListingFormValues> = {
  videoUrl: 'videoUrls',
  imageUrls: 'imageUrls',
  location: 'location',
};

function toFormValues(l: Listing): ListingFormValues {
  return {
    category: l.category,
    title: l.title,
    description: l.description ?? '',
    price: String(l.price),
    wearPercent: String(l.wearPercent),
    accessories: l.accessories,
    sizeClass: l.sizeClass,
    serialOrImei: l.serialOrImei ?? '',
    videoUrls: [l.videoUrl],
    imageUrls: l.imageUrls ?? [],
    location: l.location,
  };
}

/** /sell/new và /sell/:id/edit. */
export function ListingFormPage() {
  const { id } = useParams();
  const editing = id !== undefined;
  const session = useSession();
  const query = useListing(id, { silent: true });

  if (!editing) return <ListingForm />;
  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (session && query.data.sellerId !== session.user.userId) {
    return (
      <div className="p-4">
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          Bạn không phải người đăng tin này nên không thể sửa.
        </p>
      </div>
    );
  }
  if (query.data.status !== 'OPEN') {
    return (
      <div className="flex flex-col gap-3 p-4">
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Tin này {query.data.status === 'RESERVED' ? 'đang có đơn xử lý' : 'đã kết thúc'} nên không
          sửa được.
        </p>
        <Link to="/sell" className="text-sm text-emerald-700 underline">
          Về Tin của tôi
        </Link>
      </div>
    );
  }
  return <ListingForm existing={query.data} />;
}

function ListingForm({ existing }: { existing?: Listing }) {
  const editing = existing !== undefined;
  const session = useSession();
  const navigate = useNavigate();
  const { notify } = useToast();
  const create = useCreateListing();
  const update = useUpdateListing(existing?.listingId ?? '');
  const mutation = editing ? update : create;

  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: existing
      ? toFormValues(existing)
      : {
          category: '' as ListingFormValues['category'],
          title: '',
          description: '',
          price: '',
          wearPercent: '',
          accessories: '',
          sizeClass: '' as ListingSize,
          serialOrImei: '',
          videoUrls: [],
          imageUrls: [],
          location: getLocationState().pos,
        },
  });
  const { errors } = form.formState;
  const category = useWatch({ control: form.control, name: 'category' });
  const priceText = useWatch({ control: form.control, name: 'price' });
  const videoUrls = useWatch({ control: form.control, name: 'videoUrls' });
  const imageUrls = useWatch({ control: form.control, name: 'imageUrls' });
  const location = useWatch({ control: form.control, name: 'location' });
  const apiError = mutation.error instanceof ApiError ? mutation.error : null;

  function applyServerError(err: unknown) {
    if (!(err instanceof ApiError)) return;
    for (const [field, message] of Object.entries(err.fieldErrors)) {
      const target = SERVER_FIELD[field] ?? (field as keyof ListingFormValues);
      form.setError(target, { type: 'server', message });
    }
    if (err.code === 'HIGH_VALUE_RESTRICTED') {
      form.setError('price', { type: 'server', message: err.userMessage });
    }
  }

  const onSubmit = form.handleSubmit((v) => {
    const common = {
      title: v.title.trim(),
      description: v.description.trim() === '' ? null : v.description.trim(),
      price: parseVnd(v.price),
      wearPercent: Number(v.wearPercent),
      accessories: v.accessories.trim(),
      sizeClass: v.sizeClass,
      serialOrImei: v.serialOrImei.trim() === '' ? null : v.serialOrImei.trim(),
      videoUrl: v.videoUrls[0]!,
      imageUrls: v.imageUrls,
    };
    if (existing) {
      update.mutate(common, {
        onSuccess: (l) => {
          notify('Đã cập nhật tin đăng.', 'success');
          void navigate(`/listings/${l.listingId}`);
        },
        onError: applyServerError,
      });
    } else {
      create.mutate(
        { ...common, category: v.category, location: v.location! },
        {
          onSuccess: (l) => {
            if (session) rememberListing(session.user.userId, l.listingId);
            notify('Đã đăng tin.', 'success');
            void navigate('/sell');
          },
          onError: applyServerError,
        },
      );
    }
  });

  const serialNeeded = requiresSerial(category);

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">{editing ? 'Sửa tin đăng' : 'Đăng tin bán'}</h1>

      {apiError &&
        Object.keys(apiError.fieldErrors).length === 0 &&
        apiError.code !== 'HIGH_VALUE_RESTRICTED' && (
          <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {apiError.userMessage}
            {apiError.code === 'KYC_REQUIRED' && (
              <>
                {' '}
                <Link to="/kyc" className="underline">
                  Xác thực ngay
                </Link>
              </>
            )}
          </div>
        )}

      {editing ? (
        <p className="text-sm text-slate-600">
          Danh mục: <b>{CATEGORY_LABEL[existing.category]}</b>. Danh mục và vị trí không đổi được
          sau khi đăng.
        </p>
      ) : (
        <Select
          label="Danh mục"
          error={errors.category?.message}
          options={[
            { value: '', label: 'Chọn danh mục' },
            ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] })),
          ]}
          {...form.register('category')}
        />
      )}

      <Input label="Tiêu đề" error={errors.title?.message} {...form.register('title')} />
      <Textarea
        label="Mô tả"
        error={errors.description?.message}
        {...form.register('description')}
      />
      <Input
        label="Giá bán (₫)"
        inputMode="numeric"
        hint={
          priceText && Number.isFinite(parseVnd(priceText))
            ? `${formatVndNumber(parseVnd(priceText))} ₫`
            : 'Tối thiểu 1.000 ₫'
        }
        error={errors.price?.message}
        {...form.register('price')}
      />
      <Input
        label="Tỷ lệ hao mòn (%)"
        inputMode="numeric"
        error={errors.wearPercent?.message}
        {...form.register('wearPercent')}
      />
      <Input
        label={serialNeeded ? 'Serial / IMEI (bắt buộc)' : 'Serial / IMEI'}
        error={errors.serialOrImei?.message}
        {...form.register('serialOrImei')}
      />
      <Input
        label="Phụ kiện đi kèm"
        hint='Ví dụ: sạc, hộp. Ghi "Không có" nếu không có.'
        error={errors.accessories?.message}
        {...form.register('accessories')}
      />
      <Select
        label="Kích thước"
        hint="Dùng để chọn ngăn chứa tại Hub"
        error={errors.sizeClass?.message}
        options={[
          { value: '', label: 'Chọn kích thước' },
          ...(['S', 'M', 'L'] as const).map((s) => ({ value: s, label: SIZE_LABEL[s] })),
        ]}
        {...form.register('sizeClass')}
      />

      <FileUploader
        label="Video vận hành (bắt buộc)"
        kind="video"
        value={videoUrls}
        onChange={(urls) =>
          form.setValue('videoUrls', urls, { shouldValidate: form.formState.isSubmitted })
        }
        error={errors.videoUrls?.message}
        hint="Quay cảnh sản phẩm đang hoạt động để người mua yên tâm."
      />
      <FileUploader
        label="Ảnh sản phẩm"
        kind="image"
        max={8}
        value={imageUrls}
        onChange={(urls) => form.setValue('imageUrls', urls)}
        error={errors.imageUrls?.message}
      />

      {editing ? (
        <p className="text-sm text-slate-600">Vị trí đã đăng không đổi được.</p>
      ) : (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">Vị trí món đồ</span>
          <LocationPicker
            value={location}
            onChange={(p) =>
              form.setValue('location', p, { shouldValidate: form.formState.isSubmitted })
            }
          />
          {errors.location?.message && (
            <p role="alert" className="text-xs text-red-600">
              {errors.location.message}
            </p>
          )}
        </div>
      )}

      <Button type="submit" loading={mutation.isPending}>
        {editing ? 'Lưu thay đổi' : 'Đăng tin'}
      </Button>
    </form>
  );
}
