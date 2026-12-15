import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/utils';
import { COURSE_LABEL, COURSE_OPTIONS, createBatch, updateBatch, type Batch, type CourseId } from '@/lib/academyApi';

const EMPTY = { name: '', course: 'website' as CourseId, capacity: '10' };

/** Create, rename, resize, complete and reopen batches. */
export function BatchesModal({
  open,
  onClose,
  batches,
  onChanged,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  batches: Batch[];
  onChanged: () => void;
  /** Called with a batch just made, so the page can go straight on to planning its sessions. */
  onCreated?: (batch: Batch) => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState<Batch | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState<string | null>(null);

  const reset = () => {
    setEditing(null);
    setForm(EMPTY);
  };
  const capacity = Number(form.capacity);
  const valid = form.name.trim().length >= 2 && Number.isInteger(capacity) && capacity >= 1 && capacity <= 100;

  const run = async (key: string, work: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try {
      await work();
      toast.success(done);
      onChanged();
      return true;
    } catch (e) {
      toast.error('Could not save the batch', getErrorMessage(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!valid || busy) return;
    const name = form.name.trim();
    const ok = editing
      ? await run('form', () => updateBatch(editing._id, { name, capacity }), 'Batch updated')
      : await run(
          'form',
          async () => {
            const made = await createBatch({ name, course: form.course, capacity });
            onCreated?.(made);
          },
          'Batch created',
        );
    if (ok) reset();
  };

  return (
    <Modal open={open} onClose={onClose} title="Batches" size="xl">
      <form
        className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_190px_90px_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input
          label={editing ? 'Batch name' : 'New batch'}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="e.g. January 2027"
          maxLength={60}
        />
        <Select
          label="Program"
          aria-label="Program"
          value={form.course}
          disabled={!!editing}
          onChange={(e) => setForm({ ...form, course: e.target.value as CourseId })}
          options={COURSE_OPTIONS}
        />
        <Input
          label="Seats"
          type="number"
          min={1}
          max={100}
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: e.target.value })}
        />
        <div className="flex gap-2">
          <Button type="submit" loading={busy === 'form'} disabled={!valid}>
            {editing ? 'Save' : 'Create'}
          </Button>
          {editing && (
            <Button type="button" variant="ghost" onClick={reset}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      <div className="mt-6 border-t border-white/10 pt-2">
        {batches.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No batches yet. Create one to schedule its classes.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {batches.map((b) => (
              <li key={b._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-white">
                    <span className="break-words">{b.name}</span>
                    <StatusBadge tone={b.status === 'ACTIVE' ? 'green' : 'gray'}>
                      {b.status === 'ACTIVE' ? 'Active' : 'Completed'}
                    </StatusBadge>
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {COURSE_LABEL[b.course]} · {b.learners} of {b.capacity} seats taken
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditing(b);
                      setForm({ name: b.name, course: b.course, capacity: String(b.capacity) });
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === b._id}
                    disabled={busy !== null}
                    onClick={() =>
                      run(
                        b._id,
                        () => updateBatch(b._id, { status: b.status === 'ACTIVE' ? 'COMPLETED' : 'ACTIVE' }),
                        b.status === 'ACTIVE' ? 'Batch completed' : 'Batch reopened',
                      )
                    }
                  >
                    {b.status === 'ACTIVE' ? 'Mark completed' : 'Reopen'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-4 text-xs text-slate-500">To add a learner to a batch, open their application and choose it there.</p>
    </Modal>
  );
}
