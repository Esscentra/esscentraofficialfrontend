import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Check, Copy, Mail, Phone, X } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingCard } from '@/components/ui/LoadingCard';
import { Button } from '@/components/ui/Button';
import { Select, Textarea } from '@/components/ui/Field';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage, isSuperAdminRole } from '@/lib/utils';
import { formatDateTime } from '@/lib/format';
import { listUsers } from '@/lib/adminApi';
import type { User } from '@/types';
import {
  ACADEMY_PATH,
  ACKNOWLEDGEMENT_LABELS,
  APPLICATION_STATUSES,
  COURSE_LABEL,
  PAYMENT_LABEL,
  PAYMENT_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  assigneeName,
  getApplication,
  isApplicationId,
  labelOf,
  labelsOf,
  paymentLink,
  rupeesFromPaise,
  updateApplication,
  type AcademyApplication,
  type ApplicationStatus,
} from '@/lib/academyApi';

/* ---------------------------------- layout --------------------------------- */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="glass-card p-5 sm:p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-400">{title}</h2>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

/** One answer. `wide` spans both columns, for free-text answers. Unanswered
    questions are hidden: newer applications don't ask some v1 questions. */
function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  const empty = children === undefined || children === null || children === '' || children === '—';
  if (empty) return null;
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-white">{children}</dd>
    </div>
  );
}

const withOther = (main: string, other?: string) => (other ? `${main} (${other})` : main);

/* ----------------------------------- page ---------------------------------- */

/** One academy application: every answer, plus the review controls. Super admins only. */
export default function AcademyApplicationDetailPage() {
  const { id = '' } = useParams();
  const toast = useToast();

  const [app, setApp] = useState<AcademyApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [users, setUsers] = useState<User[]>([]);

  const [status, setStatus] = useState<ApplicationStatus>('NEW');
  const [note, setNote] = useState('');
  const [notes, setNotes] = useState('');
  const [owner, setOwner] = useState('');
  const [saving, setSaving] = useState<'status' | 'notes' | 'owner' | null>(null);

  const sync = (a: AcademyApplication) => {
    setApp(a);
    setStatus(a.status);
    setNotes(a.internalNotes ?? '');
    setOwner(a.assignedTo?._id ?? '');
  };

  useEffect(() => {
    let on = true;
    // Anything but a real id is a bad link: never put it into an API path.
    if (!isApplicationId(id)) {
      setMissing(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    getApplication(id)
      .then((a) => on && sync(a))
      .catch((e) => {
        if (!on) return;
        if (e?.response?.status === 404 || e?.response?.status === 400) setMissing(true);
        else toast.error('Could not load the application', getErrorMessage(e));
      })
      .finally(() => on && setLoading(false));
    // Only super admins can open applications, so only they can own one.
    listUsers()
      .then((u) => on && setUsers(u.filter((x) => isSuperAdminRole(x.role))))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [id, toast]);

  const save = async (kind: 'status' | 'notes' | 'owner') => {
    if (!app) return;
    setSaving(kind);
    try {
      const patch =
        kind === 'status'
          ? { status, ...(note.trim() ? { note: note.trim() } : {}) }
          : kind === 'notes'
            ? { internalNotes: notes }
            : { assignedTo: owner };
      const updated = await updateApplication(app._id, patch);
      sync(updated);
      if (kind === 'status') setNote('');
      toast.success(kind === 'status' ? 'Status updated' : kind === 'notes' ? 'Notes saved' : 'Owner updated');
    } catch (e) {
      toast.error('Could not save', getErrorMessage(e));
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <LoadingCard label="Loading application…" />;
  if (missing || !app)
    return (
      <EmptyState
        title="Application not found"
        description="It may have been removed, or the link is wrong."
        action={
          <Link to={ACADEMY_PATH} className="text-sm font-semibold text-brand-300 hover:text-brand-200">
            Back to applications
          </Link>
        }
      />
    );

  const p = app.personalInformation;
  const t = app.technicalBackground;
  const o = app.learningObjectives ?? {};
  const hasGoals = !!(o.motivation || o.projectIdea || o.businessIdea || o.technicalChallenges || o.expectedOutcome || o.primaryObjectives?.length);
  const pay = app.payment;
  const payStatus = pay?.status ?? 'NOT_REQUIRED';
  const av = app.availability;
  const f = app.financialReadiness;
  const c = app.consent;
  const at = app.attribution;
  const history = [...(app.statusHistory ?? [])].reverse();
  const notesDirty = notes !== (app.internalNotes ?? '');
  const ownerDirty = owner !== (app.assignedTo?._id ?? '');

  return (
    <div>
      <Link
        to={ACADEMY_PATH}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Applications
      </Link>

      {/* ------------------------------- header ------------------------------- */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-1 font-mono text-xs text-slate-400">{app.applicationReference}</p>
          <h1 className="text-2xl font-semibold text-white">{p.fullName}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
            <a href={`mailto:${p.email}`} className="inline-flex items-center gap-1.5 hover:text-white">
              <Mail className="h-3.5 w-3.5" /> {p.email}
            </a>
            <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1.5 hover:text-white">
              <Phone className="h-3.5 w-3.5" /> {p.phone}
            </a>
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone={PAYMENT_TONE[payStatus]}>{PAYMENT_LABEL[payStatus]}</StatusBadge>
            <StatusBadge tone={STATUS_TONE[app.status]}>{STATUS_LABEL[app.status]}</StatusBadge>
          </div>
          <p className="text-xs text-slate-500">Received {formatDateTime(app.createdAt)}</p>
        </div>
      </div>

      {app.possibleDuplicate && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Possible duplicate: this email also applied in the 30 days before this one. Search for it in the list before
            contacting the applicant.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ------------------------------ answers ------------------------------ */}
        <div className="space-y-6">
          <Section title="Program">
            <Field label="Program">{COURSE_LABEL[app.coursePreference.selectedCourse] ?? app.coursePreference.selectedCourse}</Field>
            <Field label="Training fee at the time of applying">
              {app.pricingSnapshot?.courseFeePaise != null ? rupeesFromPaise(app.pricingSnapshot.courseFeePaise) : 'To be discussed'}
            </Field>
            <Field label="Claude Pro (paid separately)">{rupeesFromPaise(app.pricingSnapshot?.claudeProMonthlyPaise)} / month</Field>
            <Field label="Pricing version">{app.pricingSnapshot?.pricingVersion ?? app.coursePreference.pricingVersion}</Field>
          </Section>

          {pay && payStatus !== 'NOT_REQUIRED' && (
            <section className="glass-card p-5 sm:p-6">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-400">Payment</h2>
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <Field label="Status">{PAYMENT_LABEL[payStatus]}</Field>
                <Field label="Amount">{rupeesFromPaise(pay.amountPaise)}</Field>
                <Field label="Paid on">{pay.paidAt ? formatDateTime(pay.paidAt) : undefined}</Field>
                <Field label="Method">{pay.method}</Field>
                <Field label="Razorpay payment ID">{pay.paymentId ? <span className="font-mono text-xs">{pay.paymentId}</span> : undefined}</Field>
                <Field label="Razorpay order ID">{pay.orderId ? <span className="font-mono text-xs">{pay.orderId}</span> : undefined}</Field>
                <Field label="Last failed attempt" wide>{payStatus !== 'PAID' ? pay.lastError : undefined}</Field>
              </dl>
              {payStatus !== 'PAID' && (
                <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300">
                  <p className="mb-2">Not paid yet. Send the applicant this link to finish paying:</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="break-all font-mono text-xs text-white">{paymentLink(app.applicationReference)}</code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        navigator.clipboard
                          .writeText(paymentLink(app.applicationReference))
                          .then(() => toast.success('Payment link copied'))
                          .catch(() => toast.error('Could not copy the link'))
                      }
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </Button>
                  </div>
                </div>
              )}
            </section>
          )}

          <Section title="Personal information">
            <Field label="Location">{[p.city, p.state, p.country].filter(Boolean).join(', ')}</Field>
            <Field label="Age group">{labelOf('ageGroup', p.ageGroup)}</Field>
            <Field label="Occupation">{withOther(labelOf('occupation', p.occupation), p.occupationOther)}</Field>
            <Field label="Education">{p.education}</Field>
            <Field label="College / organisation">{p.organisation}</Field>
            <Field label="Preferred languages">{withOther(labelsOf('language', p.preferredLanguages), p.preferredLanguageOther)}</Field>
          </Section>

          <Section title="Technical background">
            <Field label="Computer proficiency">{labelOf('level3', t.computerProficiency)}</Field>
            <Field label="Programming experience">{labelOf('programming', t.programmingExperience)}</Field>
            <Field label="Built a website before">{labelOf('yesNo', t.previousWebsiteExperience)}</Field>
            <Field label="Built an app before">{labelOf('yesNo', t.previousApplicationExperience)}</Field>
            <Field label="Used AI tools">{labelOf('yesNo', t.aiExperience)}</Field>
            <Field label="AI tools used">{withOther(labelsOf('aiTools', t.aiToolsUsed), t.aiToolsOther)}</Field>
            <Field label="Laptop or desktop">{labelOf('availability3', t.deviceAvailability)}</Field>
            <Field label="Operating system">{labelOf('os', t.operatingSystem)}</Field>
            <Field label="Stable internet">{labelOf('availability3', t.internetAvailability)}</Field>
            <Field label="GitHub account">{labelOf('yesNoUnsure', t.githubAccount)}</Field>
          </Section>

          {hasGoals && (
          <Section title="Goals">
            <Field label="Why they want to join" wide>{o.motivation}</Field>
            <Field label="What they want to build" wide>{o.projectIdea}</Field>
            <Field label="Business idea" wide>{o.businessIdea}</Field>
            <Field label="Technical challenges" wide>{o.technicalChallenges}</Field>
            <Field label="Expected outcome" wide>{o.expectedOutcome}</Field>
            <Field label="Main objectives" wide>
              {withOther(labelsOf('objectives', o.primaryObjectives), o.primaryObjectiveOther)}
            </Field>
          </Section>
          )}

          <Section title="Availability">
            <Field label="Saturday slots (IST)">{labelsOf('slots', av.saturdaySlots)}</Field>
            <Field label="Monday slots (IST)">{labelsOf('slots', av.mondaySlots)}</Field>
            <Field label="Flexible on timing">{av.flexibleTiming ? 'Yes' : 'No'}</Field>
            <Field label="Available both days">{labelOf('bothDays', av.bothDaysAvailability)}</Field>
            <Field label="Other timing" wide>{av.customTiming}</Field>
            <Field label="Weekly practice">{labelOf('practiceHours', av.weeklyPracticeHours)}</Field>
            <Field label="Will complete assignments">{labelOf('assignment', av.assignmentCommitment)}</Field>
            <Field label="Wants to start">{labelOf('startPeriod', av.preferredStartPeriod)}</Field>
            <Field label="Time zone">{av.timezone}</Field>
          </Section>

          <Section title="Readiness">
            <Field label="Ready to pay the training fee">{labelOf('feeReadiness', f.courseFeeReadiness)}</Field>
            <Field label="Ready for Claude Pro">{labelOf('claudeReadiness', f.claudeSubscriptionReadiness)}</Field>
            <Field label="Understands extra costs">{labelOf('costAck', f.additionalCostAcknowledgement)}</Field>
            <Field label="Can confirm enrollment">{labelOf('enrollReadiness', f.enrollmentReadiness)}</Field>
          </Section>

          <section className="glass-card p-5 sm:p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-400">Consent</h2>
            <ul className="space-y-2">
              {Object.entries(ACKNOWLEDGEMENT_LABELS).map(([key, label]) => (
                <li key={key} className="flex items-center gap-2 text-sm text-white">
                  {c[key] === true ? (
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Confirmed" />
                  ) : (
                    <X className="h-4 w-4 shrink-0 text-red-400" aria-label="Not confirmed" />
                  )}
                  {label}
                </li>
              ))}
              <li className="flex items-center gap-2 text-sm text-white">
                {c.optionalMarketingConsent ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Yes" />
                ) : (
                  <X className="h-4 w-4 shrink-0 text-slate-500" aria-label="No" />
                )}
                Academy updates and offers (optional)
              </li>
            </ul>
            <p className="mt-4 text-xs text-slate-500">
              Consent version {c.consentVersion} · given {formatDateTime(c.consentedAt)}
            </p>
          </section>

          <Section title="Source">
            <Field label="Submitted from">{at?.source}</Field>
            <Field label="UTM source / medium">{[at?.utmSource, at?.utmMedium].filter(Boolean).join(' / ')}</Field>
            <Field label="UTM campaign">{at?.utmCampaign}</Field>
            <Field label="UTM content">{at?.utmContent}</Field>
          </Section>
        </div>

        {/* ------------------------------ review ------------------------------ */}
        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <section className="glass-card space-y-4 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Review</h2>
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
              options={APPLICATION_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
            />
            <Textarea
              label="Note for the history (optional)"
              rows={2}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Called, good fit for the January batch"
            />
            <Button
              className="w-full"
              loading={saving === 'status'}
              disabled={status === app.status || saving !== null}
              onClick={() => save('status')}
            >
              Update status
            </Button>
          </section>

          <section className="glass-card space-y-4 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Owner</h2>
            {users.length > 0 ? (
              <>
                <Select
                  label="Assigned to"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  options={[
                    { value: '', label: 'Unassigned' },
                    // keep the current owner listed even if they are not in the team list
                    ...(app.assignedTo && !users.some((u) => u.id === app.assignedTo?._id)
                      ? [{ value: app.assignedTo._id, label: assigneeName(app.assignedTo) }]
                      : []),
                    ...users.map((u) => ({ value: u.id, label: u.name || u.email })),
                  ]}
                />
                <Button
                  variant="secondary"
                  className="w-full"
                  loading={saving === 'owner'}
                  disabled={!ownerDirty || saving !== null}
                  onClick={() => save('owner')}
                >
                  Save owner
                </Button>
              </>
            ) : (
              <p className="text-sm text-white">{assigneeName(app.assignedTo) || <span className="text-slate-500">Unassigned</span>}</p>
            )}
          </section>

          <section className="glass-card space-y-4 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Internal notes</h2>
            <Textarea
              label="Only super admins see these"
              rows={5}
              maxLength={5000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <Button
              variant="secondary"
              className="w-full"
              loading={saving === 'notes'}
              disabled={!notesDirty || saving !== null}
              onClick={() => save('notes')}
            >
              Save notes
            </Button>
          </section>

          <section className="glass-card p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-400">History</h2>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">No changes yet.</p>
            ) : (
              <ol className="space-y-4 border-l border-white/10 pl-4">
                {history.map((h, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-brand-400" aria-hidden />
                    <p className="text-sm text-white">
                      {h.from ? `${STATUS_LABEL[h.from]} → ${STATUS_LABEL[h.to]}` : `Received as ${STATUS_LABEL[h.to]}`}
                    </p>
                    {h.note && <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-300">{h.note}</p>}
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatDateTime(h.changedAt)}
                      {h.changedBy ? ` · ${assigneeName(h.changedBy)}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
