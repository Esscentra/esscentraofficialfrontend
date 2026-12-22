import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/utils';
import {
  COURSE_LABEL,
  createClass,
  defaultProvider,
  providerOptions,
  updateClass,
  type AcademyClass,
  type Batch,
  type ClassInput,
  type MeetingMakers,
} from '@/lib/academyApi';

/** A moment as IST date and time inputs, whatever time zone this computer is in. */
const toIst = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
};

const blank = (batchId: string, makers: MeetingMakers): ClassInput => ({
  title: '',
  batchId,
  date: '',
  time: '',
  durationMinutes: 120,
  meetingProvider: defaultProvider(makers),
  joinUrl: '',
});

/** Schedule a class, or edit one. All times are IST. */
export function ClassFormModal({
  open,
  onClose,
  editing,
  batches,
  makers,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing: AcademyClass | null;
  batches: Batch[];
  makers: MeetingMakers;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<ClassInput>(blank('', { meet: false, zoom: false }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // One key per opened form, so a retry after a timeout can't schedule the class twice.
  const key = useRef('');

  const choices = batches.filter((b) => b.status === 'ACTIVE' || b._id === editing?.batchId?._id);
  // The marks belong to whoever was in the batch at that time.
  const locked = !!editing && editing.attendance.marked > 0;

  useEffect(() => {
    if (!open) return;
    key.current = crypto.randomUUID();
    setError('');
    setForm(
      editing
        ? {
            title: editing.title,
            batchId: editing.batchId?._id ?? '',
            ...toIst(editing.startsAt),
            durationMinutes: editing.durationMinutes,
            meetingProvider: editing.meetingProvider,
            joinUrl: editing.meetingProvider === 'LINK' ? (editing.joinUrl ?? '') : '',
            // A class from before batch links, still on its own pasted link, keeps it until changed.
            recordingUrl: editing.recordingUrl ?? '',
          }
        : blank(choices[0]?._id ?? '', makers),
    );
    // Only when the form opens: a background refresh must not wipe what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const batchLink = batches.find((b) => b._id === form.batchId)?.meetingUrl;
  const set = <K extends keyof ClassInput>(k: K, v: ClassInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const ready = form.title.trim().length >= 3 && !!form.batchId && !!form.date && !!form.time && form.durationMinutes >= 15;

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    const body: ClassInput = {
      ...form,
      title: form.title.trim(),
      joinUrl: form.meetingProvider === 'LINK' ? form.joinUrl?.trim() : undefined,
      // Only when changed: a recording Google adds while this form is open must not be wiped.
      recordingUrl: editing && form.recordingUrl?.trim() !== (editing.recordingUrl ?? '') ? form.recordingUrl?.trim() : undefined,
    };
    try {
      if (editing) await updateClass(editing._id, body);
      else await createClass({ ...body, idempotencyKey: key.current });
      toast.success(editing ? 'Class updated' : 'Class scheduled');
      onSaved();
    } catch (e) {
      // "joinUrl: Paste a…" names the API field; the admin only needs the sentence.
      setError(getErrorMessage(e).replace(/^[a-zA-Z]+: /, ''));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={() => !busy && onClose()} title={editing ? 'Edit class' : 'Schedule a class'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Input
          label="Title"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="e.g. Session 1: planning your website"
          maxLength={120}
          required
        />
        <Select
          label="Batch"
          aria-label="Batch"
          value={form.batchId}
          disabled={locked}
          onChange={(e) => set('batchId', e.target.value)}
          options={choices.map((b) => ({ value: b._id, label: `${b.name} (${COURSE_LABEL[b.course]})` }))}
        />
        <div className="grid gap-4 sm:grid-cols-[1.5fr_1.1fr_0.9fr]">
          <Input label="Date" type="date" value={form.date} disabled={locked} onChange={(e) => set('date', e.target.value)} required />
          <Input label="Start (IST)" type="time" value={form.time} disabled={locked} onChange={(e) => set('time', e.target.value)} required />
          <Input
            label="Minutes"
            type="number"
            min={15}
            max={480}
            value={form.durationMinutes || ''}
            onChange={(e) => set('durationMinutes', Number(e.target.value))}
            required
          />
        </div>
        {locked && <p className="text-xs text-slate-400">Attendance is marked, so the batch and start time can't change.</p>}

        <Select
          label="Meeting"
          aria-label="Meeting"
          value={form.meetingProvider}
          onChange={(e) => set('meetingProvider', e.target.value as ClassInput['meetingProvider'])}
          options={providerOptions(makers, form.meetingProvider)}
        />
        {form.meetingProvider === 'MEET' && (
          <p className="-mt-2 break-all text-xs text-slate-400">
            {batchLink
              ? `Learners join ${batchLink}`
              : makers.meet
                ? 'A Google Meet link is made for this batch when you save, and every session of the batch uses it.'
                : 'This batch has no Google Meet link yet. Add one on the Batches page, or choose "A different link for this class".'}
          </p>
        )}
        {form.meetingProvider === 'LINK' && (
          <Input
            label="Meeting link"
            type="url"
            value={form.joinUrl ?? ''}
            onChange={(e) => set('joinUrl', e.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            hint="The participant (join) link. You can add it later."
          />
        )}

        {editing && new Date(editing.startsAt) < new Date() && (
          <Input
            label="Recording link"
            type="url"
            value={form.recordingUrl ?? ''}
            onChange={(e) => set('recordingUrl', e.target.value)}
            placeholder="https://…"
            hint="Google Meet recordings are added automatically. Paste a link here only to add or replace one yourself."
          />
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Close
          </Button>
          <Button type="submit" loading={busy} disabled={!ready}>
            {editing ? 'Save changes' : 'Schedule class'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
