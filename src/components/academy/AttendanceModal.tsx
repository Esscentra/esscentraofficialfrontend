import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { LoadingCard } from '@/components/ui/LoadingCard';
import { useToast } from '@/components/ui/Toast';
import { cn, getErrorMessage } from '@/lib/utils';
import { formatDateTime } from '@/lib/format';
import type { ClassLearner } from '@/lib/academyApi';
import {
  ATTENDANCE_LABEL,
  ATTENDANCE_STATUSES,
  getClass,
  markAttendance,
  type AcademyClassDetail,
  type AttendanceStatus,
} from '@/lib/academyApi';

/** Where a saved mark came from. */
const sourceOf = (l: ClassLearner) =>
  l.joinedAt ? `Joined ${formatDateTime(l.joinedAt)}` : l.source === 'AUTO' ? "Didn't join from their profile" : '';

type Marks = Record<string, AttendanceStatus | null>;

const PICKED: Record<AttendanceStatus, string> = {
  PRESENT: 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40',
  LATE: 'bg-amber-500/20 text-amber-300 ring-amber-500/40',
  ABSENT: 'bg-rose-500/20 text-rose-300 ring-rose-500/40',
};

const marksOf = (c: AcademyClassDetail): Marks => Object.fromEntries(c.learners.map((l) => [l.applicationId, l.status]));

/** Who came to one class. Nothing is saved until Save, and only what changed is sent. */
export function AttendanceModal({
  classId,
  onClose,
  onSaved,
}: {
  classId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [cls, setCls] = useState<AcademyClassDetail | null>(null);
  const [marks, setMarks] = useState<Marks>({});
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!classId) return;
    let on = true;
    setCls(null);
    setError('');
    getClass(classId)
      .then((c) => {
        if (!on) return;
        setCls(c);
        setMarks(marksOf(c));
      })
      .catch((e) => on && setError(getErrorMessage(e)));
    return () => {
      on = false;
    };
  }, [classId, attempt]);

  const people = cls?.learners.filter((l) => !l.deleted) ?? [];
  const changed = people.filter((l) => marks[l.applicationId] !== l.status);
  const unmarked = people.filter((l) => !marks[l.applicationId]);

  const save = async () => {
    if (!cls || !changed.length || busy) return;
    setBusy(true);
    try {
      await markAttendance(
        cls._id,
        changed.map((l) => ({ applicationId: l.applicationId, status: marks[l.applicationId] ?? null })),
      );
      toast.success('Attendance saved');
      onSaved();
    } catch (e) {
      toast.error('Could not save attendance', getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!classId} onClose={() => !busy && onClose()} title="Attendance" size="xl">
      {error ? (
        <div className="space-y-4 py-4 text-center text-sm text-slate-300">
          <p>{error}</p>
          <Button size="sm" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      ) : !cls ? (
        <LoadingCard label="Loading the class…" />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words font-medium text-white">{cls.title}</p>
              <p className="mt-1 text-xs text-slate-400">
                {cls.batchId?.name} · {formatDateTime(cls.startsAt)} IST
              </p>
            </div>
            {cls.canMark && unmarked.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setMarks((m) => ({ ...m, ...Object.fromEntries(unmarked.map((l) => [l.applicationId, 'PRESENT' as const])) }))
                }
              >
                Mark the rest present
              </Button>
            )}
          </div>

          {!cls.canMark && (
            <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              Attendance opens 15 minutes before the class starts.
            </p>
          )}

          {cls.learners.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              This batch has no learners yet. Open an enrolled learner's application and choose this batch.
            </p>
          ) : (
            <ul className="divide-y divide-white/5 border-y border-white/10">
              {cls.learners.map((l) => (
                <li key={l.applicationId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-white">
                      {l.fullName}
                      {!l.inBatch && !l.deleted && <span className="ml-2 text-xs font-normal text-slate-500">left the batch</span>}
                    </p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono">{l.applicationReference}</span>
                      {sourceOf(l) && ` · ${sourceOf(l)}`}
                    </p>
                  </div>
                  <div className="flex gap-1" role="group" aria-label={`Attendance for ${l.fullName}`}>
                    {ATTENDANCE_STATUSES.map((s) => {
                      const on = marks[l.applicationId] === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={on}
                          disabled={!cls.canMark || l.deleted || busy}
                          // Pressing the chosen one again clears it.
                          onClick={() => setMarks((m) => ({ ...m, [l.applicationId]: on ? null : s }))}
                          className={cn(
                            'h-10 rounded-lg px-3.5 text-xs font-semibold ring-1 ring-inset transition disabled:cursor-not-allowed disabled:opacity-60',
                            on ? PICKED[s] : 'text-slate-400 ring-white/10 hover:bg-white/[0.05] hover:text-white',
                          )}
                        >
                          {ATTENDANCE_LABEL[s]}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-sm text-xs text-slate-500">
              Recorded when a learner joins from their profile, or marked absent after the class. Change it here if needed. Late counts as attended.
            </p>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={onClose} disabled={busy}>
                Close
              </Button>
              <Button onClick={save} loading={busy} disabled={!changed.length}>
                Save attendance
              </Button>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
