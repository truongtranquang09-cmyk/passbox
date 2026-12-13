import { cn } from '@/shared/lib/cn';

export function Stepper({ steps, current }: { steps: readonly string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-2 text-xs" aria-label="Các bước">
      {steps.map((s, i) => (
        <li
          key={s}
          aria-current={i === current ? 'step' : undefined}
          className="flex items-center gap-2"
        >
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-full font-medium',
              i < current && 'bg-emerald-700 text-white',
              i === current && 'border-2 border-emerald-600 text-emerald-700',
              i > current && 'bg-slate-200 text-slate-500',
            )}
          >
            {i + 1}
          </span>
          <span
            className={cn(
              i === current ? 'font-medium text-slate-900' : 'hidden text-slate-500 sm:inline',
            )}
          >
            {s}
          </span>
          {i < steps.length - 1 && <span aria-hidden className="h-px w-4 bg-slate-300" />}
        </li>
      ))}
    </ol>
  );
}
