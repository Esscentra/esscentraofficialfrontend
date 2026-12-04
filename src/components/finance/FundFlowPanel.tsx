import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Eye,
  FileText,
  FileX2,
  Image as ImageIcon,
  PiggyBank,
  Wallet,
} from 'lucide-react';
import { FilePreviewModal } from '@/components/ui/FilePreviewModal';
import { useToast } from '@/components/ui/Toast';
import {
  downloadCommitmentInvoice,
  downloadExpenseAttachment,
  listMyCommitments,
  type Commitment,
} from '@/lib/commitmentApi';
import type { InvoiceDocRef } from '@/lib/investmentApi';
import { downloadInvoicePdf, viewInvoicePdf } from '@/lib/invoiceApi';
import { downloadUrlAsFile } from '@/lib/download';
import { formatDate, inr, percent } from '@/lib/format';
import { getErrorMessage } from '@/lib/utils';

/**
 * ============================================================================
 *  FUND FLOW — investment released vs. what Esscentra spent, with proofs
 * ============================================================================
 *
 * Two ledgers side by side, built from the investor's own commitments
 * (GET /commitments/my): every installment they released, and every expense
 * Esscentra paid out of that money. Each line carries the proof behind it —
 * the uploaded receipt/screenshot and/or the generated invoice or bill — so
 * the investor can open or download it right from the dashboard.
 * ============================================================================
 */

interface ProofFile {
  url: string;
  name: string;
  isPdf: boolean;
  available: boolean;
  download: () => Promise<void>;
}

interface FlowRow {
  id: string;
  date?: string;
  title: string;
  subtitle?: string;
  amount: number;
  files: ProofFile[];
  doc?: InvoiceDocRef;
}

const looksLikePdf = (name?: string, url?: string) =>
  /\.pdf($|\?)/i.test(name ?? '') || /\.pdf($|\?)/i.test(url ?? '') || /\/raw\/upload\//.test(url ?? '');

const byDateDesc = (a: FlowRow, b: FlowRow) =>
  new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime();

export function FundFlowPanel({ className = '' }: { className?: string }) {
  const toast = useToast();
  const [commitments, setCommitments] = useState<Commitment[] | null>(null);
  const [preview, setPreview] = useState<{ file: ProofFile } | null>(null);

  useEffect(() => {
    let active = true;
    listMyCommitments()
      .then((list) => active && setCommitments(list))
      .catch(() => active && setCommitments([]));
    return () => {
      active = false;
    };
  }, []);

  const { released, spent, committed, payments, expenses } = useMemo(() => {
    const list = commitments ?? [];
    const multi = list.length > 1;

    const paymentRows: FlowRow[] = list.flatMap((c) =>
      (c.payments ?? []).map((p) => {
        const name = p.invoiceName || 'payment-proof';
        return {
          id: p.id,
          date: p.investedAt,
          title: p.notes?.trim() || 'Installment received',
          subtitle: multi ? c.title : undefined,
          amount: p.amount,
          doc: p.invoiceDoc,
          files: p.invoiceUrl
            ? [
                {
                  url: p.invoiceUrl,
                  name,
                  isPdf: looksLikePdf(name, p.invoiceUrl),
                  available: p.invoiceAvailable,
                  download: () => downloadCommitmentInvoice(p.id, name),
                },
              ]
            : [],
        };
      }),
    );

    const expenseRows: FlowRow[] = list.flatMap((c) =>
      (c.expenses ?? []).map((x) => ({
        id: x.id,
        date: x.spentAt,
        title: x.category || 'Expense',
        subtitle: [x.description, multi ? c.title : undefined].filter(Boolean).join(' · ') || undefined,
        amount: x.amount,
        doc: x.invoiceDoc,
        files: x.attachments.map((a, index) => ({
          url: a.url,
          name: a.name,
          isPdf: a.isPdf,
          available: a.available,
          download: () => downloadExpenseAttachment(x.id, index, a.name),
        })),
      })),
    );

    return {
      released: list.reduce((sum, c) => sum + c.receivedTotal, 0),
      spent: list.reduce((sum, c) => sum + c.spentTotal, 0),
      committed: list.reduce((sum, c) => sum + c.committedAmount, 0),
      payments: paymentRows.sort(byDateDesc),
      expenses: expenseRows.sort(byDateDesc),
    };
  }, [commitments]);

  // Nothing to show until the investor has a commitment on record.
  if (!commitments || commitments.length === 0) return null;

  const balance = released - spent;
  const utilisation = released > 0 ? Math.min(100, (spent / released) * 100) : 0;
  const proofCount = (rows: FlowRow[]) =>
    rows.filter((r) => r.files.length > 0 || r.doc).length;

  const openFile = (file: ProofFile) => {
    if (!file.available) {
      toast.error('File unavailable', 'This proof was stored on a file account that is no longer connected.');
      return;
    }
    setPreview({ file });
  };

  const saveFile = async (file: ProofFile) => {
    if (!file.available) {
      toast.error('File unavailable', 'This proof was stored on a file account that is no longer connected.');
      return;
    }
    try {
      await file.download();
    } catch (thrown) {
      toast.error('Download failed', getErrorMessage(thrown));
    }
  };

  const openDoc = async (doc: InvoiceDocRef) => {
    try {
      await viewInvoicePdf(doc.id);
    } catch (thrown) {
      toast.error('Could not open document', getErrorMessage(thrown));
    }
  };

  const saveDoc = async (doc: InvoiceDocRef) => {
    try {
      await downloadInvoicePdf(doc.id, `${doc.number}.pdf`);
    } catch (thrown) {
      toast.error('Download failed', getErrorMessage(thrown));
    }
  };

  const iconBtn =
    'grid h-7 w-7 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40';

  const renderProofs = (row: FlowRow) => {
    if (row.files.length === 0 && !row.doc) {
      return (
        <span className="rounded-md border border-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
          No proof
        </span>
      );
    }
    return (
      <div className="flex flex-wrap items-center justify-end gap-1">
        {row.files.map((file, index) =>
          file.available ? (
            <span
              key={`${row.id}-f${index}`}
              className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04]"
            >
              <button
                type="button"
                onClick={() => openFile(file)}
                className={iconBtn}
                title={`View ${file.name}`}
                aria-label={`View ${file.name}`}
              >
                {file.isPdf ? (
                  <FileText className="h-3.5 w-3.5 text-brand-300" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5 text-brand-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void saveFile(file)}
                className={iconBtn}
                title={`Download ${file.name}`}
                aria-label={`Download ${file.name}`}
              >
                <Download className="h-3 w-3" />
              </button>
            </span>
          ) : (
            <span
              key={`${row.id}-f${index}`}
              title={`${file.name} — stored on a file account that is no longer connected`}
              className="grid h-7 w-7 place-items-center rounded-lg text-amber-300/70"
            >
              <FileX2 className="h-3.5 w-3.5" />
            </span>
          ),
        )}
        {row.doc && (
          <span className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04] pl-2">
            <span
              className={`font-mono text-[10px] font-semibold ${
                row.doc.kind === 'BILL' ? 'text-emerald-300' : 'text-brand-300'
              }`}
            >
              {row.doc.number}
            </span>
            <button
              type="button"
              onClick={() => void openDoc(row.doc!)}
              className={iconBtn}
              title={`View ${row.doc.number}`}
              aria-label={`View ${row.doc.number}`}
            >
              <Eye className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => void saveDoc(row.doc!)}
              className={iconBtn}
              title={`Download ${row.doc.number}.pdf`}
              aria-label={`Download ${row.doc.number}`}
            >
              <Download className="h-3 w-3" />
            </button>
          </span>
        )}
      </div>
    );
  };

  const renderLedger = ({
    title,
    hint,
    icon: Icon,
    tone,
    rows,
    total,
    empty,
  }: {
    title: string;
    hint: string;
    icon: typeof Wallet;
    tone: 'green' | 'rose';
    rows: FlowRow[];
    total: number;
    empty: string;
  }) => {
    const accent =
      tone === 'green'
        ? { chip: 'from-emerald-400/25 to-emerald-700/10 text-emerald-200 ring-emerald-400/30', amount: 'text-emerald-300' }
        : { chip: 'from-rose-400/25 to-rose-700/10 text-rose-200 ring-rose-400/30', amount: 'text-rose-300' };

    return (
      <div className="glass-card flex min-w-0 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ring-1 ${accent.chip}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-white">{title}</h3>
              <p className="text-xs text-slate-500">
                {rows.length} {rows.length === 1 ? 'entry' : 'entries'} · {proofCount(rows)} with proof
              </p>
            </div>
          </div>
          <p className={`font-display text-xl font-bold tabular-nums ${accent.amount}`} title={hint}>
            {inr(total)}
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">
            {empty}
          </p>
        ) : (
          <ul className="mt-4 max-h-[520px] divide-y divide-white/[0.06] overflow-y-auto pr-1">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-2">
                    <span className={`font-semibold tabular-nums ${accent.amount}`}>{inr(row.amount)}</span>
                    <span className="truncate text-sm text-slate-200">{row.title}</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {formatDate(row.date)}
                    {row.subtitle ? ` · ${row.subtitle}` : ''}
                  </p>
                </div>
                <div className="shrink-0">{renderProofs(row)}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <section className={`space-y-4 ${className}`}>
      <div>
        <h2 className="text-base font-semibold tracking-tight text-white">
          Investment released vs. Esscentra spend
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Every installment you released and every rupee Esscentra spent from it — with the
          receipt, screenshot or invoice behind each line.
        </p>
      </div>

      {/* ------------------------------ headline ------------------------------ */}
      <div className="glass-card p-5">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Investment released so far', value: released, hint: `of ${inr(committed)} committed`, cls: 'text-emerald-300' },
            { label: 'Spent by Esscentra', value: spent, hint: `${percent(utilisation, 1)} of released funds`, cls: 'text-rose-300' },
            { label: 'Balance with Esscentra', value: balance, hint: 'Released, not yet spent', cls: balance < 0 ? 'text-rose-300' : 'text-white' },
            { label: 'Yet to release', value: Math.max(0, committed - released), hint: 'Remaining on your commitment', cls: 'text-amber-300' },
          ].map((stat) => (
            <div key={stat.label} className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                {stat.label}
              </p>
              <p className={`mt-1.5 font-display text-2xl font-bold leading-none tabular-nums ${stat.cls}`}>
                {inr(stat.value)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">{stat.hint}</p>
            </div>
          ))}
        </div>

        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
            <span className="uppercase tracking-[0.12em] text-slate-500">Released funds used</span>
            <span className="tabular-nums text-slate-400">
              {inr(spent)} of {inr(released)}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-500/15 ring-1 ring-inset ring-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-400 to-rose-600 transition-[width] duration-700"
              style={{ width: `${utilisation}%` }}
            />
          </div>
        </div>
      </div>

      {/* ------------------------------- ledgers ------------------------------ */}
      <div className="grid gap-4 xl:grid-cols-2">
        {renderLedger({
          title: 'Installments released',
          hint: 'Total released',
          icon: ArrowDownLeft,
          tone: 'green',
          rows: payments,
          total: released,
          empty: 'No installments recorded yet.',
        })}
        {renderLedger({
          title: 'Money spent by Esscentra',
          hint: 'Total spent',
          icon: ArrowUpRight,
          tone: 'rose',
          rows: expenses,
          total: spent,
          empty: 'Nothing has been spent from your funds yet.',
        })}
      </div>

      {balance < 0 && (
        <p className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-500/[0.07] px-4 py-3 text-sm text-amber-100">
          <PiggyBank className="h-4 w-4 shrink-0 text-amber-300" />
          Recorded spend is higher than the funds released so far.
        </p>
      )}

      <FilePreviewModal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        url={preview?.file.url}
        title={preview?.file.name ?? 'Proof'}
        subtitle="Proof document"
        kind={preview?.file.isPdf ? 'pdf' : 'image'}
        onDownload={
          preview
            ? () => {
                const file = preview.file;
                void file.download().catch(() =>
                  downloadUrlAsFile(file.url, file.name, file.isPdf ? 'application/pdf' : 'image/jpeg'),
                );
              }
            : undefined
        }
      />
    </section>
  );
}
