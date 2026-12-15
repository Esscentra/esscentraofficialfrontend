import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FileText, FolderGit2, Github, MessageSquareText } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select, Textarea } from '@/components/ui/Field';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { ErrorState, TableSkeleton } from '@/components/finance/States';
import { AcademyHeader } from '@/components/academy/AcademyHeader';
import { Pager } from '@/components/academy/Parts';
import { useInvestorData as useData } from './investor/useInvestorData';
import { cn, getErrorMessage } from '@/lib/utils';
import { formatDate, formatDateTime } from '@/lib/format';
import { ACADEMY_PATH, listBatches, listProjects, reviewProject, type LearnerProject, type ProjectStatus } from '@/lib/academyApi';

/** Only https links become links. The API accepts nothing else; this makes sure a bad one can never run script here. */
const safeHref = (u?: string | null) => {
  try {
    return u && new URL(u).protocol === 'https:' ? u : undefined;
  } catch {
    return undefined;
  }
};

const size = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

function Review({ project, onClose, onSaved }: { project: LearnerProject; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [feedback, setFeedback] = useState(project.feedback ?? '');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (feedback.trim().length < 2) return toast.error('Write some feedback', 'The learner sees it on their dashboard.');
    setBusy(true);
    try {
      await reviewProject(project._id, feedback.trim());
      toast.success('Feedback sent', `${project.learner?.name ?? 'The learner'} gets a notification on their dashboard.`);
      onSaved();
    } catch (e) {
      toast.error('Feedback not saved', getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={project.status === 'REVIEWED' ? 'Change feedback' : 'Review project'}>
      <p className="mb-4 text-sm text-slate-300">
        <span className="font-medium text-white">{project.title}</span> by {project.learner?.name ?? 'a learner'}
      </p>
      <Textarea
        label="Feedback for the learner"
        aria-label="Feedback for the learner"
        rows={7}
        maxLength={2000}
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder="What works well, what to improve, and what to try next."
      />
      <p className="mt-1.5 text-xs text-slate-500">They see this on their dashboard, with a notification.</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={save} loading={busy}>
          <MessageSquareText /> {project.status === 'REVIEWED' ? 'Save feedback' : 'Send feedback'}
        </Button>
      </div>
    </Modal>
  );
}

function ProjectCard({ p, onReview }: { p: LearnerProject; onReview: () => void }) {
  const reviewed = p.status === 'REVIEWED';
  const live = safeHref(p.liveUrl);
  const repo = safeHref(p.repoUrl);
  const files = p.files.filter((f) => safeHref(f.url));
  return (
    <li className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-white [overflow-wrap:anywhere]">{p.title}</h3>
          <p className="mt-1 text-xs text-slate-400">
            {p.learner ? (
              <Link to={`${ACADEMY_PATH}/${p.learner.id}`} className="font-medium text-slate-200 hover:text-brand-200">
                {p.learner.name}
              </Link>
            ) : (
              'Unknown learner'
            )}
            {p.learner ? <span className="font-mono"> · {p.learner.reference}</span> : null}
            {p.batch ? ` · ${p.batch}` : ''} · {formatDateTime(p.createdAt)}
          </p>
        </div>
        <StatusBadge tone={reviewed ? 'green' : 'amber'}>{reviewed ? 'Reviewed' : 'Waiting for review'}</StatusBadge>
      </div>
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-300 [overflow-wrap:anywhere]">{p.description}</p>
      {live || repo ? (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {live ? (
            <a href={live} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-brand-300 hover:text-brand-200">
              <ExternalLink className="h-4 w-4" aria-hidden /> Live site
            </a>
          ) : null}
          {repo ? (
            <a href={repo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-brand-300 hover:text-brand-200">
              <Github className="h-4 w-4" aria-hidden /> Code
            </a>
          ) : null}
        </div>
      ) : null}
      {files.length ? (
        <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {files.map((f) => (
            <li key={f.url}>
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="block rounded-xl border border-white/10 p-1.5 transition hover:border-white/25">
                {f.mimeType.startsWith('image/') ? (
                  <img src={f.url} alt="" loading="lazy" className="h-24 w-full rounded-lg object-cover" />
                ) : (
                  <span className="grid h-24 place-items-center rounded-lg bg-white/[0.04]">
                    <FileText className="h-7 w-7 text-brand-300" aria-hidden />
                  </span>
                )}
                <span className="mt-1.5 block truncate px-0.5 text-xs text-slate-300">{f.name}</span>
                <span className="block px-0.5 text-[11px] text-slate-500">{size(f.size)}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {reviewed && p.feedback ? (
        <div className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3.5">
          <p className="text-xs font-medium text-emerald-300">Feedback sent {p.reviewedAt ? formatDate(p.reviewedAt) : ''}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-200">{p.feedback}</p>
        </div>
      ) : null}
      <div className="mt-4 flex justify-end">
        <Button size="sm" variant={reviewed ? 'secondary' : 'primary'} onClick={onReview}>
          <MessageSquareText /> {reviewed ? 'Change feedback' : 'Review'}
        </Button>
      </div>
    </li>
  );
}

/** Projects learners hand in from their dashboard, for the team to review. Super admins only. */
export default function AcademyProjectsPage() {
  const [status, setStatus] = useState<ProjectStatus | ''>('SUBMITTED');
  const [batchId, setBatchId] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<LearnerProject | null>(null);

  const batches = useData(() => listBatches(), []);
  const { data, loading, refreshing, error, reload } = useData(() => listProjects({ status, batchId, page, limit: 20 }), [status, batchId, page]);
  const filtered = !!(status || batchId);

  return (
    <div>
      <AcademyHeader title="Projects" subtitle="Work learners hand in from their dashboard. Your feedback goes back to them with a notification." />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-60">
          <Select
            label=""
            aria-label="Filter by review status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ProjectStatus | '');
              setPage(1);
            }}
            options={[
              { value: 'SUBMITTED', label: `Waiting for review${data ? ` (${data.waiting})` : ''}` },
              { value: 'REVIEWED', label: 'Reviewed' },
              { value: '', label: 'All projects' },
            ]}
          />
        </div>
        <div className="w-full sm:w-60">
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
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} title="Could not load projects" />
      ) : loading || !data ? (
        <TableSkeleton rows={4} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title={status === 'SUBMITTED' ? 'Nothing waiting for review' : filtered ? 'Nothing matches' : 'No projects yet'}
          description={
            status === 'SUBMITTED'
              ? 'Projects learners hand in appear here.'
              : 'Learners hand in projects from the Projects tab on their dashboard.'
          }
        />
      ) : (
        <div className={cn('transition-opacity', refreshing && 'opacity-60')} aria-busy={refreshing}>
          <ul className="grid gap-4">
            {data.items.map((p) => (
              <ProjectCard key={p._id} p={p} onReview={() => setOpen(p)} />
            ))}
          </ul>
          <Pager page={data.page} pages={data.pages} total={data.total} noun="projects" onPage={setPage} />
        </div>
      )}

      {open ? (
        <Review
          project={open}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            reload();
          }}
        />
      ) : null}
    </div>
  );
}
