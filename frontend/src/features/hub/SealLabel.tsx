import { useRef } from 'react';
import { ApiError } from '@/shared/api/errors';
import { Button } from '@/shared/ui/Button';
import { ErrorState, LoadingState } from '@/shared/ui/States';
import { useSealLabel } from './hooks';

/** Khổ tem nhiệt 80 mm; ghép trước nội dung server trả về, vẫn chạy trong iframe không có quyền chạy script. */
const PAGE_CSS =
  '<style>@page{size:80mm auto;margin:2mm}body{margin:0;font-family:sans-serif}</style>';

/**
 * Hiển thị `printableHtml` của server trong iframe sandbox (không dùng dangerouslySetInnerHTML).
 * `allow-same-origin` + `allow-modals` đủ để gọi print() mà vẫn cấm chạy script trong tem.
 */
export function SealLabel({ orderId }: { orderId: string }) {
  const label = useSealLabel(orderId, true);
  const frame = useRef<HTMLIFrameElement>(null);

  if (label.isPending) return <LoadingState label="Đang tạo tem…" />;
  if (label.isError) {
    return (
      <ErrorState
        error={label.error instanceof ApiError ? label.error : new Error('Không lấy được tem')}
        onRetry={() => void label.refetch()}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <iframe
        ref={frame}
        title="Tem niêm phong"
        sandbox="allow-same-origin allow-modals"
        srcDoc={PAGE_CSS + label.data.printableHtml}
        className="h-64 w-full rounded-lg border border-slate-200 bg-white"
      />
      <p className="text-sm text-slate-600">
        Mã tem <b>{label.data.sealCode}</b> · Ngăn <b>{label.data.slotCode}</b> · Mã vạch{' '}
        {label.data.barcodeValue}
      </p>
      <Button onClick={() => frame.current?.contentWindow?.print()}>In tem</Button>
    </div>
  );
}
