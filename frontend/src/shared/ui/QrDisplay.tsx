import { QRCodeSVG } from 'qrcode.react';

export function QrDisplay({
  value,
  size = 192,
  caption,
}: {
  value: string;
  size?: number;
  caption?: string;
}) {
  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="rounded-lg bg-white p-3 shadow-sm">
        <QRCodeSVG value={value} size={size} role="img" aria-label="Mã QR" />
      </div>
      {caption && <figcaption className="text-sm text-slate-600">{caption}</figcaption>}
    </figure>
  );
}
