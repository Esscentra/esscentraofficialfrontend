import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ExternalLink, GraduationCap, Inbox, PhoneCall, Search, Trash2, UserCheck } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingCard } from '@/components/ui/LoadingCard';
import { RowButton } from '@/components/ui/RowButton';
import { useToast } from '@/components/ui/Toast';
import { AcademyHeader } from '@/components/academy/AcademyHeader';
import { DeleteLearnerModal, type LearnerToDelete } from '@/components/academy/DeleteLearnerModal';
import { cn, getErrorMessage } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import {
  ACADEMY_PATH,
  APPLICATION_STATUSES,
  CLASS_DAYS,
  CLASS_SLOTS,
  CLASS_SLOT_LABEL,
  COURSE_LABEL,
  PAYMENT_LABEL,
  PAYMENT_STATUSES,
  PAYMENT_TONE,
  PROGRAMME,
  STATUS_LABEL,
  STATUS_TONE,
  assigneeName,
  getRegistrationStatus,
  listApplications,
  rupeesFromPaise,
  type ApplicationStatus,
  type ApplicationSummary,
  type ClassSlot,
  type CoursePreference,
  type PaymentStatus,
  type RegistrationStatus,
} from '@/lib/academyApi';

const PAGE_SIZE = 25;

const COURSE_FILTERS: { key: CoursePreference | ''; label: string }[] = [
  { key: '', label: 'All programs' },
  { key: 'website', label: COURSE_LABEL.website },
  { key: 'application', label: COURSE_LABEL.application },
  { key: 'guidance', label: COURSE_LABEL.guidance },
];

const REGISTRATION: Record<RegistrationStatus, { label: string; tone: 'green' | 'amber' | 'red' }> = {
  OPEN: { label: 'Applications open', tone: 'green' },
  PAUSED: { label: 'Applications paused', tone: 'amber' },
  CLOSED: { label: 'Applications closed', tone: 'red' },
};

/** What the Academy offers, as shown on esscentra.in/academy. */
function ProgrammeCard() {
  const [registration, setRegistration] = useState<RegistrationStatus | null>(null);

  useEffect(() => {
    let on = true;
    // Without an answer the badge is left out rather than guessed.
    getRegistrationStatus()
      .then((s) => on && setRegistration(s))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);

  return (
    <section className="glass-card mb-6 p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-white">{PROGRAMME.name}</h2>
        <div className="flex flex-wrap items-center gap-4">
          {registration && <StatusBadge tone={REGISTRATION[registration].tone}>{REGISTRATION[registration].label}</StatusBadge>}
          <a
            href="https://www.esscentra.in/academy"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300 transition hover:text-brand-200"
          >
            Open Academy page <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ...PROGRAMME.courses.map((c) => ({ label: c.title, value: `${rupeesFromPaise(c.feePaise)} training fee` })),
          ...PROGRAMME.facts,
        ].map((f) => (
          <div key={f.label}>
            <dt className="text-xs text-slate-500">{f.label}</dt>
            <dd className="mt-1 text-sm text-white">{f.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** E-Academy in the Ecosystem hub: applications from esscentra.in/academy/apply, newest first. Super admins only. */
export default function AcademyApplicationsPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [items, setItems] = useState<ApplicationSummary[]>([]);
  const [counts, setCounts] = useState<Partial<Record<ApplicationStatus, number>>>({});
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ApplicationStatus | ''>('');
  const [course, setCourse] = useState<CoursePreference | ''>('');
  const [payment, setPayment] = useState<PaymentStatus | ''>('');
  const [saturday, setSaturday] = useState<ClassSlot | ''>('');
  const [sunday, setSunday] = useState<ClassSlot | ''>('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<LearnerToDelete | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    listApplications({ status, course, saturday, sunday, payment, search: query, page, limit: PAGE_SIZE })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setPages(res.pages);
        setCounts(res.statusCounts ?? {});
      })
      .catch((e) => toast.error('Could not load applications', getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [status, course, saturday, sunday, payment, query, page, toast]);

  useEffect(load, [load]);

  // Debounce the search box so each keystroke isn't a request.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(t);
  }, [search]);

  const allCount = Object.values(counts).reduce((s, n) => s + (n ?? 0), 0);
  const newCount = counts.NEW ?? 0;
  const activeCount = (counts.UNDER_REVIEW ?? 0) + (counts.CONTACTED ?? 0) + (counts.SHORTLISTED ?? 0) + (counts.WAITLISTED ?? 0);
  const filtered = !!(query || status || course || saturday || sunday || payment);

  const columns: Column<ApplicationSummary>[] = [
    {
      key: 'applicant',
      header: 'Applicant',
      render: (a) => (
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-medium text-white">
            {a.fullName}
            {a.possibleDuplicate && (
              <span title="The same email applied in the previous 30 days" className="text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" aria-label="Possible duplicate" />
              </span>
            )}
          </p>
          <p className="truncate text-xs text-slate-400">{a.email}</p>
        </div>
      ),
    },
    {
      key: 'ref',
      header: 'Reference',
      render: (a) => <span className="whitespace-nowrap font-mono text-xs text-slate-300">{a.applicationReference}</span>,
    },
    { key: 'course', header: 'Program', render: (a) => COURSE_LABEL[a.course] ?? a.course },
    {
      key: 'slot',
      header: 'Class times',
      className: 'whitespace-nowrap',
      render: (a) =>
        a.saturdaySlot || a.sundaySlot ? (
          <span className="flex flex-col text-xs leading-5">
            {CLASS_DAYS.map((d) => {
              const s = a[d.field];
              return (
                <span key={d.key}>
                  <span className="text-slate-400">{d.short}</span> {s ? CLASS_SLOT_LABEL[s] : '—'}
                </span>
              );
            })}
          </span>
        ) : (
          <span className="text-slate-500">—</span>
        ),
    },
    { key: 'city', header: 'City', render: (a) => a.city || '—' },
    {
      key: 'payment',
      header: 'Payment',
      render: (a) => (
        <span className="inline-flex flex-col items-start gap-0.5">
          <StatusBadge tone={PAYMENT_TONE[a.payment]}>{PAYMENT_LABEL[a.payment]}</StatusBadge>
          {a.payment === 'PAID' && a.amountPaise ? <span className="text-xs text-slate-400">{rupeesFromPaise(a.amountPaise)}</span> : null}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusBadge tone={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</StatusBadge>,
    },
    { key: 'owner', header: 'Owner', render: (a) => assigneeName(a.assignedTo) || <span className="text-slate-500">—</span> },
    { key: 'createdAt', header: 'Received', className: 'whitespace-nowrap', render: (a) => formatDate(a.createdAt) },
    {
      key: 'actions',
      header: '',
      render: (a) => (
        <RowButton
          danger
          title="Delete learner"
          aria-label={`Delete ${a.fullName}, ${a.applicationReference}`}
          onClick={(e) => {
            e.stopPropagation(); // the row itself opens the application
            setDeleting({ id: a.id, applicationReference: a.applicationReference, fullName: a.fullName, paid: a.payment === 'PAID' });
          }}
        >
          <Trash2 className="h-4 w-4" />
        </RowButton>
      ),
    },
  ];

  return (
    <div>
      <AcademyHeader
        title="Esscentra Academy"
        subtitle="Everyone who applied at esscentra.in/academy. Only super admins can see this."
      />

      {/* Totals across every application, whatever is filtered below. */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={GraduationCap} label="Applications" value={allCount.toLocaleString()} />
        <StatCard icon={Inbox} tone="amber" label="New" value={newCount.toLocaleString()} hint="Waiting for a first look" />
        <StatCard icon={PhoneCall} tone="violet" label="In progress" value={activeCount.toLocaleString()} hint="Reviewed, contacted, short or waitlisted" />
        <StatCard icon={UserCheck} tone="green" label="Enrolled" value={(counts.ENROLLED ?? 0).toLocaleString()} />
      </div>

      <ProgrammeCard />

      {/* ------------------------------- filters ------------------------------- */}
      <div className="mb-3 flex flex-wrap gap-1" role="tablist" aria-label="Filter by status">
        {[{ key: '' as const, label: 'All', n: allCount }, ...APPLICATION_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], n: counts[s] ?? 0 }))].map(
          (tab) => (
            <button
              key={tab.key || 'all'}
              type="button"
              role="tab"
              aria-selected={status === tab.key}
              onClick={() => {
                setStatus(tab.key);
                setPage(1);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                status === tab.key ? 'bg-white/[0.1] text-white' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white',
              )}
            >
              {tab.label}
              <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] tabular-nums text-slate-300">{tab.n}</span>
            </button>
          ),
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {COURSE_FILTERS.map((c) => (
            <button
              key={c.key || 'all'}
              type="button"
              aria-pressed={course === c.key}
              onClick={() => {
                setCourse(c.key);
                setPage(1);
              }}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition',
                course === c.key
                  ? 'bg-brand-500/15 text-brand-200 ring-brand-500/30'
                  : 'text-slate-400 ring-white/10 hover:bg-white/[0.05] hover:text-white',
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
        {CLASS_DAYS.map((d) => (
          <div key={d.key} className="w-full sm:w-44">
            <Select
              label=""
              aria-label={`Filter by ${d.label} class time`}
              value={d.key === 'saturday' ? saturday : sunday}
              onChange={(e) => {
                const v = e.target.value as ClassSlot | '';
                if (d.key === 'saturday') setSaturday(v);
                else setSunday(v);
                setPage(1);
              }}
              options={[{ value: '', label: `${d.label}: any time` }, ...CLASS_SLOTS.map((s) => ({ value: s, label: `${d.short}: ${CLASS_SLOT_LABEL[s]}` }))]}
            />
          </div>
        ))}
        <div className="w-full sm:w-48">
          <Select
            label=""
            aria-label="Filter by payment"
            value={payment}
            onChange={(e) => {
              setPayment(e.target.value as PaymentStatus | '');
              setPage(1);
            }}
            options={[{ value: '', label: 'All payments' }, ...PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_LABEL[s] }))]}
          />
        </div>
        <div className="w-full sm:w-72">
          <Input
            label=""
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone…"
            aria-label="Search by name, email, phone, city or reference"
            icon={<Search />}
          />
        </div>
        </div>
      </div>

      {loading ? (
        <LoadingCard label="Loading applications…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={filtered ? 'Nothing matches' : 'No applications yet'}
          description={
            filtered
              ? 'Try a different search, program, payment or status.'
              : 'Applications submitted at esscentra.in/academy/apply will appear here automatically.'
          }
        />
      ) : (
        <>
          <DataTable columns={columns} rows={items} onRowClick={(a) => navigate(`${ACADEMY_PATH}/${a.id}`)} />

          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Page {page} of {pages} · {total.toLocaleString()} applications
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <DeleteLearnerModal
        learner={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          setDeleting(null);
          // The last row of the last page leaves that page empty.
          if (items.length === 1 && page > 1) setPage(page - 1);
          else load();
        }}
      />
    </div>
  );
}
