import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { cn, getErrorMessage } from '@/lib/utils';
import { createClass, defaultProvider, providerOptions, updateBatch, type Batch, type ClassInput, type MeetingMakers } from '@/lib/academyApi';

/* Plan a batch's whole run at once: pick the first day, the weekdays and the time,
   and every session is scheduled. Each one can still be moved on its own later. */

const DAYS = [
  { n: 1, short: 'Mon' },
  { n: 2, short: 'Tue' },
  { n: 3, short: 'Wed' },
  { n: 4, short: 'Thu' },
  { n: 5, short: 'Fri' },
  { n: 6, short: 'Sat' },
  { n: 0, short: 'Sun' },
];

/** Today in IST, as YYYY-MM-DD. */
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** The next `count` dates from `start` (inclusive) that fall on one of `days`. Dates are plain calendar days. */
export function sessionDates(start: string, days: number[], count: number): string[] {
  if (!start || days.length === 0 || count < 1) return [];
  const out: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  for (let i = 0; out.length < count && i < 400; i++, d.setUTCDate(d.getUTCDate() + 1)) {
    if (days.includes(d.getUTCDay())) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

const label = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function PlanSessionsModal({
  open,
  batch,
  makers,
  onClose,
  onDone,
}: {
  open: boolean;
  batch: Batch | null;
  makers: MeetingMakers;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [start, setStart] = useState('');
  const [days, setDays] = useState<number[]>([6, 1]);
  const [time, setTime] = useState('10:00');
  const [minutes, setMinutes] = useState(120);
  const [count, setCount] = useState(8);
  const [prefix, setPrefix] = useState('Session');
  const [provider, setProvider] = useState<ClassInput['meetingProvider']>('LINK');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState('');
  // One key per session for as long as the window is open, so retrying never schedules a session twice.
  const keys = useRef<string[]>([]);

  useEffect(() => {
    if (!open) return;
    keys.current = [];
    setDone(0);
    setError('');
    setStart(todayIst());
    setProvider(defaultProvider(makers));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, makers.meet, makers.zoom]);

  const dates = useMemo(() => sessionDates(start, days, count), [start, days, count]);
  // No link on the batch and Google not connected: ask for the batch's link here, once.
  const needsBatchLink = provider === 'MEET' && !batch?.meetingUrl && !makers.meet;
  const ready = !!batch && (!needsBatchLink || /^https:\/\/\S+$/.test(link.trim())) && dates.length === count && !!time && minutes >= 15 && count >= 1 && count <= 40 && prefix.trim().length >= 2;

  const submit = async () => {
    if (!ready || busy || !batch) return;
    setBusy(true);
    setError('');
    let made = done;
    try {
      if (needsBatchLink && done === 0) await updateBatch(batch._id, { meetingUrl: link.trim() });
      for (let i = done; i < dates.length; i++) {
        keys.current[i] ??= crypto.randomUUID();
        await createClass({
          title: `${prefix.trim()} ${i + 1}`,
          batchId: batch._id,
          date: dates[i],
          time,
          durationMinutes: minutes,
          meetingProvider: provider,
          joinUrl: provider === 'LINK' ? link.trim() || undefined : undefined,
          idempotencyKey: keys.current[i],
        });
        made = i + 1;
        setDone(made);
      }
      toast.success(`${made} sessions scheduled`, `${batch.name} learners see them on their profile now.`);
      onDone();
    } catch (e) {
      setError(
        `${made} of ${dates.length} sessions are scheduled. ${prefix.trim()} ${made + 1} on ${label(dates[made])} wasn't: ${getErrorMessage(e).replace(/^[a-zA-Z]+: /, '')} Press Continue to try again, or Close and schedule the rest from Classes.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const toggle = (n: number) => setDays((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n]));
  const locked = busy || done > 0;

  return (
    <Modal open={open} onClose={() => !busy && onClose()} title={`Plan sessions${batch ? ` for ${batch.name}` : ''}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="text-sm leading-relaxed text-slate-300">
          Every session is added to this batch and shows on each learner's profile straight away. You can move or cancel any of them later. Times are IST.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First day" type="date" value={start} min={todayIst()} disabled={locked} onChange={(e) => setStart(e.target.value)} required />
          <Input label="Start (IST)" type="time" value={time} disabled={locked} onChange={(e) => setTime(e.target.value)} required />
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-200">Class days</legend>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d) => (
              <button
                key={d.n}
                type="button"
                aria-pressed={days.includes(d.n)}
                disabled={locked}
                onClick={() => toggle(d.n)}
                className={cn(
                  'h-10 min-w-[52px] rounded-lg border px-3 text-sm font-semibold transition disabled:opacity-60',
                  days.includes(d.n) ? 'border-brand-400 bg-brand-500/20 text-white' : 'border-white/10 text-slate-400 hover:border-white/25 hover:text-white',
                )}
              >
                {d.short}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Sessions" type="number" min={1} max={40} value={count || ''} disabled={locked} onChange={(e) => setCount(Number(e.target.value))} required />
          <Input label="Minutes each" type="number" min={15} max={480} value={minutes || ''} disabled={locked} onChange={(e) => setMinutes(Number(e.target.value))} required />
          <Input label="Name" value={prefix} disabled={locked} onChange={(e) => setPrefix(e.target.value)} maxLength={80} hint={`"${prefix.trim() || 'Session'} 1", "… 2"`} />
        </div>
        <Select
          label="Meeting"
          aria-label="Meeting"
          value={provider}
          disabled={locked}
          onChange={(e) => setProvider(e.target.value as ClassInput['meetingProvider'])}
          options={providerOptions(makers, provider)}
        />
        {provider === 'MEET' && !needsBatchLink && (
          <p className="-mt-2 break-all text-xs text-slate-400">
            {batch?.meetingUrl
              ? `Every session uses ${batch.meetingUrl}`
              : 'A Google Meet link is made for this batch, and every session uses it. Other batches get their own.'}
          </p>
        )}
        {needsBatchLink && (
          <Input
            label="Google Meet link for this batch"
            type="url"
            value={link}
            disabled={locked}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            hint="Make one at meet.google.com (New meeting → Create a meeting for later). Every session of this batch uses it; other batches need their own."
            required
          />
        )}
        {provider === 'LINK' && (
          <Input
            label="Meeting link (optional)"
            type="url"
            value={link}
            disabled={locked}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            hint="Used by these sessions only."
          />
        )}

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {dates.length === count ? `${count} sessions` : 'Choose at least one class day'}
          </p>
          <ol className="mt-2 grid gap-1.5 text-sm text-slate-200 sm:grid-cols-2">
            {dates.map((d, i) => (
              <li key={d} className={cn('flex items-center gap-2 tabular-nums', i < done && 'text-emerald-300')}>
                <span className="w-6 text-right text-xs text-slate-500">{i + 1}.</span> {label(d)}, {time}
                {i < done ? ' ✓' : ''}
              </li>
            ))}
          </ol>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 pt-1">
          <Button type="button" variant="secondary" onClick={done > 0 ? onDone : onClose} disabled={busy}>
            {done > 0 ? 'Close' : 'Cancel'}
          </Button>
          <Button type="submit" loading={busy} disabled={!ready}>
            {done > 0 ? 'Continue' : `Schedule ${dates.length || ''} sessions`}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
