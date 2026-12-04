import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Crown,
  Download,
  FileText,
  FileX2,
  Image as ImageIcon,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select, Textarea } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { RowButton } from '@/components/ui/RowButton';
import { Avatar } from '@/components/ui/Avatar';
import { FilePreviewModal } from '@/components/ui/FilePreviewModal';
import { useToast } from '@/components/ui/Toast';
import {
  PROJECT_PAYMENT_MODES,
  createProjectPayment,
  deleteProjectPayment,
  downloadProjectPaymentProof,
  getProjectPayments,
  updateProjectPayment,
  type ProjectPayment,
  type ProjectPaymentKind,
  type ProjectPaymentMode,
  type ProjectPaymentProof,
  type ProjectPaymentsView,
} from '@/lib/projectApi';
import { formatDate, humanize, inr } from '@/lib/format';
import { getErrorMessage } from '@/lib/utils';

/**
 * ============================================================================
 *  PROJECT PAYMENTS — super admin only
 * ============================================================================
 *
 * What the client has paid for this project, who is working on it, and what
 * each of them has been paid. Every line can carry a proof file (bank
 * screenshot, receipt or invoice). Team payouts recorded here are what each
 * person sees as their earnings on their own profile.
 * ============================================================================
 */

const isPdf = (proof: ProjectPaymentProof) =>
  proof.resourceType === 'raw' ||
  (proof.mimeType ?? '').includes('pdf') ||
  (proof.originalName ?? '').toLowerCase().endsWith('.pdf');

const proofName = (proof: ProjectPaymentProof) =>
  proof.originalName?.trim() || `payment-proof.${isPdf(proof) ? 'pdf' : 'jpg'}`;

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** ISO instant → yyyy-mm-dd in IST, for a date input. */
const toDateInput = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : todayLocal();

export function ProjectPayments({
  projectId,
  onTeamChanged,
}: {
  projectId: string;
  /** Lets the page refresh if it shows the team elsewhere. */
  onTeamChanged?: () => void;
}) {
  const toast = useToast();
  const [view, setView] = useState<ProjectPaymentsView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editor, setEditor] = useState<{
    kind: ProjectPaymentKind;
    payment?: ProjectPayment;
    memberId?: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [removeProof, setRemoveProof] = useState(false);
  const [preview, setPreview] = useState<ProjectPayment | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    getProjectPayments(projectId)
      .then((data) => {
        setView(data);
        setError(null);
      })
      .catch((e) => setError(getErrorMessage(e, 'Payments could not be loaded.')))
      .finally(() => setLoading(false));
  }, [projectId]);

  useEffect(load, [load]);

  const openEditor = (kind: ProjectPaymentKind, payment?: ProjectPayment, memberId?: string) => {
    setRemoveProof(false);
    setEditor({ kind, payment, memberId });
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editor) return;
    const f = new FormData(e.currentTarget);
    const file = f.get('proof');
    const amount = Number(f.get('amount'));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter an amount', 'The amount must be more than zero.');
      return;
    }
    const memberId = String(f.get('memberId') ?? '');
    if (editor.kind === 'TEAM_PAYOUT' && !memberId) {
      toast.error('Choose a team member', 'Pick who this payout went to.');
      return;
    }

    const input = {
      kind: editor.kind,
      memberId: editor.kind === 'TEAM_PAYOUT' ? memberId : undefined,
      amount,
      paidAt: String(f.get('paidAt') ?? todayLocal()),
      paymentMode: String(f.get('paymentMode') ?? '') as ProjectPaymentMode | '',
      referenceNumber: String(f.get('referenceNumber') ?? '').trim(),
      notes: String(f.get('notes') ?? '').trim(),
      proof: file instanceof File && file.size > 0 ? file : null,
      removeProof: Boolean(editor.payment && removeProof),
    };

    setSaving(true);
    try {
      if (editor.payment) {
        await updateProjectPayment(editor.payment._id, input);
        toast.success('Payment updated');
      } else {
        await createProjectPayment(projectId, input);
        toast.success(editor.kind === 'CLIENT_RECEIPT' ? 'Client payment recorded' : 'Payout recorded');
      }
      setEditor(null);
      load();
      onTeamChanged?.();
    } catch (err) {
      toast.error('Could not save payment', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (payment: ProjectPayment) => {
    const label = payment.kind === 'CLIENT_RECEIPT' ? 'client payment' : `payout to ${payment.memberName ?? 'team member'}`;
    if (!window.confirm(`Delete this ${label} of ${inr(payment.amount)}? This cannot be undone.`)) return;
    try {
      await deleteProjectPayment(payment._id);
      toast.info('Payment deleted');
      load();
    } catch (err) {
      toast.error('Delete failed', getErrorMessage(err));
    }
  };

  const saveProof = async (payment: ProjectPayment) => {
    if (!payment.proof) return;
    try {
      await downloadProjectPaymentProof(payment._id, proofName(payment.proof));
    } catch (err) {
      toast.error('Download failed', getErrorMessage(err));
    }
  };

  if (loading && !view) {
    return <div className="glass-card h-40 animate-pulse" />;
  }

  if (error || !view) {
    return (
      <div className="glass-card p-5 text-sm text-rose-300">
        {error ?? 'Payments could not be loaded.'}{' '}
        <button type="button" onClick={load} className="font-semibold underline">
          Retry
        </button>
      </div>
    );
  }

  const { summary, members, receipts, payouts } = view;
  const payable = members.filter((m) => m.onTeam);

  const renderProof = (payment: ProjectPayment) => {
    const proof = payment.proof;
    if (!proof) return <span className="text-xs text-slate-600">—</span>;
    if (proof.unavailable) {
      return (
        <span title={`${proofName(proof)} — file no longer stored`} className="text-amber-300/70">
          <FileX2 className="h-4 w-4" />
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04]">
        <RowButton onClick={() => setPreview(payment)} title={`View ${proofName(proof)}`} aria-label="View proof">
          {isPdf(proof) ? <FileText className="h-4 w-4 text-brand-300" /> : <ImageIcon className="h-4 w-4 text-brand-300" />}
        </RowButton>
        <RowButton onClick={() => void saveProof(payment)} title={`Download ${proofName(proof)}`} aria-label="Download proof">
          <Download className="h-3.5 w-3.5" />
        </RowButton>
      </span>
    );
  };

  const renderLedger = (rows: ProjectPayment[], kind: ProjectPaymentKind) => (
    <div className="glass-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] p-4">
        <div className="flex items-center gap-3">
          <span
            className={`grid h-9 w-9 place-items-center rounded-xl ring-1 ${
              kind === 'CLIENT_RECEIPT'
                ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30'
                : 'bg-violet-500/15 text-violet-300 ring-violet-400/30'
            }`}
          >
            {kind === 'CLIENT_RECEIPT' ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-white">
              {kind === 'CLIENT_RECEIPT' ? 'Received from client' : 'Paid to team'}
            </h3>
            <p className="text-xs text-slate-500">
              {rows.length} payment{rows.length === 1 ? '' : 's'} ·{' '}
              {inr(kind === 'CLIENT_RECEIPT' ? summary.receivedFromClient : summary.paidToTeam)}
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => openEditor(kind)}
          disabled={kind === 'TEAM_PAYOUT' && payable.length === 0}
          title={kind === 'TEAM_PAYOUT' && payable.length === 0 ? 'Assign team members to the project first' : undefined}
        >
          <Plus className="h-4 w-4" /> {kind === 'CLIENT_RECEIPT' ? 'Add client payment' : 'Add payout'}
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">
          {kind === 'CLIENT_RECEIPT'
            ? 'No payments from the client recorded yet.'
            : payable.length === 0
              ? 'Assign team members to this project, then record what each was paid.'
              : 'No payouts to the team recorded yet.'}
        </p>
      ) : (
        <div className="max-h-[480px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[#0b1224]/95 text-left text-[11px] uppercase tracking-wider text-slate-500 backdrop-blur">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Date</th>
                {kind === 'TEAM_PAYOUT' && <th className="px-4 py-2.5 font-semibold">Paid to</th>}
                <th className="px-4 py-2.5 font-semibold">Details</th>
                <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                <th className="px-4 py-2.5 font-semibold">Proof</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.map((p) => (
                <tr key={p._id} className="hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-300">{formatDate(p.paidAt)}</td>
                  {kind === 'TEAM_PAYOUT' && (
                    <td className="px-4 py-3 text-slate-200">{p.memberName ?? '—'}</td>
                  )}
                  <td className="max-w-[16rem] px-4 py-3">
                    <p className="truncate text-slate-300">{p.notes || '—'}</p>
                    {(p.paymentMode || p.referenceNumber) && (
                      <p className="truncate text-xs text-slate-500">
                        {[p.paymentMode && humanize(p.paymentMode), p.referenceNumber].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-white">
                    {inr(p.amount)}
                  </td>
                  <td className="px-4 py-3">{renderProof(p)}</td>
                  <td className="px-2 py-3">
                    <div className="flex justify-end gap-1">
                      <RowButton onClick={() => openEditor(p.kind, p)} title="Edit" aria-label="Edit payment">
                        <Pencil className="h-4 w-4" />
                      </RowButton>
                      <RowButton onClick={() => void remove(p)} title="Delete" aria-label="Delete payment" danger>
                        <Trash2 className="h-4 w-4" />
                      </RowButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const editing = editor?.payment;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-white">Payments & team</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          What the client paid, who worked on it, and what each person was paid. Client payments are
          added to company revenue automatically; payouts appear as earnings on each person's profile.
        </p>
      </div>

      {/* ------------------------------ summary ------------------------------ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            icon: Wallet,
            label: 'Received from client',
            value: inr(summary.receivedFromClient),
            hint:
              summary.pendingFromClient !== null
                ? `${inr(summary.pendingFromClient)} pending of ${inr(summary.budget)} budget`
                : 'No budget set',
            cls: 'text-emerald-300',
          },
          {
            icon: Users,
            label: 'Paid to team',
            value: inr(summary.paidToTeam),
            hint: `${summary.payoutCount} payout${summary.payoutCount === 1 ? '' : 's'} · ${payable.length} on team`,
            cls: 'text-violet-300',
          },
          {
            icon: PiggyBank,
            label: 'Retained by Esscentra',
            value: inr(summary.retained),
            hint: 'Received minus paid to team',
            cls: summary.retained < 0 ? 'text-rose-300' : 'text-white',
          },
          {
            icon: ArrowDownLeft,
            label: 'Pending from client',
            value: summary.pendingFromClient !== null ? inr(summary.pendingFromClient) : '—',
            hint: summary.budget ? `Budget ${inr(summary.budget)}` : 'Set a budget to track this',
            cls: 'text-amber-300',
          },
        ].map((card) => (
          <div key={card.label} className="glass-card p-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              <card.icon className="h-3.5 w-3.5" /> {card.label}
            </div>
            <p className={`mt-2 font-display text-xl font-bold tabular-nums ${card.cls}`}>{card.value}</p>
            <p className="mt-1 truncate text-xs text-slate-500">{card.hint}</p>
          </div>
        ))}
      </div>

      {/* -------------------------------- team ------------------------------- */}
      <div className="glass-card p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Working on this project</h3>
          <p className="text-xs text-slate-500">Edit the project to change the team</p>
        </div>
        {members.length === 0 ? (
          <p className="text-sm text-slate-500">No lead or team members assigned yet.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {members.map((m) => (
              <div
                key={m.id}
                className={`flex items-center gap-3 rounded-xl border p-3 ${
                  m.onTeam ? 'border-white/[0.08] bg-white/[0.03]' : 'border-dashed border-white/10 opacity-70'
                }`}
              >
                <Avatar name={m.name} src={m.profileImage} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium text-white">
                    {m.name}
                    {m.isLead && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label="Project lead" />}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {m.onTeam ? (m.isLead ? 'Project lead' : 'Team member') : 'No longer on team'} ·{' '}
                    {m.paymentCount} payout{m.paymentCount === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums text-violet-300">{inr(m.paidTotal)}</p>
                  {m.onTeam && (
                    <button
                      type="button"
                      onClick={() => openEditor('TEAM_PAYOUT', undefined, m.id)}
                      className="text-[11px] font-semibold text-brand-300 hover:text-brand-200"
                    >
                      + Pay
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ------------------------------ ledgers ------------------------------ */}
      <div className="grid gap-4">
        {renderLedger(receipts, 'CLIENT_RECEIPT')}
        {renderLedger(payouts, 'TEAM_PAYOUT')}
      </div>

      {/* ------------------------------- editor ------------------------------ */}
      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={
          editor?.kind === 'CLIENT_RECEIPT'
            ? editing
              ? 'Edit client payment'
              : 'Record client payment'
            : editing
              ? 'Edit team payout'
              : 'Record team payout'
        }
      >
        {editor && (
          <form key={editing?._id ?? `${editor.kind}-${editor.memberId ?? 'new'}`} onSubmit={onSubmit} className="space-y-4">
            {editor.kind === 'TEAM_PAYOUT' && (
              <Select
                label="Paid to"
                name="memberId"
                required
                defaultValue={editing?.memberId ?? editor.memberId ?? ''}
                options={[
                  { value: '', label: 'Choose a team member' },
                  ...members
                    .filter((m) => m.onTeam || m.id === editing?.memberId)
                    .map((m) => ({ value: m.id, label: m.isLead ? `${m.name} (lead)` : m.name })),
                ]}
              />
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Amount (INR)"
                name="amount"
                type="number"
                min={1}
                step="0.01"
                required
                defaultValue={editing?.amount}
              />
              <Input
                label="Payment date"
                name="paidAt"
                type="date"
                required
                defaultValue={toDateInput(editing?.paidAt)}
                className="!pl-4"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Payment mode"
                name="paymentMode"
                defaultValue={editing?.paymentMode ?? ''}
                options={[
                  { value: '', label: 'Not specified' },
                  ...PROJECT_PAYMENT_MODES.map((m) => ({ value: m, label: humanize(m) })),
                ]}
              />
              <Input
                label="Reference / UTR"
                name="referenceNumber"
                defaultValue={editing?.referenceNumber ?? ''}
              />
            </div>

            <Textarea
              label="Notes"
              name="notes"
              rows={2}
              defaultValue={editing?.notes ?? ''}
              placeholder={editor.kind === 'CLIENT_RECEIPT' ? 'e.g. 50% advance' : 'e.g. Design work — milestone 1'}
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-400">
                Proof (screenshot, receipt or invoice)
              </label>
              <input
                type="file"
                name="proof"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                className="block w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-500/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-200 hover:file:bg-brand-500/30"
              />
              {editing?.proof && (
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={removeProof}
                    onChange={(e) => setRemoveProof(e.target.checked)}
                    className="h-3.5 w-3.5 accent-rose-500"
                  />
                  Remove current proof ({proofName(editing.proof)}) — choosing a new file replaces it anyway
                </label>
              )}
              <p className="text-[11px] text-slate-500">PNG, JPG, WEBP or PDF.</p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditor(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Record payment'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <FilePreviewModal
        open={Boolean(preview?.proof)}
        onClose={() => setPreview(null)}
        url={preview?.proof?.url}
        title={preview?.proof ? proofName(preview.proof) : 'Proof'}
        subtitle="Payment proof"
        kind={preview?.proof && isPdf(preview.proof) ? 'pdf' : 'image'}
        onDownload={preview ? () => void saveProof(preview) : undefined}
      />
    </section>
  );
}
