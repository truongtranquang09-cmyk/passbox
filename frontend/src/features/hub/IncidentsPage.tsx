import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api/errors';
import { Button } from '@/shared/ui/Button';
import { FileUploader } from '@/shared/ui/FileUploader';
import { Select, Textarea } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast';
import { useIncidentReport, type IncidentType } from './hooks';
import { HubOrderCard } from './HubOrderCard';
import { OrderLookup, RecentOrders } from './OrderLookup';

export const INCIDENT_LABEL: Record<IncidentType, string> = {
  BUYER_REJECT_INSPECTION: 'Người mua từ chối nhận hàng khi kiểm tra',
  HIDDEN_DEFECT_RETURN_RECEIVED: 'Nhận lại hàng khiếu nại lỗi ẩn',
  HUB_LOST_OR_DAMAGED: 'Hàng mất hoặc hỏng khi Hub giữ',
};
const INCIDENT_TYPES = Object.keys(INCIDENT_LABEL) as IncidentType[];

/** /hub/incidents: chọn đơn để lập biên bản (UC19). */
export function IncidentsPage() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Biên bản sự cố</h1>
      <OrderLookup onFound={(id) => void navigate(`/hub/incidents/${id}`)} />
      <RecentOrders to={(id) => `/hub/incidents/${id}`} empty="Chưa có đơn nào tra cứu gần đây." />
    </div>
  );
}

/** /hub/incidents/:orderId */
export function IncidentFormPage() {
  const { orderId = '' } = useParams();
  const [params] = useSearchParams();
  const preset = params.get('type');
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Lập biên bản sự cố</h1>
      <HubOrderCard orderId={orderId}>
        {() => (
          <IncidentForm
            orderId={orderId}
            initial={
              INCIDENT_TYPES.includes(preset as IncidentType) ? (preset as IncidentType) : null
            }
          />
        )}
      </HubOrderCard>
    </div>
  );
}

function IncidentForm({ orderId, initial }: { orderId: string; initial: IncidentType | null }) {
  const { notify } = useToast();
  const report = useIncidentReport(orderId);
  const [type, setType] = useState<IncidentType | ''>(initial ?? '');
  const [reason, setReason] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [touched, setTouched] = useState(false);
  const err = report.error instanceof ApiError ? report.error : null;

  if (report.data) {
    return (
      <p role="status" className="rounded-lg bg-emerald-50 p-3 font-medium text-emerald-800">
        Đã lưu biên bản. Hồ sơ tranh chấp {report.data.disputeId} ở trạng thái {report.data.status}.
      </p>
    );
  }
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!type || reason.trim().length < 5 || photos.length === 0) return;
        report.mutate(
          { incidentType: type, reason: reason.trim(), photos },
          { onSuccess: () => notify('Đã lưu biên bản.', 'success') },
        );
      }}
    >
      <Select
        label="Loại sự cố"
        value={type}
        onChange={(e) => setType(e.target.value as IncidentType | '')}
        error={touched && !type ? 'Vui lòng chọn loại sự cố' : undefined}
        options={[
          { value: '', label: 'Chọn loại sự cố' },
          ...INCIDENT_TYPES.map((t) => ({ value: t, label: INCIDENT_LABEL[t] })),
        ]}
      />
      <Textarea
        label="Mô tả"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={touched && reason.trim().length < 5 ? 'Mô tả tối thiểu 5 ký tự' : undefined}
      />
      <FileUploader
        label="Ảnh hoặc video (bắt buộc)"
        kind="media"
        max={8}
        value={photos}
        onChange={setPhotos}
        error={touched && photos.length === 0 ? 'Cần ít nhất một ảnh hoặc video' : undefined}
      />
      {err && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {err.userMessage}
        </p>
      )}
      <Button type="submit" loading={report.isPending} className="min-h-14 text-base">
        Lưu biên bản
      </Button>
    </form>
  );
}
