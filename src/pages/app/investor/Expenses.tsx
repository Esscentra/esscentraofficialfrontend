import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  FileX2,
  HandCoins,
  Image as ImageIcon,
  Receipt,
  Repeat,
  Wallet,
} from 'lucide-react';
import { FilePreviewModal } from '@/components/ui/FilePreviewModal';
import { useToast } from '@/components/ui/Toast';
import { downloadInvoicePdf, viewInvoicePdf } from '@/lib/invoiceApi';
import { getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/ui/PageHeader';
import { FinanceCard } from '@/components/finance/FinanceCard';
import { FinanceTable, TotalCell } from '@/components/finance/FinanceTable';
import {
  Pill,
  RangeFilter,
  Section,
  statusTone,
  type DateRange,
} from '@/components/finance/Controls';
import { CardGridSkeleton, ErrorState, InfoNote, TableSkeleton } from '@/components/finance/States';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { DonutChart } from '@/components/charts/DonutChart';
import { BarChart } from '@/components/charts/BarChart';
import { SERIES, categoricalColor } from '@/components/charts/chartTheme';
import {
  getExpenseView,
  type ExpenseRow,
  type ExpenseView,
  type FundSpendAttachment,
  type FundSpendRow,
} from '@/lib/investorFinanceApi';
import { downloadExpenseAttachment } from '@/lib/commitmentApi';
import { useInvestorData } from './useInvestorData';
import { formatDate, humanize, inr } from '@/lib/format';

/**
 * ============================================================================
 *  5. EXPENSE DASHBOARD
 * ============================================================================
 *
 * The cost side of the profit calculation, with its approval state visible.
 *
 * Only APPROVED and PAID costs are counted. Showing the pending figure
 * separately is deliberate: an investor should be able to see what is coming
 * without it having already been deducted from the profit they are owed.
 * ============================================================================
 */

export default function InvestorExpenses() {
  const [range, setRange] = useState<DateRange>({ from: '', to: '' });

  const { data, loading, error, reload } = useInvestorData<ExpenseView>(
    () => getExpenseView(range),
    [range.from, range.to],
  );

  const toast = useToast();
  const [preview, setPreview] = useState<{
    url: string;
    name: string;
    kind: 'pdf' | 'image';
    download: () => Promise<void>;
  } | null>(null);

  const fundRows = useMemo(() => data?.fundSpend?.rows ?? [], [data]);
  const fundTotal = data?.fundSpend?.totals.total ?? 0;

  // Charts cover everything spent: recognised business costs plus the money
  // spent out of the investor's funds, merged by category.
  const categories = useMemo(() => {
    const merged = new Map<string, { label: string; total: number }>();
    for (const c of data?.byCategory ?? []) {
      const key = c.category.toUpperCase();
      merged.set(key, { label: c.label, total: (merged.get(key)?.total ?? 0) + c.total });
    }
    for (const row of fundRows) {
      const key = row.category.toUpperCase();
      const prev = merged.get(key);
      merged.set(key, {
        label: prev?.label ?? humanize(row.category),
        total: (prev?.total ?? 0) + row.amount,
      });
    }
    return [...merged.values()].filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  }, [data, fundRows]);

  const openAttachment = (row: FundSpendRow, file: FundSpendAttachment, index: number) => {
    const name = attachmentName(file, index);
    setPreview({
      url: file.url,
      name,
      kind: isPdfAttachment(file) ? 'pdf' : 'image',
      download: () => downloadExpenseAttachment(row.id, index, name),
    });
  };

  const run = async (task: () => Promise<void>, failTitle: string) => {
    try {
      await task();
    } catch (thrown) {
      toast.error(failTitle, getErrorMessage(thrown));
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Company performance"
        title="Expenses"
        subtitle="What Esscentra spends: money spent from your investment funds, with proofs, and the operating costs deducted from revenue to give net profit."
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <FinanceCard
              icon={HandCoins}
              label="Spent from your funds"
              value={fundTotal}
              format={inr}
              hint={`${fundRows.length} item${fundRows.length === 1 ? '' : 's'} · ${periodLabel(range)}`}
              tone="violet"
            />
            <FinanceCard
              icon={Wallet}
              label="Total expenses"
              value={data.totals.totalExpenses}
              format={inr}
              hint={`${data.totals.recognisedCount} recognised item${
                data.totals.recognisedCount === 1 ? '' : 's'
              }`}
              tone="rose"
            />
            <FinanceCard
              icon={CheckCircle2}
              label="Paid"
              value={data.totals.paidAmount}
              format={inr}
              hint="Settled with the vendor"
              tone="green"
            />
            <FinanceCard
              icon={Clock}
              label="Approved, unpaid"
              value={data.totals.unpaidApprovedAmount}
              format={inr}
              hint="Counted in profit, not yet settled"
              tone="sky"
            />
            <FinanceCard
              icon={Receipt}
              label="Awaiting approval"
              value={data.totals.pendingAmount}
              format={inr}
              hint={`${data.totals.pendingCount} item${
                data.totals.pendingCount === 1 ? '' : 's'
              } — not in profit yet`}
              tone="amber"
            />
          </div>

          {/*
            Costs reach the P&L from three modules. Naming them keeps the
            headline reconcilable — an investor can see why the total is larger
            than the expense ledger alone.
          */}
          {(data.totals.vendorBillAmount > 0 ||
            data.totals.contractorPaymentAmount > 0) && (
            <div className="glass-card flex flex-wrap gap-x-10 gap-y-4 p-5">
              <SourceFigure
                label="Recorded expenses"
                value={data.totals.businessExpenseAmount}
              />
              <SourceFigure label="Vendor bills" value={data.totals.vendorBillAmount} />
              <SourceFigure
                label="Contractor payments"
                value={data.totals.contractorPaymentAmount}
              />
            </div>
          )}

          {data.totals.pendingAmount > 0 && (
            <InfoNote tone="info">
              {inr(data.totals.pendingAmount)} of costs is still awaiting approval or
              release and has <strong>not</strong> been deducted from profit. Net profit
              will fall by that amount once all of it is approved and paid.
            </InfoNote>
          )}

          <div className="grid gap-5 xl:grid-cols-2">
            <ChartFrame
              title="Expenses by category"
              subtitle="Business costs and fund spend in this period"
              isEmpty={categories.length === 0}
            >
              <DonutChart
                slices={categories.map((category, index) => ({
                  label: category.label,
                  value: category.total,
                  color: categoricalColor(index),
                }))}
                formatValue={inr}
                centerLabel="Expenses"
              />
            </ChartFrame>

            <ChartFrame
              title="Spend per category"
              subtitle="All spend, largest first"
              isEmpty={categories.length === 0}
            >
              <BarChart
                categories={categories.map((category) => category.label)}
                series={[
                  {
                    key: 'spend',
                    label: 'Spend',
                    color: SERIES.expenses,
                    values: categories.map((category) => category.total),
                  },
                ]}
              />
            </ChartFrame>
          </div>

          <Section
            title="Spent from your investment funds"
            description="Every rupee Esscentra spent out of the money you released, with the receipt, screenshot or bill behind it. This is capital deployment, so it is not deducted from net profit."
          >
            <FinanceTable<FundSpendRow>
              rows={fundRows}
              rowKey={(row) => row.id}
              emptyTitle="No fund spend in this period"
              emptyMessage="Money spent from your commitments will appear here with its proof."
              maxHeight={620}
              columns={[
                {
                  key: 'date',
                  header: 'Date',
                  render: (row) => (
                    <span className="whitespace-nowrap text-slate-300">
                      {formatDate(row.spentAt)}
                    </span>
                  ),
                },
                {
                  key: 'category',
                  header: 'Category',
                  render: (row) => <Pill tone="violet">{humanize(row.category)}</Pill>,
                },
                {
                  key: 'description',
                  header: 'Description',
                  render: (row) => (
                    <div className="min-w-0">
                      <p className="truncate text-slate-200">{row.description || '—'}</p>
                      {row.commitmentTitle && (
                        <p className="truncate text-xs text-slate-500">{row.commitmentTitle}</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  numeric: true,
                  render: (row) => (
                    <span className="font-semibold text-white">{inr(row.amount)}</span>
                  ),
                },
                {
                  key: 'proof',
                  header: 'Proof',
                  render: (row) =>
                    row.attachments.length === 0 && !row.invoiceDoc ? (
                      <span className="text-xs text-slate-600">No proof</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {row.attachments.map((file, index) =>
                          file.unavailable ? (
                            <span
                              key={index}
                              title={`${attachmentName(file, index)} — file no longer stored`}
                              className="grid h-7 w-7 place-items-center rounded-lg text-amber-300/70"
                            >
                              <FileX2 className="h-3.5 w-3.5" />
                            </span>
                          ) : (
                            <span
                              key={index}
                              className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04]"
                            >
                              <button
                                type="button"
                                onClick={() => openAttachment(row, file, index)}
                                className={ICON_BTN}
                                title={`View ${attachmentName(file, index)}`}
                                aria-label={`View ${attachmentName(file, index)}`}
                              >
                                {isPdfAttachment(file) ? (
                                  <FileText className="h-3.5 w-3.5 text-brand-300" />
                                ) : (
                                  <ImageIcon className="h-3.5 w-3.5 text-brand-300" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void run(
                                    () =>
                                      downloadExpenseAttachment(
                                        row.id,
                                        index,
                                        attachmentName(file, index),
                                      ),
                                    'Download failed',
                                  )
                                }
                                className={ICON_BTN}
                                title={`Download ${attachmentName(file, index)}`}
                                aria-label={`Download ${attachmentName(file, index)}`}
                              >
                                <Download className="h-3 w-3" />
                              </button>
                            </span>
                          ),
                        )}
                        {row.invoiceDoc && (
                          <span className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04] pl-2">
                            <span
                              className={`font-mono text-[10px] font-semibold ${
                                row.invoiceDoc.kind === 'BILL' ? 'text-emerald-300' : 'text-brand-300'
                              }`}
                            >
                              {row.invoiceDoc.number}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void run(
                                  () => viewInvoicePdf(row.invoiceDoc!.id),
                                  'Could not open document',
                                )
                              }
                              className={ICON_BTN}
                              title={`View ${row.invoiceDoc.number}`}
                              aria-label={`View ${row.invoiceDoc.number}`}
                            >
                              <Eye className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void run(
                                  () =>
                                    downloadInvoicePdf(
                                      row.invoiceDoc!.id,
                                      `${row.invoiceDoc!.number}.pdf`,
                                    ),
                                  'Download failed',
                                )
                              }
                              className={ICON_BTN}
                              title={`Download ${row.invoiceDoc.number}.pdf`}
                              aria-label={`Download ${row.invoiceDoc.number}`}
                            >
                              <Download className="h-3 w-3" />
                            </button>
                          </span>
                        )}
                      </div>
                    ),
                },
              ]}
              footer={
                <>
                  <TotalCell numeric={false} colSpan={3}>
                    Total spent from your funds
                  </TotalCell>
                  <TotalCell>{inr(fundTotal)}</TotalCell>
                  <TotalCell numeric={false}>
                    <span className="text-slate-400">
                      {fundRows.length} item{fundRows.length === 1 ? '' : 's'}
                    </span>
                  </TotalCell>
                </>
              }
            />
          </Section>

          <Section
            title="Business expense records"
            description="Operating costs. Only approved and paid expenses reduce net profit."
          >
            <FinanceTable<ExpenseRow>
              rows={data.rows}
              rowKey={(row) => row.id}
              emptyTitle="No expenses in this period"
              emptyMessage="Business costs recorded by the admin team will appear here."
              maxHeight={620}
              columns={[
                {
                  key: 'date',
                  header: 'Date',
                  render: (row) => (
                    <span className="whitespace-nowrap text-slate-300">
                      {formatDate(row.spentAt)}
                    </span>
                  ),
                },
                {
                  key: 'category',
                  header: 'Category',
                  render: (row) => <Pill tone="blue">{humanize(row.category)}</Pill>,
                },
                {
                  key: 'description',
                  header: 'Description',
                  render: (row) => (
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate text-slate-200">
                        {row.description}
                        {row.isRecurring && (
                          <Repeat
                            className="h-3.5 w-3.5 shrink-0 text-brand-300"
                            aria-label="Recurring cost"
                          />
                        )}
                      </p>
                      {row.vendor && (
                        <p className="truncate text-xs text-slate-500">{row.vendor}</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  numeric: true,
                  render: (row) => (
                    <span className="font-semibold text-white">{inr(row.amount)}</span>
                  ),
                },
                {
                  key: 'approver',
                  header: 'Approved by',
                  hideOnMobile: true,
                  render: (row) => (
                    <span className="text-slate-400">{row.approvedByName ?? '—'}</span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  align: 'center',
                  render: (row) => (
                    <Pill tone={statusTone(row.status)}>{humanize(row.status)}</Pill>
                  ),
                },
              ]}
              footer={
                <>
                  <TotalCell numeric={false} colSpan={3}>
                    Total expenses
                  </TotalCell>
                  <TotalCell>{inr(data.totals.totalExpenses)}</TotalCell>
                  <TotalCell numeric={false} hideOnMobile>
                    <span />
                  </TotalCell>
                  <TotalCell numeric={false}>
                    <span />
                  </TotalCell>
                </>
              }
            />
          </Section>

        </>
      )}

      <FilePreviewModal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        url={preview?.url}
        title={preview?.name ?? 'Proof'}
        subtitle="Expense proof"
        kind={preview?.kind ?? 'pdf'}
        onDownload={
          preview ? () => void run(preview.download, 'Download failed') : undefined
        }
      />
    </div>
  );
}

/** Human label for the active date range, e.g. "1 Dec 2026 – 4 Dec 2026". */
function periodLabel(range: DateRange): string {
  if (!range.from && !range.to) return 'all time';
  if (range.from && range.to) return `${formatDate(range.from)} – ${formatDate(range.to)}`;
  return range.from ? `from ${formatDate(range.from)}` : `until ${formatDate(range.to)}`;
}

const ICON_BTN =
  'grid h-7 w-7 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white';

const isPdfAttachment = (file: FundSpendAttachment): boolean =>
  file.resourceType === 'raw' ||
  (file.mimeType ?? '').includes('pdf') ||
  (file.originalName ?? '').toLowerCase().endsWith('.pdf');

const attachmentName = (file: FundSpendAttachment, index: number): string =>
  file.originalName?.trim() || `proof-${index + 1}.${isPdfAttachment(file) ? 'pdf' : 'jpg'}`;

/** One source's contribution to the recognised total. */
function SourceFigure({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="mt-0.5 text-lg font-bold tabular-nums text-white">{inr(value)}</p>
    </div>
  );
}
