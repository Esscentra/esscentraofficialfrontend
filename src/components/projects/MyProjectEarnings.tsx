import { useEffect, useState } from 'react';
import { Briefcase, CalendarDays, Download, FileText, Image as ImageIcon, IndianRupee, Wallet } from 'lucide-react';
import { FilePreviewModal } from '@/components/ui/FilePreviewModal';
import { useToast } from '@/components/ui/Toast';
import {
  downloadProjectPaymentProof,
  getMyProjectEarnings,
  type MyProjectEarnings as Earnings,
  type ProjectPaymentProof,
} from '@/lib/projectApi';
import { formatDate, humanize, inr } from '@/lib/format';
import { getErrorMessage } from '@/lib/utils';

/**
 * The signed-in person's own project earnings: every payout the super admin
 * recorded for them, grouped by project, each with its proof. Renders nothing
 * for someone who is on no project and has never been paid.
 */

const isPdf = (proof: ProjectPaymentProof) =>
  proof.resourceType === 'raw' ||
  (proof.mimeType ?? '').includes('pdf') ||
  (proof.originalName ?? '').toLowerCase().endsWith('.pdf');

const proofName = (proof: ProjectPaymentProof) =>
  proof.originalName?.trim() || `payment-proof.${isPdf(proof) ? 'pdf' : 'jpg'}`;

export function MyProjectEarnings({ className = '' }: { className?: string }) {
  const toast = useToast();
  const [data, setData] = useState<Earnings | null>(null);
  const [preview, setPreview] = useState<{ id: string; proof: ProjectPaymentProof } | null>(null);

  useEffect(() => {
    let active = true;
    getMyProjectEarnings()
      .then((d) => active && setData(d))
      .catch(() => active && setData(null));
    return () => {
      active = false;
    };
  }, []);

  if (!data || (data.payments.length === 0 && data.projects.length === 0)) return null;

  const { summary, projects, payments } = data;

  const save = async (id: string, proof: ProjectPaymentProof) => {
    try {
      await downloadProjectPaymentProof(id, proofName(proof));
    } catch (err) {
      toast.error('Download failed', getErrorMessage(err));
    }
  };

  return (
    <section className={`glass-card p-5 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-400/25 to-violet-700/10 text-violet-200 ring-1 ring-violet-400/30">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-semibold text-white">My project earnings</h2>
            <p className="text-xs text-slate-500">What Esscentra has paid you for your project work</p>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: IndianRupee, label: 'Total earned', value: inr(summary.total), cls: 'text-violet-300' },
          { icon: CalendarDays, label: 'This month', value: inr(summary.thisMonth), cls: 'text-white' },
          { icon: Briefcase, label: 'Projects', value: String(summary.projectCount), cls: 'text-white' },
          {
            icon: Wallet,
            label: 'Last paid',
            value: summary.lastPaidAt ? formatDate(summary.lastPaidAt) : '—',
            cls: 'text-white',
          },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              <s.icon className="h-3 w-3" /> {s.label}
            </p>
            <p className={`mt-1.5 font-display text-lg font-bold tabular-nums ${s.cls}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {projects.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">By project</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {projects.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{p.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {[p.clientName, p.role === 'LEAD' ? 'Lead' : 'Member', p.status && humanize(p.status)]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums text-violet-300">{inr(p.total)}</p>
                  <p className="text-[11px] text-slate-500">
                    {p.count} payment{p.count === 1 ? '' : 's'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Payment history</p>
        {payments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">
            No payments recorded yet. They will appear here once the admin records them.
          </p>
        ) : (
          <ul className="max-h-[420px] divide-y divide-white/[0.06] overflow-y-auto pr-1">
            {payments.map((p) => (
              <li key={p._id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-2">
                    <span className="font-semibold tabular-nums text-white">{inr(p.amount)}</span>
                    <span className="truncate text-sm text-slate-300">{p.projectName}</span>
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {[formatDate(p.paidAt), p.paymentMode && humanize(p.paymentMode), p.referenceNumber, p.notes]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {p.proof && !p.proof.unavailable && (
                  <span className="inline-flex shrink-0 items-center rounded-lg border border-white/10 bg-white/[0.04]">
                    <button
                      type="button"
                      onClick={() => setPreview({ id: p._id, proof: p.proof! })}
                      className="grid h-7 w-7 place-items-center rounded-lg text-brand-300 hover:bg-white/10"
                      title={`View ${proofName(p.proof)}`}
                    >
                      {isPdf(p.proof) ? <FileText className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void save(p._id, p.proof!)}
                      className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                      title={`Download ${proofName(p.proof)}`}
                    >
                      <Download className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <FilePreviewModal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        url={preview?.proof.url}
        title={preview ? proofName(preview.proof) : 'Proof'}
        subtitle="Payment proof"
        kind={preview && isPdf(preview.proof) ? 'pdf' : 'image'}
        onDownload={preview ? () => void save(preview.id, preview.proof) : undefined}
      />
    </section>
  );
}
