import { useMutation, useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { components } from '@passbox/contracts/api-types';
import { api, unwrap } from '@/shared/api/client';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { formatVnd } from '@/shared/lib/money';
import { createUserStore } from '@/shared/lib/userStore';
import { Button } from '@/shared/ui/Button';
import { Input, Select, Textarea } from '@/shared/ui/Field';
import { EmptyState } from '@/shared/ui/States';
import { CATEGORIES, CATEGORY_LABEL, type ListingCategory } from '@/features/listings/constants';
import { LocationPicker } from '@/features/listings/LocationPicker';
import { useMyListingIds } from '@/features/listings/myListings';
import { listingKeys } from '@/features/listings/hooks';
import { saveOffer } from '@/features/offers/store';
import { Note } from '@/features/orders/OrderBlocks';
import type { LatLng } from '@/shared/lib/geo';

type Wanted = components['schemas']['WantedRequestDto'];

/** Contract chỉ có POST tạo tin tìm mua và POST chào giá, chưa có endpoint liệt kê: nhớ tin đã đăng trên thiết bị này. */
const store = createUserStore<Wanted[]>('passbox.wanted', []);

const MIN_MONEY = 1000;
const err = (e: unknown) =>
  e instanceof ApiError ? e.userMessage : e ? 'Có lỗi xảy ra, vui lòng thử lại.' : null;

function useCreateWanted() {
  return useMutation({
    meta: { silent: true },
    mutationFn: (v: {
      category: ListingCategory;
      title: string;
      specs: string;
      budget: number;
      location: LatLng | null;
    }) => unwrap(api.POST('/wanted-requests', { body: v })),
  });
}

function useQuote(requestId: string) {
  return useMutation({
    meta: { silent: true },
    mutationFn: (v: { listingId: string; price: number }) =>
      unwrap(
        api.POST('/wanted-requests/{id}/quotes', { params: { path: { id: requestId } }, body: v }),
      ),
  });
}

/** /wanted/new (UC07) */
export function WantedFormPage() {
  const session = useSession();
  const userId = session?.user.userId ?? '';
  const navigate = useNavigate();
  const create = useCreateWanted();
  const [category, setCategory] = useState<ListingCategory>('PHONES');
  const [title, setTitle] = useState('');
  const [specs, setSpecs] = useState('');
  const [budget, setBudget] = useState('');
  const [withLoc, setWithLoc] = useState(false);
  const [location, setLocation] = useState<LatLng | null>(null);
  const [tried, setTried] = useState(false);

  const budgetNum = Number(budget);
  const errors = {
    title: title.trim().length < 3 ? 'Nhập tiêu đề (ít nhất 3 ký tự)' : undefined,
    specs: specs.trim().length < 3 ? 'Mô tả thông số mong muốn' : undefined,
    budget:
      !budget || budgetNum < MIN_MONEY ? `Ngân sách tối thiểu ${formatVnd(MIN_MONEY)}` : undefined,
    location: withLoc && !location ? 'Chọn vị trí trên bản đồ hoặc bỏ gắn vị trí' : undefined,
  };
  const valid = !errors.title && !errors.specs && !errors.budget && !errors.location;
  const show = (k: keyof typeof errors) => (tried ? errors[k] : undefined);

  return (
    <form
      aria-label="Tin tìm mua"
      className="flex flex-col gap-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!valid) return;
        create.mutate(
          {
            category,
            title: title.trim(),
            specs: specs.trim(),
            budget: budgetNum,
            location: withLoc ? location : null,
          },
          {
            onSuccess: (w) => {
              store.write(userId, [w, ...store.read(userId)]);
              void navigate('/wanted');
            },
          },
        );
      }}
    >
      <h1 className="text-xl font-semibold">Đăng tin tìm mua</h1>
      <Select
        label="Danh mục"
        value={category}
        onChange={(e) => setCategory(e.target.value as ListingCategory)}
        options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
      />
      <Input
        label="Bạn cần mua gì"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={show('title')}
      />
      <Textarea
        label="Thông số mong muốn"
        value={specs}
        onChange={(e) => setSpecs(e.target.value)}
        error={show('specs')}
      />
      <Input
        label="Ngân sách tối đa (VNĐ)"
        inputMode="numeric"
        value={budget}
        onChange={(e) => setBudget(e.target.value.replace(/\D/g, ''))}
        error={show('budget')}
      />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={withLoc} onChange={(e) => setWithLoc(e.target.checked)} />
        Gắn vị trí để người bán gần bạn thấy
      </label>
      {withLoc && <LocationPicker value={location} onChange={setLocation} />}
      {show('location') && (
        <p role="alert" className="text-sm text-red-700">
          {show('location')}
        </p>
      )}
      {err(create.error) && (
        <p role="alert" className="text-sm text-red-700">
          {err(create.error)}
        </p>
      )}
      <Button type="submit" loading={create.isPending}>
        Đăng tin tìm mua
      </Button>
    </form>
  );
}

/** Người bán chào giá bằng một tin còn mở của mình (UC08). */
function QuoteForm() {
  const session = useSession();
  const userId = session?.user.userId ?? '';
  const ids = useMyListingIds(userId);
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: listingKeys.detail(id),
      meta: { silent: true },
      queryFn: () => unwrap(api.GET('/listings/{id}', { params: { path: { id } } })),
    })),
  });
  const open = results.flatMap((r) => (r.data && r.data.status === 'OPEN' ? [r.data] : []));
  const [requestId, setRequestId] = useState('');
  const [listingId, setListingId] = useState('');
  const [price, setPrice] = useState('');
  const quote = useQuote(requestId.trim());
  const chosen = listingId || open[0]?.listingId || '';
  const priceNum = Number(price);
  const ok = requestId.trim() !== '' && chosen !== '' && priceNum >= MIN_MONEY;

  return (
    <form
      aria-label="Chào giá"
      className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        quote.mutate(
          { listingId: chosen, price: priceNum },
          { onSuccess: (offer) => saveOffer(userId, offer) },
        );
      }}
    >
      <h2 className="font-semibold">Chào giá cho tin tìm mua</h2>
      <p className="text-sm text-slate-600">
        Hệ thống chưa có danh sách tin tìm mua của người khác. Hãy nhập mã tin tìm mua mà người mua
        gửi bạn.
      </p>
      <Input
        label="Mã tin tìm mua"
        value={requestId}
        onChange={(e) => setRequestId(e.target.value)}
      />
      {open.length === 0 ? (
        <Note tone="warn">
          <p>Bạn chưa có tin đang mở trên thiết bị này để chào giá.</p>
          <Link to="/sell/new" className="underline">
            Đăng tin bán
          </Link>
        </Note>
      ) : (
        <Select
          label="Tin của bạn"
          value={chosen}
          onChange={(e) => setListingId(e.target.value)}
          options={open.map((l) => ({
            value: l.listingId,
            label: `${l.title} (${formatVnd(l.price)})`,
          }))}
        />
      )}
      <Input
        label="Giá chào (VNĐ)"
        inputMode="numeric"
        value={price}
        onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
        error={price && priceNum < MIN_MONEY ? `Tối thiểu ${formatVnd(MIN_MONEY)}` : undefined}
      />
      {err(quote.error) && (
        <p role="alert" className="text-sm text-red-700">
          {err(quote.error)}
        </p>
      )}
      {quote.data && (
        <Note tone="info">
          <p>
            Đã gửi chào giá. Mã đề xuất: <b>{quote.data.offerId}</b>. Gửi mã này cho người mua để họ
            phản hồi ở tin đăng.
          </p>
        </Note>
      )}
      <Button type="submit" disabled={!ok} loading={quote.isPending}>
        Gửi chào giá
      </Button>
    </form>
  );
}

/** /wanted: tin tìm mua của tôi và chào giá. */
export function WantedPage() {
  const session = useSession();
  const mine = store.useStore(session?.user.userId ?? '');
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Tin tìm mua</h1>
        <Link
          to="/wanted/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white"
        >
          Đăng tin
        </Link>
      </div>
      {mine.length === 0 ? (
        <EmptyState title="Bạn chưa đăng tin tìm mua nào trên thiết bị này" />
      ) : (
        <ul aria-label="Tin tìm mua của tôi" className="flex flex-col gap-2">
          {mine.map((w) => (
            <li
              key={w.requestId}
              className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3 text-sm"
            >
              <p className="font-medium">{w.title}</p>
              <p className="text-slate-600">
                {CATEGORY_LABEL[w.category]} · Ngân sách {formatVnd(w.budget)}
              </p>
              <p className="text-slate-600">{w.specs}</p>
              <p className="text-xs text-slate-500">
                Mã tin: <code>{w.requestId}</code> (gửi mã này cho người bán để họ chào giá)
              </p>
            </li>
          ))}
        </ul>
      )}
      <QuoteForm />
    </div>
  );
}
