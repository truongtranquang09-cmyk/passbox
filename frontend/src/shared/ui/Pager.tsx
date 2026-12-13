import { Button } from './Button';

export function Pager({
  page,
  totalPages,
  totalElements,
  unit,
  onChange,
}: {
  page: number;
  totalPages: number;
  totalElements: number;
  unit: string;
  onChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Phân trang" className="flex items-center justify-between gap-2">
      <Button
        variant="secondary"
        disabled={page === 0}
        onClick={() => onChange(Math.max(0, page - 1))}
      >
        Trước
      </Button>
      <span className="text-center text-sm text-slate-600">
        Trang {page + 1}/{Math.max(1, totalPages)} · {totalElements} {unit}
      </span>
      <Button
        variant="secondary"
        disabled={page + 1 >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Sau
      </Button>
    </nav>
  );
}
