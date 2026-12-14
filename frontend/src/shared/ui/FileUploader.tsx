import { useId, useRef, useState } from 'react';
import { uploadFile } from '@/shared/lib/upload';
import { Button } from './Button';

interface Item {
  id: string;
  file: File;
  percent: number;
  error: string | null;
}

interface FileUploaderProps {
  label: string;
  kind: 'video' | 'image' | 'media';
  /** URL đã tải lên (hoặc dán tay). */
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
  error?: string | undefined;
  hint?: string;
}

/**
 * Chọn tệp, hiện tiến trình, cho thử lại khi lỗi. Kết quả chỉ là URL (xem `shared/lib/upload`: hiện là bản mô phỏng).
 * Cho phép dán URL có sẵn vì backend chưa cấp endpoint tải lên.
 */
export function FileUploader({
  label,
  kind,
  value,
  onChange,
  max = 1,
  error,
  hint,
}: FileUploaderProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [pasted, setPasted] = useState('');
  const full = value.length + items.filter((i) => !i.error).length >= max;

  async function start(item: Item, current: string[]) {
    setItems((all) => all.map((i) => (i.id === item.id ? { ...i, error: null, percent: 0 } : i)));
    try {
      const url = await uploadFile(item.file, (percent) =>
        setItems((all) => all.map((i) => (i.id === item.id ? { ...i, percent } : i))),
      );
      setItems((all) => all.filter((i) => i.id !== item.id));
      onChange([...current, url]);
    } catch (e) {
      setItems((all) =>
        all.map((i) =>
          i.id === item.id
            ? { ...i, error: e instanceof Error ? e.message : 'Tải lên thất bại.' }
            : i,
        ),
      );
    }
  }

  function onPick(files: FileList | null) {
    if (!files) return;
    const room = Math.max(0, max - value.length - items.length);
    const picked = Array.from(files).slice(0, room);
    const fresh = picked.map((file) => ({
      id: crypto.randomUUID(),
      file,
      percent: 0,
      error: null,
    }));
    setItems((all) => [...all, ...fresh]);
    // Các tệp tải song song nhưng cùng ghi vào một danh sách nên tải lần lượt để không ghi đè nhau.
    void (async () => {
      let acc = value;
      for (const item of fresh) {
        let url: string | null = null;
        try {
          url = await uploadFile(item.file, (percent) =>
            setItems((all) => all.map((i) => (i.id === item.id ? { ...i, percent } : i))),
          );
        } catch (e) {
          setItems((all) =>
            all.map((i) =>
              i.id === item.id
                ? { ...i, error: e instanceof Error ? e.message : 'Tải lên thất bại.' }
                : i,
            ),
          );
        }
        if (url) {
          acc = [...acc, url];
          setItems((all) => all.filter((i) => i.id !== item.id));
          onChange(acc);
        }
      }
    })();
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-slate-700" id={`${inputId}-label`}>
        {label}
      </span>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}

      <ul className="flex flex-col gap-2">
        {value.map((url) => (
          <li
            key={url}
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <span className="min-w-0 truncate" title={url}>
              {decodeURIComponent(url.split('/').pop() ?? url)}
            </span>
            <Button variant="ghost" onClick={() => onChange(value.filter((u) => u !== url))}>
              Xóa
            </Button>
          </li>
        ))}
        {items.map((i) => (
          <li
            key={i.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <span className="min-w-0 truncate">{i.file.name}</span>
            {i.error ? (
              <span className="flex items-center gap-2 text-red-700">
                {i.error}
                <Button variant="secondary" onClick={() => void start(i, value)}>
                  Thử lại
                </Button>
              </span>
            ) : (
              <progress
                className="w-24"
                max={100}
                value={i.percent}
                aria-label={`Đang tải ${i.file.name}`}
              />
            )}
          </li>
        ))}
      </ul>

      {!full && (
        <div className="flex flex-col gap-2">
          <input
            ref={fileRef}
            id={inputId}
            type="file"
            accept={
              kind === 'video'
                ? 'video/mp4,video/webm'
                : kind === 'image'
                  ? 'image/jpeg,image/png,image/webp'
                  : 'image/jpeg,image/png,image/webp,video/mp4,video/webm'
            }
            multiple={max > 1}
            aria-labelledby={`${inputId}-label`}
            className="text-sm"
            onChange={(e) => onPick(e.target.files)}
          />
          <div className="flex gap-2">
            <input
              type="url"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder="Hoặc dán đường dẫn https://…"
              aria-label={`Dán đường dẫn cho ${label}`}
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-base"
            />
            <Button
              variant="secondary"
              disabled={!/^https?:\/\//.test(pasted.trim())}
              onClick={() => {
                onChange([...value, pasted.trim()]);
                setPasted('');
              }}
            >
              Thêm
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
