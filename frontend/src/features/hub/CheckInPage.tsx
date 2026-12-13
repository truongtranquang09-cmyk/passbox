import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { useSession } from '@/shared/api/session';
import { formatDateTime } from '@/shared/lib/time';
import { Button } from '@/shared/ui/Button';
import { Countdown } from '@/shared/ui/Countdown';
import { Dialog } from '@/shared/ui/Dialog';
import { FileUploader } from '@/shared/ui/FileUploader';
import { Input, Select, Textarea } from '@/shared/ui/Field';
import { LoadingState } from '@/shared/ui/States';
import { useToast } from '@/shared/ui/toast';
import { useHubs, useListing } from '@/features/listings/hooks';
import { useOrder, type Order } from '@/features/orders/hooks';
import { fittingSlots, useHubCheckIn, useRejectCheckIn } from './hooks';
import { HubOrderCard } from './HubOrderCard';
import { SealLabel } from './SealLabel';

const REFRESH_CODES = ['DEADLINE_PASSED', 'INVALID_TRANSITION'];

/** /hub/check-in/:orderId (UC14): chọn ngăn, bắt buộc có ảnh/video tình trạng, nhập kho; hoặc từ chối nhập kho. */
export function CheckInPage() {
  const { orderId = '' } = useParams();
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Nhập kho</h1>
      <HubOrderCard orderId={orderId}>{(o) => <CheckInForm order={o} />}</HubOrderCard>
    </div>
  );
}

function CheckInForm({ order }: { order: Order }) {
  const session = useSession();
  const { notify } = useToast();
  const checkIn = useHubCheckIn(order.orderId);
  const orderQuery = useOrder(order.orderId);
  const listing = useListing(order.listingId, { silent: true });
  const hubId = order.hubId ?? session?.user.hubId ?? '';
  // Không có GET /hubs/{id}: tìm Hub của đơn quanh vị trí món hàng (lúc đặt hàng Hub được chọn trong 5 km quanh đó).
  const hubs = useHubs(listing.data?.location ?? null, 5);
  const hub = hubs.data?.items.find((h) => h.hubId === hubId);
  const slots = listing.data ? fittingSlots(hub?.slots, listing.data.sizeClass) : [];

  const [slotId, setSlotId] = useState('');
  const [manualSlot, setManualSlot] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [touched, setTouched] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const slot = slots.length > 0 ? slotId : manualSlot.trim();
  const err = checkIn.error instanceof ApiError ? checkIn.error : null;

  if (listing.isPending && !!order.listingId) return <LoadingState />;

  if (checkIn.data) {
    return (
      <section
        aria-label="Kết quả nhập kho"
        className="flex flex-col gap-3 rounded-xl bg-emerald-50 p-4"
      >
        <p role="status" className="text-lg font-semibold text-emerald-800">
          Đã nhập kho
        </p>
        <p>
          Mã tem: <b>{checkIn.data.sealCode}</b>
        </p>
        <p className="text-sm">
          Hạn người mua nhận hàng: {formatDateTime(checkIn.data.pickupDeadline)}
        </p>
        <Countdown deadline={checkIn.data.pickupDeadline} label="Còn" />
        <SealLabel orderId={order.orderId} />
        <Link to="/hub" className="text-center text-sm underline">
          Quay lại quét mã
        </Link>
      </section>
    );
  }

  const stateBlocked = orderQuery.data && orderQuery.data.status !== 'ESCROWED';

  return (
    <>
      {stateBlocked && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Đơn đang ở trạng thái không nhập kho được.{' '}
          <Link to="/hub" className="underline">
            Quay lại
          </Link>
        </p>
      )}
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (!slot || photos.length === 0) return;
          checkIn.mutate(
            { hubId, slotId: slot, photos },
            { onSuccess: () => notify('Đã nhập kho.', 'success') },
          );
        }}
      >
        {slots.length > 0 ? (
          <Select
            label="Ngăn chứa"
            hint={`Hàng cỡ ${listing.data?.sizeClass ?? ''}: chỉ hiện ngăn trống không nhỏ hơn cỡ hàng`}
            value={slotId}
            onChange={(e) => setSlotId(e.target.value)}
            error={touched && !slot ? 'Vui lòng chọn ngăn' : undefined}
            options={[
              { value: '', label: 'Chọn ngăn' },
              ...slots.map((s) => ({ value: s.slotId, label: `${s.code} (cỡ ${s.size})` })),
            ]}
          />
        ) : (
          <Input
            label="Mã ngăn (slotId)"
            hint="Không tải được danh sách ngăn của Hub, hãy nhập tay."
            value={manualSlot}
            onChange={(e) => setManualSlot(e.target.value)}
            error={touched && !slot ? 'Vui lòng nhập mã ngăn' : undefined}
          />
        )}
        <FileUploader
          label="Ảnh hoặc video tình trạng khi nhập kho (bắt buộc)"
          kind="media"
          max={8}
          value={photos}
          onChange={setPhotos}
          error={touched && photos.length === 0 ? 'Cần ít nhất một ảnh hoặc video' : undefined}
        />
        {err && (
          <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            <p>{err.userMessage}</p>
            {REFRESH_CODES.includes(err.code) && <p>Đã tải lại trạng thái đơn.</p>}
          </div>
        )}
        <Button
          type="submit"
          loading={checkIn.isPending}
          disabled={!!stateBlocked}
          className="min-h-14 text-base"
        >
          Nhập kho
        </Button>
        <Button
          variant="danger"
          disabled={!!stateBlocked}
          onClick={() => setRejectOpen(true)}
          className="min-h-14 text-base"
        >
          Từ chối nhập kho
        </Button>
      </form>
      <RejectDialog orderId={order.orderId} open={rejectOpen} onOpenChange={setRejectOpen} />
    </>
  );
}

function RejectDialog({
  orderId,
  open,
  onOpenChange,
}: {
  orderId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Từ chối nhập kho"
      description="Dùng khi ngoại quan không khớp mô tả. Hệ thống lập biên bản và chuyển đơn sang tranh chấp."
    >
      <RejectForm orderId={orderId} onClose={() => onOpenChange(false)} />
    </Dialog>
  );
}

function RejectForm({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const { notify } = useToast();
  const reject = useRejectCheckIn(orderId);
  const [reason, setReason] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [touched, setTouched] = useState(false);
  const err = reject.error instanceof ApiError ? reject.error : null;
  const reasonError = touched && reason.trim().length < 5 ? 'Lý do tối thiểu 5 ký tự' : undefined;
  const photoError = touched && photos.length === 0 ? 'Cần ít nhất một ảnh hoặc video' : undefined;

  if (reject.data) {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="font-medium text-emerald-800">
          Đã lập biên bản. Mã tranh chấp: {reject.data.disputeId}
        </p>
        <Button onClick={onClose}>Đóng</Button>
      </div>
    );
  }

  if (step === 'confirm') {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm">
          Bạn chắc chắn từ chối nhập kho? Việc này đưa đơn sang tranh chấp và không hoàn tác được.
        </p>
        {err && (
          <p role="alert" className="text-sm text-red-700">
            {err.userMessage}
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setStep('form')}>
            Quay lại
          </Button>
          <Button
            variant="danger"
            loading={reject.isPending}
            onClick={() =>
              reject.mutate(
                { reason: reason.trim(), photos },
                { onSuccess: () => notify('Đã từ chối nhập kho.', 'warning') },
              )
            }
          >
            Xác nhận từ chối
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (reason.trim().length >= 5 && photos.length > 0) setStep('confirm');
      }}
    >
      <Textarea
        label="Lý do"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={reasonError}
      />
      <FileUploader
        label="Ảnh hoặc video bằng chứng"
        kind="media"
        max={8}
        value={photos}
        onChange={setPhotos}
        error={photoError}
      />
      <Button type="submit" variant="danger">
        Tiếp tục
      </Button>
    </form>
  );
}
