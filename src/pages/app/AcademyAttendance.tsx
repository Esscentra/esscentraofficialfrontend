import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardCheck, Search } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Field';
import { ErrorState, TableSkeleton } from '@/components/finance/States';
import { AcademyHeader } from '@/components/academy/AcademyHeader';
import { AttendanceMeter, Pager } from '@/components/academy/Parts';
import { useInvestorData as useData } from './investor/useInvestorData';
import { useDebounced } from '@/lib/useDebounced';
import { cn } from '@/lib/utils';
import { ACADEMY_PATH, COURSE_LABEL, STATUS_LABEL, listAttendance, listBatches, type LearnerAttendance } from '@/lib/academyApi';

type Row = LearnerAttendance & { id: string };

const columns: Column<Row>[] = [
  {
    key: 'learner',
    header: 'Learner',
    render: (l) => (
      <div className="min-w-0">
        <Link
          to={`${ACADEMY_PATH}/${l.applicationId}`}
          onClick={(e) => e.stopPropagation()}
          className="font-medium text-white hover:text-brand-200"
        >
          {l.fullName}
        </Link>
        <p className="font-mono text-xs text-slate-400">{l.applicationReference}</p>
      </div>
    ),
  },
  {
    key: 'batch',
    header: 'Batch',
    render: (l) => (
      <>
        {l.batch?.name ?? <span className="text-slate-500">{l.status === 'ENROLLED' ? 'Not in a batch' : STATUS_LABEL[l.status]}</span>}
        <p className="text-xs text-slate-400">{COURSE_LABEL[l.course]}</p>
      </>
    ),
  },
  { key: 'attendance', header: 'Attendance', render: (l) => <AttendanceMeter totals={l.attendance} noun="classes" /> },
  { key: 'present', header: 'Present', className: 'tabular-nums', render: (l) => l.attendance.present },
  { key: 'late', header: 'Late', className: 'tabular-nums', render: (l) => l.attendance.late },
  { key: 'absent', header: 'Absent', className: 'tabular-nums', render: (l) => l.attendance.absent },
];

/** Attendance per learner, over every class marked so far. Marking happens on the Classes tab. Super admins only. */
export default function AcademyAttendancePage() {
  const navigate = useNavigate();
  const [batchId, setBatchId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounced(search);

  const batches = useData(listBatches);
  const list = useData(() => listAttendance({ batchId, search: query, page, limit: 25 }), [batchId, query, page]);
  const filtered = !!(batchId || query);

  return (
    <div>
      <AcademyHeader title="Attendance" subtitle="How many classes each learner attended. To mark a class, open it on the Classes tab." />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-56">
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
        <div className="w-full sm:w-72">
          <Input
            label=""
            aria-label="Search by name, email or reference"
            placeholder="Search name or email…"
            icon={<Search />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} title="Could not load attendance" />
      ) : list.loading || !list.data ? (
        <TableSkeleton rows={5} />
      ) : list.data.items.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title={filtered ? 'Nothing matches' : 'No enrolled learners yet'}
          description={filtered ? 'Try another batch or search.' : 'Set an application to Enrolled and the learner appears here.'}
        />
      ) : (
        <div className={cn('transition-opacity', list.refreshing && 'opacity-60')} aria-busy={list.refreshing}>
          <DataTable
            columns={columns}
            rows={list.data.items.map((l) => ({ ...l, id: l.applicationId }))}
            onRowClick={(l) => navigate(`${ACADEMY_PATH}/${l.applicationId}`)}
          />
          <p className="mt-3 text-xs text-slate-500">Late counts as attended. Classes not marked yet aren't included.</p>
          <Pager page={list.data.page} pages={list.data.pages} total={list.data.total} noun="learners" onPage={setPage} />
        </div>
      )}
    </div>
  );
}
