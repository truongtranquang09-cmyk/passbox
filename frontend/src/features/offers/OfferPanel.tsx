import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { formatVnd, parseVnd } from '@/shared/lib/money';
import { Button } from '@/shared/ui/Button';
import { Countdown } from '@/shared/ui/Countdown';
import { Dialog } from '@/shared/ui/Dialog';
import { Input } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast';
import type { Listing } from '@/features/listings/constants';
import {
  MAX_ROUNDS,
  MIN_OFFER_VND,
  OFFER_ACTION_LABEL,
  OFFER_STATUS_LABEL,
  type Offer,
  type OfferAction,
} from './constants';
import { useCreateOffer, useRespondOffer } from './hooks';
import { latestOfferForListing, useOffers } from './store';

function priceError(text: string): string | null {
  if (text.trim() === '') return 'Vui lòng nhập giá';
  const n = parseVnd(text);
  if (!Number.isInteger(n)) return 'Giá không hợp lệ';
  if (n < MIN_OFFER_VND) return `Giá tối thiểu ${formatVnd(MIN_OFFER_VND)}`;
  return null;
}

function SendOfferDialog({
  listing,
  open,
  onOpenChange,
}: {
  listing: Listing;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Gửi đề xuất giá"
      description={`Giá đăng: ${formatVnd(listing.price)}. Đề xuất có hiệu lực 24 giờ, mỗi bên tối đa ${MAX_ROUNDS} lượt.`}
    >
      <SendOfferForm listingId={listing.listingId} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function SendOfferForm({ listingId, onDone }: { listingId: string; onDone: () => void }) {
  const { notify } = useToast();
  const create = useCreateOffer(listingId);
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);
  const err = touched ? priceError(text) : null;
  const apiError = create.error instanceof ApiError ? create.error : null;
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (priceError(text)) return;
        create.mutate(parseVnd(text), {
          onSuccess: () => {
            notify('Đã gửi đề xuất giá.', 'success');
            onDone();
          },
        });
      }}
    >
      <Input
        label="Giá đề xuất (₫)"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
        error={err ?? undefined}
        hint="Tối thiểu 1.000 ₫"
      />
      {apiError && (
        <p role="alert" className="text-sm text-red-600">
          {apiError.userMessage}
        </p>
      )}
      <Button type="submit" loading={create.isPending}>
        Gửi đề xuất
      </Button>
    </form>
  );
}

/** Trạng thái của một đề xuất, kèm hạn: 24 giờ khi chờ phản hồi, 2 giờ để đặt hàng khi đã chấp nhận. */
export function OfferCard({
  offer,
  userId,
  onChanged,
}: {
  offer: Offer;
  userId: string;
  onChanged?: () => void;
}) {
  const mine = offer.buyerId === userId ? 'buyer' : 'seller';
  const used = mine === 'buyer' ? (offer.buyerRoundCount ?? 0) : (offer.sellerRoundCount ?? 0);
  const left = Math.max(0, MAX_ROUNDS - used);
  const canRespond = offer.responderId === userId && offer.status === 'PENDING';
  return (
    <section
      aria-label="Đề xuất giá"
      className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold tabular-nums">{formatVnd(offer.price)}</p>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium">
          {OFFER_STATUS_LABEL[offer.status]}
        </span>
      </div>
      <p className="text-xs text-slate-500">
        Mã đề xuất: <code>{offer.offerId}</code> · Vòng {offer.round} · Bạn còn {left}/{MAX_ROUNDS}{' '}
        lượt
      </p>
      {offer.status === 'PENDING' && <Countdown deadline={offer.expiresAt} label="Hết hạn sau" />}
      {offer.status === 'ACCEPTED' && offer.buyerId === userId && (
        <>
          <Countdown deadline={offer.orderDeadline} label="Hạn đặt hàng" />
          <Link
            to={`/checkout/${offer.offerId}`}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white"
          >
            Đặt hàng
          </Link>
        </>
      )}
      {offer.status === 'ACCEPTED' && offer.sellerId === userId && (
        <p className="text-sm text-slate-600">Đã chấp nhận. Người mua có 2 giờ để đặt hàng.</p>
      )}
      {canRespond && (
        <RespondForm offerId={offer.offerId} {...(onChanged ? { onDone: onChanged } : {})} />
      )}
    </section>
  );
}

function RespondForm({ offerId, onDone }: { offerId: string; onDone?: () => void }) {
  const { notify } = useToast();
  const respond = useRespondOffer();
  const [action, setAction] = useState<OfferAction>('ACCEPT');
  const [counter, setCounter] = useState('');
  const [touched, setTouched] = useState(false);
  const err = touched && action === 'COUNTER' ? priceError(counter) : null;
  const apiError = respond.error instanceof ApiError ? respond.error : null;
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (action === 'COUNTER' && priceError(counter)) return;
        respond.mutate(
          { offerId, action, ...(action === 'COUNTER' ? { counterPrice: parseVnd(counter) } : {}) },
          {
            onSuccess: () => {
              notify('Đã phản hồi đề xuất.', 'success');
              onDone?.();
            },
          },
        );
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Phản hồi</legend>
        {(['ACCEPT', 'DECLINE', 'COUNTER'] as const).map((a) => (
          <label key={a} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="radio"
              name={`action-${offerId}`}
              checked={action === a}
              onChange={() => setAction(a)}
            />
            {OFFER_ACTION_LABEL[a]}
          </label>
        ))}
      </fieldset>
      {action === 'COUNTER' && (
        <Input
          label="Giá đề xuất ngược (₫)"
          inputMode="numeric"
          value={counter}
          onChange={(e) => setCounter(e.target.value)}
          error={err ?? undefined}
        />
      )}
      {apiError && (
        <p role="alert" className="text-sm text-red-600">
          {apiError.userMessage}
        </p>
      )}
      <Button type="submit" loading={respond.isPending}>
        Gửi phản hồi
      </Button>
    </form>
  );
}

/**
 * Contract chưa có hộp thư Offer và WS không có sự kiện Offer, nên người nhận chỉ phản hồi được khi biết mã đề xuất
 * (người gửi thấy mã trong thẻ đề xuất của mình). Hỏi backend: GET /offers hoặc sự kiện OFFER_RECEIVED.
 */
function RespondByCode() {
  const [code, setCode] = useState('');
  const respond = useRespondOffer();
  const { notify } = useToast();
  const [action, setAction] = useState<OfferAction>('ACCEPT');
  const [counter, setCounter] = useState('');
  const [touched, setTouched] = useState(false);
  const apiError = respond.error instanceof ApiError ? respond.error : null;
  const err = touched && action === 'COUNTER' ? priceError(counter) : null;

  return (
    <details className="rounded-xl border border-slate-200 p-3">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">
        Phản hồi một đề xuất bằng mã
      </summary>
      <form
        noValidate
        className="mt-2 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          const id = code.trim();
          if (!id || (action === 'COUNTER' && priceError(counter))) return;
          respond.mutate(
            {
              offerId: id,
              action,
              ...(action === 'COUNTER' ? { counterPrice: parseVnd(counter) } : {}),
            },
            { onSuccess: () => notify('Đã phản hồi đề xuất.', 'success') },
          );
        }}
      >
        <Input
          label="Mã đề xuất"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
        />
        <fieldset className="flex flex-col gap-1">
          <legend className="text-sm font-medium">Phản hồi</legend>
          {(['ACCEPT', 'DECLINE', 'COUNTER'] as const).map((a) => (
            <label key={a} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="radio"
                name="code-action"
                checked={action === a}
                onChange={() => setAction(a)}
              />
              {OFFER_ACTION_LABEL[a]}
            </label>
          ))}
        </fieldset>
        {action === 'COUNTER' && (
          <Input
            label="Giá đề xuất ngược (₫)"
            inputMode="numeric"
            value={counter}
            onChange={(e) => setCounter(e.target.value)}
            error={err ?? undefined}
          />
        )}
        {apiError && (
          <p role="alert" className="text-sm text-red-600">
            {apiError.userMessage}
          </p>
        )}
        <Button type="submit" loading={respond.isPending}>
          Gửi phản hồi
        </Button>
      </form>
    </details>
  );
}

/** Khu vực thương lượng trên chi tiết tin cho người dùng đã đăng nhập (vai trò USER). */
export function OfferPanel({ listing }: { listing: Listing }) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const offers = useOffers(session?.user.userId ?? '');
  if (!session) return null;
  const userId = session.user.userId;
  const isOwner = userId === listing.sellerId;
  const mine = latestOfferForListing(offers, listing.listingId);
  const roundsUsed = mine && mine.buyerId === userId ? (mine.buyerRoundCount ?? 0) : 0;
  const outOfRounds = roundsUsed >= MAX_ROUNDS;
  const canSend = !isOwner && listing.status === 'OPEN' && !outOfRounds;

  return (
    <div className="flex flex-col gap-3">
      {isOwner ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">Đây là tin của bạn.</p>
      ) : (
        <>
          <Button disabled={!canSend} onClick={() => setOpen(true)}>
            Gửi đề xuất giá
          </Button>
          {listing.status !== 'OPEN' && (
            <p role="status" className="text-sm text-amber-800">
              {listing.status === 'RESERVED'
                ? 'Tin này đang được người khác đặt mua nên chưa nhận đề xuất mới. Nếu đơn bị hủy, tin sẽ mở lại.'
                : 'Tin này đã kết thúc, không nhận đề xuất.'}
            </p>
          )}
          {outOfRounds && listing.status === 'OPEN' && (
            <p role="status" className="text-sm text-amber-800">
              Bạn đã dùng hết {MAX_ROUNDS} lượt thương lượng cho tin này.
            </p>
          )}
          <SendOfferDialog listing={listing} open={open} onOpenChange={setOpen} />
        </>
      )}
      {mine && <OfferCard offer={mine} userId={userId} />}
      <RespondByCode />
      {!isOwner && mine?.status === 'PENDING' && (
        <p className="text-xs text-slate-500">
          Hệ thống chưa gửi thông báo khi người bán phản hồi. Nếu người bán đã chấp nhận, bấm Đặt
          hàng bên dưới.
        </p>
      )}
      {!isOwner && mine && mine.status === 'PENDING' && mine.buyerId === userId && (
        <Link to={`/checkout/${mine.offerId}`} className="text-sm text-emerald-700 underline">
          Người bán đã chấp nhận? Đặt hàng
        </Link>
      )}
    </div>
  );
}
