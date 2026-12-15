import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightLeft, CalendarPlus, Copy, Trash2, Hourglass, Link2, Pencil, Plus, RefreshCw, UserMinus, UserPlus, Users, Video } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingCard } from '@/components/ui/LoadingCard';
import { useToast } from '@/components/ui/Toast';
import { ErrorState } from '@/components/finance/States';
import { AcademyHeader } from '@/components/academy/AcademyHeader';
import { BatchesModal } from '@/components/academy/BatchesModal';
import { ClassFormModal } from '@/components/academy/ClassFormModal';
import { PlanSessionsModal } from '@/components/academy/PlanSessionsModal';
import { useInvestorData as useData } from './investor/useInvestorData';
import { cn, getErrorMessage } from '@/lib/utils';
import {
  ACADEMY_PATH,
  deleteBatch,
  COURSE_LABEL,
  listApplications,
  listBatches,
  listClasses,
  makersOf,
  newBatchMeetLink,
  updateApplication,
  updateBatch,
  type AcademyClass,
  type ApplicationSummary,
  type Batch,
} from '@/lib/academyApi';

/* After payment a learner is Enrolled and waits here for a batch. The super admin
   makes batches, moves learners between them and plans each batch's sessions,
   which then show on every learner's profile on the website. */

const WAITING = 'none';

const ist = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...options });
const CLOCK = { hour: 'numeric', minute: '2-digit' } as const;
const shortDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function Seats({ b }: { b: Batch }) {
  const pct = Math.min(100, Math.round((b.learners / b.capacity) * 100));
  return (
    <div className="mt-3">
      <div className="flex justify-between text-xs text-slate-400">
        <span>
          {b.learners} of {b.capacity} seats
        </span>
        {b.learners >= b.capacity && <span className="font-semibold text-amber-300">Full</span>}
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
        <div className={cn('h-full rounded-full', b.learners >= b.capacity ? 'bg-amber-400' : 'bg-brand-500')} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** The batch's one Google Meet link: shown, copied, pasted or made anew. */
function BatchMeetLink({ batch, canMake, onChanged }: { batch: Batch; canMake: boolean; onChanged: () => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // The API only stores https Meet or Zoom links; checked again here before it becomes a link.
  const safeLink = /^https:\/\/[^\s]+$/i.test(batch.meetingUrl ?? '') ? batch.meetingUrl : undefined;

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError('');
    try {
      await work();
      toast.success(done, 'Every upcoming session of this batch uses it now.');
      setEditing(false);
      onChanged();
    } catch (e) {
      setError(getErrorMessage(e).replace(/^[a-zA-Z]+: /, ''));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-b border-white/5 px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-white">
          <Video className="h-4 w-4 text-brand-300" aria-hidden /> Google Meet
        </span>
        {safeLink ? (
          <a href={safeLink} target="_blank" rel="noreferrer" className="min-w-0 break-all text-sm text-brand-200 hover:text-white">
            {safeLink.replace(/^https:\/\//, '')}
          </a>
        ) : (
          <StatusBadge tone="amber">No link yet</StatusBadge>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {batch.meetingUrl && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                void navigator.clipboard.writeText(batch.meetingUrl as string).then(
                  () => toast.success('Meet link copied'),
                  () => toast.error('Could not copy', batch.meetingUrl),
                )
              }
            >
              <Copy /> Copy
            </Button>
          )}
          {canMake && (
            <Button size="sm" variant="ghost" loading={busy && !editing} disabled={busy} onClick={() => void run(() => newBatchMeetLink(batch._id), 'New Google Meet link made')}>
              <RefreshCw /> {batch.meetingUrl ? 'New link' : 'Make link'}
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setValue(batch.meetingUrl ?? '');
              setError('');
              setEditing((v) => !v);
            }}
          >
            <Link2 /> {batch.meetingUrl ? 'Change' : 'Paste link'}
          </Button>
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Every session of {batch.name} uses this one link. Each batch has its own.
        {!batch.meetingUrl && !canMake && ' Make one at meet.google.com (New meeting → Create a meeting for later) and paste it here.'}
      </p>
      {editing && (
        <form
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^https:\/\/[^\s]+$/i.test(value.trim())) return setError('Paste the full link, starting with https://meet.google.com/.');
            void run(() => updateBatch(batch._id, { meetingUrl: value.trim() }), 'Meet link saved');
          }}
        >
          <div className="min-w-[240px] flex-1">
            <Input label="Google Meet link" type="url" value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://meet.google.com/abc-defg-hij" required />
          </div>
          <Button type="submit" size="sm" loading={busy} disabled={!value.trim() || value.trim() === batch.meetingUrl}>
            Save link
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

/** The learners in one list, with checkboxes and one action for the ticked ones. */
function LearnerTable({
  rows,
  picked,
  onPick,
  empty,
}: {
  rows: ApplicationSummary[];
  picked: Set<string>;
  onPick: (next: Set<string>) => void;
  empty: string;
}) {
  if (rows.length === 0) return <p className="px-5 py-8 text-center text-sm text-slate-400">{empty}</p>;
  const all = rows.every((r) => picked.has(r.id));
  const flip = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onPick(next);
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-slate-400">
          <tr className="border-b border-white/5">
            <th className="w-12 px-5 py-3">
              <input
                type="checkbox"
                aria-label="Select everyone"
                className="h-4 w-4 accent-brand-500"
                checked={all}
                onChange={() => onPick(all ? new Set() : new Set(rows.map((r) => r.id)))}
              />
            </th>
            <th className="px-3 py-3 font-semibold">Learner</th>
            <th className="px-3 py-3 font-semibold">Program</th>
            <th className="px-3 py-3 font-semibold">Phone</th>
            <th className="px-3 py-3 font-semibold">Paid</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {rows.map((r) => (
            <tr key={r.id} className={cn('transition', picked.has(r.id) && 'bg-brand-500/10')}>
              <td className="px-5 py-3">
                <input
                  type="checkbox"
                  aria-label={`Select ${r.fullName}`}
                  className="h-4 w-4 accent-brand-500"
                  checked={picked.has(r.id)}
                  onChange={() => flip(r.id)}
                />
              </td>
              <td className="px-3 py-3">
                <Link to={`${ACADEMY_PATH}/${r.id}`} className="font-medium text-white hover:text-brand-200">
                  {r.fullName}
                </Link>
                <p className="break-all text-xs text-slate-400">{r.email}</p>
              </td>
              <td className="px-3 py-3 text-slate-300">{COURSE_LABEL[r.course]}</td>
              <td className="px-3 py-3 tabular-nums text-slate-300">{r.phone}</td>
              <td className="px-3 py-3">
                {r.payment === 'PAID' ? (
                  <span className="text-xs text-slate-300">{shortDate(r.paidAt)}</span>
                ) : (
                  <StatusBadge tone="gray">Not paid online</StatusBadge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AcademyBatchesPage() {
  const toast = useToast();
  const batches = useData(listBatches);
  const [selected, setSelected] = useState<string>(WAITING);
  const waiting = useData(() => listApplications({ batch: WAITING, limit: 100 }), []);
  const learners = useData(
    () => (selected === WAITING ? Promise.resolve(null) : listApplications({ batch: selected, limit: 100 })),
    [selected],
  );
  const sessions = useData(
    () => (selected === WAITING ? Promise.resolve(null) : listClasses({ when: 'upcoming', batchId: selected, limit: 50 })),
    [selected],
  );

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState('');
  const [moving, setMoving] = useState(false);
  const [batchesOpen, setBatchesOpen] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [editing, setEditing] = useState<AcademyClass | null>(null);
  // A batch just made, until the list reloads with it.
  const [created, setCreated] = useState<Batch | null>(null);
  const [deleting, setDeleting] = useState<Batch | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    setPicked(new Set());
    setTarget('');
  }, [selected]);

  const all = batches.data ?? [];
  const batch = all.find((b) => b._id === selected) ?? null;
  const rows = (selected === WAITING ? waiting.data?.items : learners.data?.items) ?? [];
  const pickedRows = rows.filter((r) => picked.has(r.id));
  const courses = new Set(pickedRows.map((r) => r.course));

  // Where the ticked learners can go: an open batch of their program with room, not the one they're in.
  const targets = useMemo(
    () =>
      all.filter(
        (b) =>
          b.status === 'ACTIVE' &&
          b._id !== selected &&
          [...courses].every((c) => c === 'guidance' || c === b.course) &&
          b.capacity - b.learners >= Math.max(1, pickedRows.length),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, selected, picked],
  );

  const reloadAll = () => {
    batches.reload();
    waiting.reload();
    learners.reload();
    sessions.reload();
  };

  /** One learner at a time, so a full batch or a wrong program stops only that learner. */
  const move = async (to: string) => {
    if (moving || pickedRows.length === 0) return;
    setMoving(true);
    const failed: string[] = [];
    for (const r of pickedRows) {
      try {
        await updateApplication(r.id, { batchId: to });
      } catch (e) {
        failed.push(`${r.fullName}: ${getErrorMessage(e)}`);
      }
    }
    const ok = pickedRows.length - failed.length;
    const where = to ? all.find((b) => b._id === to)?.name : null;
    if (ok > 0) toast.success(where ? `${ok} moved to ${where}` : `${ok} taken out of the batch`, where ? 'They see its sessions on their profile now.' : 'They wait for a batch again.');
    if (failed.length) toast.error(`${failed.length} not moved`, failed.join(' · '));
    setPicked(new Set());
    setTarget('');
    setMoving(false);
    reloadAll();
  };

  const loadError = batches.error || waiting.error;

  return (
    <div>
      <AcademyHeader title="Batches" subtitle="Paid learners wait here for a batch. Group them, move them, and plan each batch's sessions." />

      {loadError ? (
        <ErrorState message={loadError} onRetry={reloadAll} title="Could not load batches" />
      ) : batches.loading || waiting.loading ? (
        <LoadingCard label="Loading batches…" />
      ) : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              aria-pressed={selected === WAITING}
              onClick={() => setSelected(WAITING)}
              className={cn(
                'glass-card p-4 text-left transition hover:border-white/20',
                selected === WAITING && 'ring-2 ring-amber-400/70',
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-white">
                <Hourglass className="h-4 w-4 text-amber-300" aria-hidden /> Waiting for a batch
              </span>
              <span className="mt-2 block text-3xl font-semibold tabular-nums text-white">{waiting.data?.total ?? 0}</span>
              <span className="text-xs text-slate-400">Enrolled learners with no batch yet</span>
            </button>
            {all.map((b) => (
              <button
                key={b._id}
                type="button"
                aria-pressed={selected === b._id}
                onClick={() => setSelected(b._id)}
                className={cn('glass-card p-4 text-left transition hover:border-white/20', selected === b._id && 'ring-2 ring-brand-400/70')}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-white">{b.name}</span>
                    <span className="text-xs text-slate-400">{COURSE_LABEL[b.course]}</span>
                  </span>
                  {b.status === 'COMPLETED' && <StatusBadge tone="gray">Completed</StatusBadge>}
                </span>
                <Seats b={b} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => setBatchesOpen(true)}
              className="flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 p-4 text-sm font-semibold text-slate-300 transition hover:border-brand-400/50 hover:text-white"
            >
              <Plus className="h-5 w-5" aria-hidden /> New batch
            </button>
          </div>

          <section className="glass-card" aria-label={batch ? batch.name : 'Waiting for a batch'}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/5 p-5">
              <div>
                <h2 className="text-lg font-semibold text-white">{batch ? batch.name : 'Waiting for a batch'}</h2>
                <p className="mt-0.5 text-sm text-slate-400">
                  {batch
                    ? `${COURSE_LABEL[batch.course]} · ${batch.learners} of ${batch.capacity} seats`
                    : 'Everyone who has paid (or you marked Enrolled) and isn\'t in a batch. Tick learners, then add them to a batch.'}
                </p>
              </div>
              {batch && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setBatchesOpen(true)}>
                    <Pencil /> Edit batch
                  </Button>
                  <Button size="sm" variant="ghost" className="!text-rose-300 hover:!text-rose-200" onClick={() => setDeleting(batch)}>
                    <Trash2 /> Delete
                  </Button>
                  {batch.status === 'ACTIVE' && (
                    <Button size="sm" onClick={() => setPlanning(true)}>
                      <CalendarPlus /> Plan sessions
                    </Button>
                  )}
                </div>
              )}
            </div>

            {batch && <BatchMeetLink key={batch._id} batch={batch} canMake={makersOf(sessions.data).meet} onChanged={reloadAll} />}

            {pickedRows.length > 0 && (
              <div className="flex flex-wrap items-end gap-3 border-b border-white/5 bg-brand-500/10 px-5 py-3">
                <p className="mr-auto self-center text-sm font-semibold text-white">{pickedRows.length} selected</p>
                {targets.length > 0 ? (
                  <>
                    <div className="w-full sm:w-60">
                      <Select
                        label=""
                        aria-label={batch ? 'Move to batch' : 'Add to batch'}
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                        options={[{ value: '', label: batch ? 'Move to…' : 'Add to…' }, ...targets.map((b) => ({ value: b._id, label: `${b.name} (${b.capacity - b.learners} free)` }))]}
                      />
                    </div>
                    <Button size="sm" disabled={!target} loading={moving} onClick={() => void move(target)}>
                      {batch ? <ArrowRightLeft /> : <UserPlus />} {batch ? 'Move' : 'Add'}
                    </Button>
                  </>
                ) : (
                  <p className="self-center text-xs text-slate-300">No open batch of this program has room. Create one, or give one more seats.</p>
                )}
                {batch && (
                  <Button size="sm" variant="ghost" disabled={moving} onClick={() => void move('')}>
                    <UserMinus /> Remove from batch
                  </Button>
                )}
              </div>
            )}

            {selected !== WAITING && (learners.loading || !learners.data) ? (
              <LoadingCard label="Loading learners…" />
            ) : learners.error && selected !== WAITING ? (
              <ErrorState message={learners.error} onRetry={learners.reload} title="Could not load learners" />
            ) : (
              <LearnerTable
                rows={rows}
                picked={picked}
                onPick={setPicked}
                empty={batch ? 'Nobody is in this batch yet. Add learners from "Waiting for a batch".' : 'Nobody is waiting. Learners appear here once they pay.'}
              />
            )}
          </section>

          {batch && (
            <section className="glass-card mt-6" aria-label="Upcoming sessions">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 p-5">
                <div>
                  <h2 className="text-lg font-semibold text-white">Upcoming sessions</h2>
                  <p className="mt-0.5 text-sm text-slate-400">Learners in {batch.name} see these on their profile. Edit one to change its date or time.</p>
                </div>
                <Link to={`${ACADEMY_PATH}/classes`} className="text-sm font-semibold text-brand-300 hover:text-brand-200">
                  All classes →
                </Link>
              </div>
              {sessions.loading || !sessions.data ? (
                sessions.error ? (
                  <ErrorState message={sessions.error} onRetry={sessions.reload} title="Could not load sessions" />
                ) : (
                  <LoadingCard label="Loading sessions…" />
                )
              ) : sessions.data.items.length === 0 ? (
                <EmptyState
                  icon={Video}
                  title="No sessions planned"
                  description="Plan the whole batch at once: first day, class days and time."
                  action={
                    batch.status === 'ACTIVE' ? (
                      <Button onClick={() => setPlanning(true)}>
                        <CalendarPlus /> Plan sessions
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <ul className="divide-y divide-white/5">
                  {sessions.data.items.map((c) => (
                    <li key={c._id} className="grid gap-3 px-5 py-4 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-center">
                      <div>
                        <p className="text-sm font-semibold text-white">{ist(c.startsAt, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                        <p className="text-xs tabular-nums text-slate-400">
                          {ist(c.startsAt, CLOCK)} to {ist(c.endsAt, CLOCK)} IST
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="break-words font-medium text-white">{c.title}</p>
                        {!c.joinUrl && (
                          <p className="mt-1">
                            <StatusBadge tone="amber">Meeting link missing</StatusBadge>
                          </p>
                        )}
                      </div>
                      <Button size="sm" variant="ghost" className="justify-self-start sm:justify-self-end" onClick={() => setEditing(c)}>
                        <Pencil /> Edit
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {all.length === 0 && (
            <div className="mt-6">
              <EmptyState
                icon={Users}
                title="Create your first batch"
                description="A batch is a group of up to 10 learners who take the same live classes."
                action={<Button onClick={() => setBatchesOpen(true)}>Create a batch</Button>}
              />
            </div>
          )}
        </>
      )}

      <BatchesModal
        open={batchesOpen}
        onClose={() => setBatchesOpen(false)}
        batches={all}
        onChanged={reloadAll}
        onCreated={(b) => {
          // Straight on to its dates and times.
          setBatchesOpen(false);
          setCreated(b);
          setSelected(b._id);
          setPlanning(true);
        }}
      />
      <Modal open={!!deleting} onClose={() => !removing && setDeleting(null)} title={`Delete ${deleting?.name ?? 'batch'}?`}>
        <div className="space-y-4 text-sm leading-relaxed text-slate-300">
          <p>This can't be undone.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>All its sessions are deleted and disappear from learners' profiles.</li>
            <li>
              Its {deleting?.learners ?? 0} {deleting?.learners === 1 ? 'learner goes' : 'learners go'} back to "Waiting for a batch". Their payment and
              enrolment stay.
            </li>
            <li>A batch whose classes already have attendance can't be deleted; mark it completed instead.</li>
          </ul>
          <div className="flex justify-end gap-3 pt-1">
            <Button variant="secondary" onClick={() => setDeleting(null)} disabled={removing}>
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={removing}
              onClick={async () => {
                if (!deleting) return;
                setRemoving(true);
                try {
                  const r = await deleteBatch(deleting._id);
                  toast.success(`${deleting.name} deleted`, `${r.sessions} sessions removed; ${r.learners} learners are waiting for a batch again.`);
                  setDeleting(null);
                  setSelected(WAITING);
                  reloadAll();
                } catch (e) {
                  toast.error('Could not delete the batch', getErrorMessage(e));
                } finally {
                  setRemoving(false);
                }
              }}
            >
              <Trash2 /> Delete batch
            </Button>
          </div>
        </div>
      </Modal>
      <PlanSessionsModal
        open={planning}
        batch={batch ?? (created?._id === selected ? created : null)}
        makers={makersOf(sessions.data)}
        onClose={() => setPlanning(false)}
        onDone={() => {
          setPlanning(false);
          reloadAll();
        }}
      />
      <ClassFormModal
        open={!!editing}
        editing={editing}
        batches={all}
        makers={makersOf(sessions.data)}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reloadAll();
        }}
      />
    </div>
  );
}
