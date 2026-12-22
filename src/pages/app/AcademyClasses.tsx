import { useState } from 'react';
import { CalendarPlus, ClipboardCheck, Copy, Pencil, Users, Video, XCircle } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingCard } from '@/components/ui/LoadingCard';
import { useToast } from '@/components/ui/Toast';
import { ErrorState } from '@/components/finance/States';
import { AcademyHeader } from '@/components/academy/AcademyHeader';
import { AttendanceMeter, Pager } from '@/components/academy/Parts';
import { AttendanceModal } from '@/components/academy/AttendanceModal';
import { BatchesModal } from '@/components/academy/BatchesModal';
import { ClassFormModal } from '@/components/academy/ClassFormModal';
import { useInvestorData as useData } from './investor/useInvestorData';
import { cn, getErrorMessage } from '@/lib/utils';
import { COURSE_LABEL, cancelClass, listBatches, listClasses, makersOf, type AcademyClass, type ClassTab } from '@/lib/academyApi';

const TABS: { key: ClassTab; label: string; empty: string }[] = [
  { key: 'upcoming', label: 'Upcoming', empty: 'Schedule a class and it appears here, and on the profile of every learner in its batch.' },
  { key: 'past', label: 'Past', empty: 'Classes move here once they end, ready for attendance.' },
  { key: 'cancelled', label: 'Cancelled', empty: 'Nothing has been cancelled.' },
];

const ist = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...options });
const CLOCK = { hour: 'numeric', minute: '2-digit' } as const;

/** Ask before cancelling: learners see it straight away. */
function CancelClassModal({ cls, onClose, onDone }: { cls: AcademyClass | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!cls || busy) return;
    setBusy(true);
    try {
      const res = await cancelClass(cls._id, reason.trim() || undefined);
      if (res.meetingRemoved) toast.success('Class cancelled');
      else toast.info('Class cancelled', "Its meeting couldn't be removed. Delete it in Google Calendar or Zoom.");
      setReason('');
      onDone();
    } catch (e) {
      toast.error('Could not cancel the class', getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!cls} onClose={() => !busy && onClose()} title="Cancel this class?">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="text-sm leading-relaxed text-slate-300">
          Learners will see "{cls?.title}" as cancelled on their profile, without its meeting link. They aren't emailed, so tell them too. A
          cancelled class can't be reopened.
        </p>
        <Input
          label="Reason (optional)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          hint="Learners can read this."
        />
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Keep class
          </Button>
          <Button type="submit" variant="danger" loading={busy}>
            Cancel class
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const httpsOnly = (url?: string) => (url && /^https:\/\/[^\s]+$/i.test(url) ? url : undefined);

/** Where a past class's recording stands. Says nothing for a class held outside our Meet rooms. */
function RecordingStatus({ c }: { c: AcademyClass }) {
  const added = httpsOnly(c.recordingUrl);
  const found = httpsOnly(c.recordingFound);
  const link = 'font-semibold text-brand-300 hover:text-brand-200';
  if (added)
    return (
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
        <StatusBadge tone="green">Recording added</StatusBadge>
        <a href={added} target="_blank" rel="noreferrer" className={link}>
          Watch
        </a>
        {(c.recordingParts ?? 1) > 1 && <span>Google made {c.recordingParts} recordings. Learners see the longest one.</span>}
      </p>
    );
  if (c.recordingState === 'NOT_SHARED')
    return (
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
        <StatusBadge tone="amber">Recording not shared</StatusBadge>
        <span>
          Learners can&apos;t open it yet.{' '}
          {found && (
            <a href={found} target="_blank" rel="noreferrer" className={link}>
              Open it in Drive
            </a>
          )}{' '}
          and set Share to &ldquo;Anyone with the link&rdquo;. It&apos;s then added here by itself.
        </span>
      </p>
    );
  if (c.recordingState === 'WAITING') return <p className="mt-2 text-xs text-slate-400">Waiting for the recording from Google.</p>;
  if (c.recordingState === 'NONE') return <p className="mt-2 text-xs text-slate-400">No recording was made in Google Meet.</p>;
  return null;
}

/** E-Academy classes: schedule them per batch, share the meeting link, mark attendance. Super admins only. */
export default function AcademyClassesPage() {
  const toast = useToast();
  const [tab, setTab] = useState<ClassTab>('upcoming');
  const [batchId, setBatchId] = useState('');
  const [page, setPage] = useState(1);

  const batches = useData(listBatches);
  const classes = useData(() => listClasses({ when: tab, batchId, page, limit: 20 }), [tab, batchId, page]);

  const [form, setForm] = useState<{ open: boolean; editing: AcademyClass | null }>({ open: false, editing: null });
  const [batchesOpen, setBatchesOpen] = useState(false);
  const [cancelling, setCancelling] = useState<AcademyClass | null>(null);
  const [marking, setMarking] = useState<string | null>(null);

  const active = (batches.data ?? []).filter((b) => b.status === 'ACTIVE');
  const reload = () => {
    classes.reload();
    batches.reload();
  };
  const current = TABS.find((t) => t.key === tab)!;
  const data = classes.data;
  const busy = classes.loading || classes.refreshing;

  const copyLink = (url: string) =>
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success('Meeting link copied'))
      .catch(() => toast.error('Could not copy the link'));

  const schedule = (
    <Button size="sm" onClick={() => setForm({ open: true, editing: null })}>
      <CalendarPlus /> Schedule class
    </Button>
  );

  return (
    <div>
      <AcademyHeader title="Classes" subtitle="Schedule live classes on Google Meet for each batch. Enrolled learners see them on their profile." />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Show classes">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={tab === t.key}
              onClick={() => {
                setTab(t.key);
                setPage(1);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition',
                tab === t.key ? 'bg-white/[0.1] text-white' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white',
              )}
            >
              {t.label}
              {data && (
                <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] tabular-nums text-slate-300">{data.counts[t.key]}</span>
              )}
            </button>
          ))}
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <div className="w-full sm:w-52">
            <Select
              label=""
              aria-label="Filter by batch"
              value={batchId}
              onChange={(e) => {
                setBatchId(e.target.value);
                setPage(1);
              }}
              options={[{ value: '', label: 'All batches' }, ...(batches.data ?? []).map((b) => ({ value: b._id, label: b.name }))]}
            />
          </div>
          <Button size="sm" variant="secondary" onClick={() => setBatchesOpen(true)} disabled={!batches.data}>
            <Users /> Batches
          </Button>
          {active.length > 0 && schedule}
        </div>
      </div>

      {classes.error ? (
        <ErrorState message={classes.error} onRetry={reload} title="Could not load classes" />
      ) : batches.error ? (
        <ErrorState message={batches.error} onRetry={reload} title="Could not load batches" />
      ) : classes.loading || batches.loading || !data ? (
        <LoadingCard label="Loading classes…" />
      ) : active.length === 0 && data.total === 0 && !batchId ? (
        <EmptyState
          icon={Users}
          title="Start with a batch"
          description="A batch is a group of learners who take the same classes. Create one, then schedule its classes."
          action={<Button onClick={() => setBatchesOpen(true)}>Create a batch</Button>}
        />
      ) : data.items.length === 0 ? (
        <EmptyState icon={Video} title={`No ${current.label.toLowerCase()} classes`} description={current.empty} />
      ) : (
        <div className={cn('transition-opacity', busy && 'opacity-60')} aria-busy={busy}>
          <ul className="glass-card divide-y divide-white/5">
            {data.items.map((c) => {
              const started = new Date(c.startsAt).getTime() - 15 * 60_000 <= Date.now();
              return (
                <li key={c._id} className="grid gap-4 p-5 lg:grid-cols-[180px_minmax(0,1fr)_auto] lg:items-center">
                  <div>
                    <p className="text-sm font-semibold text-white">{ist(c.startsAt, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                    <p className="mt-0.5 text-xs tabular-nums text-slate-400">
                      {ist(c.startsAt, CLOCK)} to {ist(c.endsAt, CLOCK)} IST
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="break-words font-medium text-white">{c.title}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {c.batchId?.name ?? 'Batch removed'} · {COURSE_LABEL[c.course]}
                    </p>
                    {c.status === 'CANCELLED' ? (
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-300">
                        <StatusBadge tone="red">Cancelled</StatusBadge> {c.cancelReason}
                      </p>
                    ) : tab === 'past' || c.attendance.marked > 0 ? (
                      <div className="mt-2">
                        <AttendanceMeter totals={c.attendance} noun="attended" />
                        {tab === 'past' && <RecordingStatus c={c} />}
                      </div>
                    ) : (
                      !c.joinUrl && (
                        <p className="mt-2">
                          <StatusBadge tone="amber">Meeting link missing</StatusBadge>
                        </p>
                      )
                    )}
                  </div>
                  {c.status === 'SCHEDULED' && (
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      {c.joinUrl && tab === 'upcoming' && (
                        <Button size="sm" variant="ghost" onClick={() => copyLink(c.joinUrl!)}>
                          <Copy /> Copy link
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setForm({ open: true, editing: c })}>
                        <Pencil /> Edit
                      </Button>
                      {c.attendance.marked === 0 && (
                        <Button size="sm" variant="ghost" onClick={() => setCancelling(c)}>
                          <XCircle /> Cancel
                        </Button>
                      )}
                      {started && (
                        <Button size="sm" variant="secondary" onClick={() => setMarking(c._id)}>
                          <ClipboardCheck /> Attendance
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Pager page={data.page} pages={data.pages} total={data.total} noun="classes" onPage={setPage} />
        </div>
      )}

      <BatchesModal open={batchesOpen} onClose={() => setBatchesOpen(false)} batches={batches.data ?? []} onChanged={reload} />
      <ClassFormModal
        open={form.open}
        editing={form.editing}
        batches={batches.data ?? []}
        makers={makersOf(data)}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        onSaved={() => {
          setForm((f) => ({ ...f, open: false }));
          reload();
        }}
      />
      <CancelClassModal
        cls={cancelling}
        onClose={() => setCancelling(null)}
        onDone={() => {
          setCancelling(null);
          reload();
        }}
      />
      <AttendanceModal
        classId={marking}
        onClose={() => setMarking(null)}
        onSaved={() => {
          setMarking(null);
          reload();
        }}
      />
    </div>
  );
}
