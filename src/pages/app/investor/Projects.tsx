import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  ChevronDown,
  Crown,
  Download,
  FileText,
  FileX2,
  Image as ImageIcon,
  PiggyBank,
  Users,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { FilePreviewModal } from '@/components/ui/FilePreviewModal';
import { useToast } from '@/components/ui/Toast';
import { FinanceCard } from '@/components/finance/FinanceCard';
import { Pill, RangeFilter, statusTone, type DateRange } from '@/components/finance/Controls';
import { CardGridSkeleton, ErrorState, TableSkeleton } from '@/components/finance/States';
import { ProgressBar } from '@/components/charts/CircularProgress';
import {
  downloadProjectPaymentProof,
  getProjectPortfolio,
  type PortfolioProject,
  type ProjectPayment,
  type ProjectPaymentProof,
  type ProjectPortfolio,
} from '@/lib/projectApi';
import { useInvestorData } from './useInvestorData';
import { formatDate, humanize, inr } from '@/lib/format';
import { getErrorMessage } from '@/lib/utils';

/**
 * ============================================================================
 *  PROJECTS — what the company delivers, and where that money goes
 * ============================================================================
 *
 * Every client project: who the client is, what they have paid, who is working
 * on it, what each person was paid, and what Esscentra kept. Each payment
 * carries its proof. Client payments here are the same money that appears as
 * revenue on the Revenue tab.
 * ============================================================================
 */

const isPdf = (proof: ProjectPaymentProof) =>
  proof.resourceType === 'raw' ||
  (proof.mimeType ?? '').includes('pdf') ||
  (proof.originalName ?? '').toLowerCase().endsWith('.pdf');

const proofName = (proof: ProjectPaymentProof) =>
  proof.originalName?.trim() || `payment-proof.${isPdf(proof) ? 'pdf' : 'jpg'}`;

export default function InvestorProjects() {
  const toast = useToast();
  const [range, setRange] = useState<DateRange>({ from: '', to: '' });
  const [openId, setOpenId] = useState<string | null>(null);
  const [preview, setPreview] = useState<ProjectPayment | null>(null);

  const { data, loading, error, reload } = useInvestorData<ProjectPortfolio>(
    () => getProjectPortfolio(range),
    [range.from, range.to],
  );

  const save = async (payment: ProjectPayment) => {
    if (!payment.proof) return;
    try {
      await downloadProjectPaymentProof(payment._id, proofName(payment.proof));
    } catch (err) {
      toast.error('Download failed', getErrorMessage(err));
    }
  };

  const renderProof = (payment: ProjectPayment) => {
    const proof = payment.proof;
    if (!proof) return <span className="text-[11px] text-slate-600">No proof</span>;
    if (proof.unavailable) {
      return (
        <span title={`${proofName(proof)} — file no longer stored`} className="text-amber-300/70">
          <FileX2 className="h-4 w-4" />
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04]">
        <button
          type="button"
          onClick={() => setPreview(payment)}
          className="grid h-7 w-7 place-items-center rounded-lg text-brand-300 hover:bg-white/10"
          title={`View ${proofName(proof)}`}
          aria-label="View proof"
        >
          {isPdf(proof) ? <FileText className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => void save(payment)}
          className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          title={`Download ${proofName(proof)}`}
          aria-label="Download proof"
        >
          <Download className="h-3 w-3" />
        </button>
      </span>
    );
  };

  const renderList = (rows: ProjectPayment[], kind: 'in' | 'out') => (
    <div className="min-w-0 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
      <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
        {kind === 'in' ? (
          <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-300" />
        ) : (
          <ArrowUpRight className="h-3.5 w-3.5 text-violet-300" />
        )}
        {kind === 'in' ? 'Received from client' : 'Paid to team'}
      </p>
      {rows.length === 0 ? (
        <p className="py-3 text-sm text-slate-500">
          {kind === 'in' ? 'No client payments in this period.' : 'No payouts in this period.'}
        </p>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((p) => (
            <li key={p._id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2">
                  <span
                    className={`font-semibold tabular-nums ${kind === 'in' ? 'text-emerald-300' : 'text-violet-300'}`}
                  >
                    {inr(p.amount)}
                  </span>
                  <span className="truncate text-sm text-slate-300">
                    {kind === 'out' ? p.memberName ?? 'Team member' : p.notes || 'Client payment'}
                  </span>
                </p>
                <p className="truncate text-xs text-slate-500">
                  {[
                    formatDate(p.paidAt),
                    p.paymentMode && humanize(p.paymentMode),
                    p.referenceNumber,
                    kind === 'out' ? p.notes : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="shrink-0">{renderProof(p)}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const renderProject = (project: PortfolioProject) => {
    const open = openId === project.id;
    const collected = project.budget > 0 ? (project.received / project.budget) * 100 : 0;

    return (
      <div key={project.id} className="glass-card overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenId(open ? null : project.id)}
          className="flex w-full flex-wrap items-center gap-4 p-5 text-left transition hover:bg-white/[0.02]"
          aria-expanded={open}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-400/25 to-brand-700/10 text-brand-300 ring-1 ring-brand-500/30">
            <Briefcase className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="truncate font-semibold text-white">{project.name}</span>
              <Pill tone={statusTone(project.status === 'IN_PROGRESS' ? 'ACTIVE' : project.status)}>
                {humanize(project.status)}
              </Pill>
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {project.clientName ?? 'No client recorded'} · {project.team.length} on team
              {project.startDate ? ` · since ${formatDate(project.startDate)}` : ''}
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-5 text-right">
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500">Received</dt>
              <dd className="font-semibold tabular-nums text-emerald-300">{inr(project.received)}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500">Paid to team</dt>
              <dd className="font-semibold tabular-nums text-violet-300">{inr(project.paidToTeam)}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500">Retained</dt>
              <dd
                className={`font-semibold tabular-nums ${project.retained < 0 ? 'text-rose-300' : 'text-white'}`}
              >
                {inr(project.retained)}
              </dd>
            </div>
          </dl>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {open && (
          <div className="space-y-4 border-t border-white/[0.06] p-5">
            {project.description && <p className="text-sm text-slate-400">{project.description}</p>}

            {project.budget > 0 && (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
                  <span className="uppercase tracking-[0.12em] text-slate-500">Collected from client</span>
                  <span className="tabular-nums text-slate-400">
                    {inr(project.received)} of {inr(project.budget)}
                    {project.pendingFromClient ? ` · ${inr(project.pendingFromClient)} pending` : ''}
                  </span>
                </div>
                <ProgressBar value={Math.min(100, collected)} color="#34d399" />
              </div>
            )}

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Working on this project
              </p>
              {project.team.length === 0 ? (
                <p className="text-sm text-slate-500">No team assigned yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {project.team.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] py-1.5 pl-1.5 pr-3"
                    >
                      <Avatar name={m.name} src={m.profileImage} className="h-7 w-7" rounded="rounded-lg" />
                      <span className="text-sm text-slate-200">{m.name}</span>
                      {m.isLead && <Crown className="h-3.5 w-3.5 text-amber-300" aria-label="Project lead" />}
                      <span className="text-xs font-semibold tabular-nums text-violet-300">
                        {inr(m.paidTotal)}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {renderList(project.receipts, 'in')}
              {renderList(project.payouts, 'out')}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Company performance"
        title="Projects"
        subtitle="Every client project: what the client paid, who is working on it, what each person was paid and what Esscentra kept — with the proof behind every payment."
      />

      <RangeFilter range={range} onChange={setRange} />

      {loading ? (
        <>
          <CardGridSkeleton />
          <TableSkeleton />
        </>
      ) : error || !data ? (
        <ErrorState message={error ?? 'No data was returned.'} onRetry={reload} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <FinanceCard
              icon={Briefcase}
              label="Projects"
              value={data.totals.projectCount}
              format={(v) => String(v)}
              hint={`${data.totals.activeCount} in progress`}
              tone="brand"
            />
            <FinanceCard
              icon={Wallet}
              label="Received from clients"
              value={data.totals.received}
              format={inr}
              hint={`${inr(data.totals.pendingFromClient)} still pending on budgets`}
              tone="green"
            />
            <FinanceCard
              icon={Users}
              label="Paid to project teams"
              value={data.totals.paidToTeam}
              format={inr}
              hint="Payouts to the people doing the work"
              tone="violet"
            />
            <FinanceCard
              icon={PiggyBank}
              label="Retained by Esscentra"
              value={data.totals.retained}
              format={inr}
              hint="Received minus paid to teams"
              tone={data.totals.retained < 0 ? 'rose' : 'sky'}
            />
          </div>

          {data.projects.length === 0 ? (
            <div className="glass-card p-10 text-center text-sm text-slate-500">
              No projects recorded yet.
            </div>
          ) : (
            <div className="space-y-3">{data.projects.map(renderProject)}</div>
          )}
        </>
      )}

      <FilePreviewModal
        open={Boolean(preview?.proof)}
        onClose={() => setPreview(null)}
        url={preview?.proof?.url}
        title={preview?.proof ? proofName(preview.proof) : 'Proof'}
        subtitle="Payment proof"
        kind={preview?.proof && isPdf(preview.proof) ? 'pdf' : 'image'}
        onDownload={preview ? () => void save(preview) : undefined}
      />
    </div>
  );
}
