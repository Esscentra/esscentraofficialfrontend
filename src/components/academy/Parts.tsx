import { Button } from '@/components/ui/Button';
import type { AttendanceTotals } from '@/lib/academyApi';
import { cn } from '@/lib/utils';

/* Small pieces shared by the E-Academy pages. */

/** Previous / Next under a list. Nothing while there is one page. */
export function Pager({
  page,
  pages,
  total,
  noun,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  noun: string;
  onPage: (p: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <p className="text-xs text-slate-500">
        Page {page} of {pages} · {total.toLocaleString('en-IN')} {noun}
      </p>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}

/** Attendance as a bar and "6 of 8". */
export function AttendanceMeter({ totals, noun }: { totals: AttendanceTotals; noun: string }) {
  if (totals.percentage === null) return <span className="text-sm text-slate-500">Not marked yet</span>;
  const p = totals.percentage;
  return (
    <div className="w-40">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold tabular-nums text-white">{p}%</span>
        <span className="text-xs text-slate-400">
          {totals.present + totals.late} of {totals.marked} {noun}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div
          className={cn('h-full rounded-full', p >= 75 ? 'bg-emerald-400' : p >= 50 ? 'bg-amber-400' : 'bg-rose-400')}
          style={{ width: `${p}%` }}
        />
      </div>
    </div>
  );
}
