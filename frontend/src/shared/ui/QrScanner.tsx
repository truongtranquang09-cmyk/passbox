import '@/shared/lib/zxing';
import { Scanner } from '@yudiel/react-qr-scanner';
import { useState } from 'react';
import { Button } from './Button';
import { Input } from './Field';

interface QrScannerProps {
  onResult: (text: string) => void;
  /** Nhãn ô nhập tay dự phòng khi camera không đọc được. */
  manualLabel?: string;
}

/** Quét QR bằng camera (cần HTTPS) kèm ô nhập tay làm phương án dự phòng. */
export function QrScanner({ onResult, manualLabel = 'Nhập mã thủ công' }: QrScannerProps) {
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const secure = typeof window === 'undefined' || window.isSecureContext;

  return (
    <div className="flex flex-col gap-3">
      {secure && !cameraError ? (
        <div className="overflow-hidden rounded-xl">
          <Scanner
            onScan={(codes) => {
              const text = codes[0]?.rawValue;
              if (text) onResult(text);
            }}
            onError={(e) => setCameraError(e instanceof Error ? e.message : 'Không mở được camera')}
          />
        </div>
      ) : (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {secure ? `Không mở được camera: ${cameraError}.` : 'Camera chỉ hoạt động qua HTTPS.'} Hãy
          nhập mã thủ công bên dưới.
        </p>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = manual.trim();
          if (v) onResult(v);
        }}
      >
        <div className="flex-1">
          <Input label={manualLabel} value={manual} onChange={(e) => setManual(e.target.value)} />
        </div>
        <Button type="submit" disabled={!manual.trim()}>
          Xác nhận
        </Button>
      </form>
    </div>
  );
}
