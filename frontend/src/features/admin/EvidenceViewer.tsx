import { useState } from 'react';
import { formatDateTime } from '@/shared/lib/time';
import { Dialog } from '@/shared/ui/Dialog';
import { EVIDENCE_LABEL } from '@/features/disputes/labels';
import type { components } from '@passbox/contracts/api-types';

type Evidence = components['schemas']['EvidenceDto'];

const IMAGE_RE = /\.(png|jpe?g|gif|webp|avif)(\?|#|$)/i;
const VIDEO_RE = /\.(mp4|webm|mov|m4v)(\?|#|$)/i;

/** Chỉ chấp nhận http(s) để không nhúng URL lạ (javascript:, data:) từ dữ liệu người dùng. */
function safeUrl(u: string): string | null {
  try {
    const p = new URL(u);
    return p.protocol === 'https:' || p.protocol === 'http:' ? p.toString() : null;
  } catch {
    return null;
  }
}

function kindOf(e: Evidence): 'image' | 'video' | 'other' {
  if (e.type === 'BUYER_VIDEO' || VIDEO_RE.test(e.url)) return 'video';
  if (e.type === 'PHOTO' || e.type === 'CHECKIN_PHOTO' || IMAGE_RE.test(e.url)) return 'image';
  return 'other';
}

/** Lưới bằng chứng: ảnh bấm mở lớp phủ phóng to, video phát ngay tại chỗ, loại khác là liên kết. */
export function EvidenceViewer({ evidences }: { evidences: Evidence[] }) {
  const [open, setOpen] = useState<Evidence | null>(null);
  if (evidences.length === 0) {
    return <p className="text-sm text-slate-600">Chưa có bằng chứng nào.</p>;
  }
  const sorted = [...evidences].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const openUrl = open ? safeUrl(open.url) : null;
  return (
    <>
      <ul aria-label="Bằng chứng" className="flex flex-col gap-3">
        {sorted.map((e) => {
          const url = safeUrl(e.url);
          const kind = kindOf(e);
          return (
            <li
              key={e.evidenceId}
              className="flex flex-col gap-1 rounded-lg border border-slate-200 p-2 text-sm"
            >
              <p className="flex flex-wrap justify-between gap-1">
                <b>{EVIDENCE_LABEL[e.type]}</b>
                <span className="text-xs text-slate-500">
                  {e.uploadedBy} · {formatDateTime(e.createdAt)}
                </span>
              </p>
              {e.note && <p className="text-slate-700">{e.note}</p>}
              {!url ? (
                <p className="text-xs text-red-700">Đường dẫn không hợp lệ nên không hiển thị.</p>
              ) : kind === 'video' ? (
                <video
                  controls
                  preload="metadata"
                  src={url}
                  className="max-h-64 w-full rounded bg-black"
                  aria-label={`Video ${e.evidenceId}`}
                />
              ) : kind === 'image' ? (
                <button
                  type="button"
                  onClick={() => setOpen(e)}
                  className="min-h-11 text-left"
                  aria-label={`Phóng to ảnh ${e.evidenceId}`}
                >
                  <img
                    src={url}
                    alt={`${EVIDENCE_LABEL[e.type]} ${e.evidenceId}`}
                    loading="lazy"
                    className="max-h-48 rounded object-contain"
                  />
                </button>
              ) : (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="min-h-11 py-2 text-emerald-700 underline"
                >
                  Mở tệp
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)} title="Xem ảnh bằng chứng">
        {openUrl && (
          <img
            src={openUrl}
            alt="Ảnh bằng chứng phóng to"
            className="max-h-[70vh] w-full object-contain"
          />
        )}
      </Dialog>
    </>
  );
}
