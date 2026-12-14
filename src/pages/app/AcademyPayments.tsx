import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, FileDown, IndianRupee, Search, XCircle } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Field';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorState, TableSkeleton } from '@/components/finance/States';
import { AcademyHeader } from '@/components/academy/AcademyHeader';
import { Pager } from '@/components/academy/Parts';
import { PaymentLinks } from '@/components/academy/PaymentLinks';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useInvestorData as useData } from './investor/useInvestorData';
import { useDebounced } from '@/lib/useDebounced';
import { cn, getErrorMessage } from '@/lib/utils';
import { formatDate, formatDateTime } from '@/lib/format';
import {
  ACADEMY_PATH,
  COURSE_LABEL,
  PAYMENT_LABEL,
  PAYMENT_STATUSES,
  PAYMENT_TONE,
  downloadInvoice,
  listPayments,
  rupeesFromPaise,
  type PaymentRow,
  type PaymentStatus,
} from '@/lib/academyApi';

const people = (n: number) => `${n.toLocaleString('en-IN')} ${n === 1 ? 'learner' : 'learners'}`;

function InvoiceButton({ row }: { row: PaymentRow }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (row.status !== 'PAID') return <span className="text-slate-500">After payment</span>;
  const save = async () => {
    setBusy(true);
    try {
      await downloadInvoice(row.applicationId, row.invoiceNumber);
    } catch (e) {
      toast.error('Could not download the invoice', getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button size="sm" variant="ghost" loading={busy} onClick={save} aria-label={`Download the invoice of ${row.fullName}`}>
      <FileDown /> {row.invoiceNumber ?? 'Invoice'}
    </Button>
  );
}

const columns: Column<PaymentRow & { id: string }>[] = [
  {
    key: 'learner',
    header: 'Learner',
    render: (p) => (
      <div className="min-w-0">
        {p.deleted ? (
          <span className="font-medium text-white">
            {p.fullName} <span className="text-xs font-normal text-slate-500">(deleted)</span>
          </span>
        ) : (
          <Link to={`${ACADEMY_PATH}/${p.applicationId}`} className="font-medium text-white hover:text-brand-200">
            {p.fullName}
          </Link>
        )}
        <p className="whitespace-nowrap font-mono text-xs text-slate-400">{p.applicationReference}</p>
      </div>
    ),
  },
  { key: 'course', header: 'Program', render: (p) => COURSE_LABEL[p.course] ?? p.course },
  {
    key: 'amount',
    header: 'Amount',
    render: (p) => <span className="font-semibold tabular-nums text-white">{rupeesFromPaise(p.amountPaise)}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    render: (p) => (
      <div>
        <StatusBadge tone={PAYMENT_TONE[p.status]}>{PAYMENT_LABEL[p.status]}</StatusBadge>
        {p.lastError && <p className="mt-1 max-w-[220px] text-xs text-slate-400">{p.lastError}</p>}
      </div>
    ),
  },
  {
    key: 'date',
    header: 'Date',
    className: 'whitespace-nowrap',
    render: (p) => (p.paidAt ? formatDateTime(p.paidAt) : <span className="text-slate-400">Applied {formatDate(p.appliedAt)}</span>),
  },
  {
    key: 'reference',
    header: 'Payment reference',
    render: (p) =>
      p.paymentId || p.orderId ? (
        <div>
          <span className="font-mono text-xs text-slate-200">{p.paymentId ?? p.orderId}</span>
          <p className="text-xs text-slate-500">{p.paymentId ? (p.method ? `Razorpay, ${p.method}` : 'Razorpay') : 'Razorpay order'}</p>
        </div>
      ) : (
        <span className="text-slate-500">None</span>
      ),
  },
  { key: 'invoice', header: 'Invoice', className: 'whitespace-nowrap', render: (p) => <InvoiceButton row={p} /> },
];

/** Course fees, one row per learner, from what Razorpay confirmed. Super admins only. */
export default function AcademyPaymentsPage() {
  const [status, setStatus] = useState<PaymentStatus | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounced(search);

  const { data, loading, refreshing, error, reload } = useData(
    () => listPayments({ status, search: query, page, limit: 25 }),
    [status, query, page],
  );
  const filtered = !!(status || query);

  return (
    <div>
      <AcademyHeader title="Payments" subtitle="Course fees paid online through Razorpay, and who still has to pay." />
      <PaymentLinks />

      {/* Totals across every learner, whatever is filtered below. */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={CheckCircle2}
          tone="green"
          label="Collected online"
          value={data ? rupeesFromPaise(data.totals.collected.paise) : '…'}
          hint={data ? people(data.totals.collected.count) : undefined}
        />
        <StatCard
          icon={Clock}
          tone="amber"
          label="Not paid online"
          value={data ? rupeesFromPaise(data.totals.outstanding.paise) : '…'}
          hint={data ? `${people(data.totals.outstanding.count)}, without withdrawn or not selected` : undefined}
        />
        <StatCard
          icon={XCircle}
          tone="violet"
          label="Last attempt failed"
          value={data ? rupeesFromPaise(data.totals.failed.paise) : '…'}
          hint={data ? people(data.totals.failed.count) : undefined}
        />
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Select
            label=""
            aria-label="Filter by payment status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as PaymentStatus | '');
              setPage(1);
            }}
            options={[{ value: '', label: 'All payments' }, ...PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_LABEL[s] }))]}
          />
        </div>
        <div className="w-full sm:w-80">
          <Input
            label=""
            aria-label="Search by name, email, reference or payment ID"
            placeholder="Search name or payment ID…"
            icon={<Search />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} title="Could not load payments" />
      ) : loading || !data ? (
        <TableSkeleton rows={5} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={IndianRupee}
          title={filtered ? 'Nothing matches' : 'No payments yet'}
          description={filtered ? 'Try another status or search.' : 'Each application and its course fee appears here.'}
        />
      ) : (
        <div className={cn('transition-opacity', refreshing && 'opacity-60')} aria-busy={refreshing}>
          <DataTable columns={columns} rows={data.items.map((p) => ({ ...p, id: p.applicationId }))} />
          <Pager page={data.page} pages={data.pages} total={data.total} noun="records" onPage={setPage} />
        </div>
      )}
    </div>
  );
}
