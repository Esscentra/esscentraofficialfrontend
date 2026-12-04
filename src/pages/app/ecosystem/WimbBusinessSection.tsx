import { useEffect, useMemo, useState } from 'react';
import {
  Bus,
  IndianRupee,
  LifeBuoy,
  RefreshCw,
  Search,
  ShieldAlert,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react';
import { FinanceCard } from '@/components/finance/FinanceCard';
import { FinanceTable } from '@/components/finance/FinanceTable';
import { Pill } from '@/components/finance/Controls';
import { CardGridSkeleton, InfoNote } from '@/components/finance/States';
import { BarChart } from '@/components/charts/BarChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { Button } from '@/components/ui/Button';
import {
  getWimbBusiness,
  type WimbBusiness,
  type WimbPayment,
  type WimbRider,
  type WimbSupport,
  type WimbTicket,
} from '@/lib/ecosystemApi';
import { ApiError } from '@/lib/api';
import { formatDate, formatDateTime, humanize, inr } from '@/lib/format';
import { cn, getErrorMessage } from '@/lib/utils';
import { Card, ShareStatement, monthShort } from './BusinessSection';

/**
 * ============================================================================
 *  WHEREISMYBUS — riders, tickets, payments, trips, safety, support
 * ============================================================================
 *
 * Read server-to-server from WhereIsMyBus's own API (GET /api/hub/summary),
 * so it needs no account login. Investors see the figures; the lists of
 * people are for super admins only (the backend leaves them out otherwise).
 * ============================================================================
 */

type ListTab = 'riders' | 'payments' | 'tickets' | 'support';

const SAFETY_LABEL: Record<string, string> = {
  rash: 'Rash driving',
  phone: 'Driver on phone',
  overspeed: 'Over-speeding',
  drunk: 'Drunk driving',
  breakdown: 'Breakdown',
  other: 'Other',
};

const n = (value: number) => value.toLocaleString('en-IN');

function Row({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-400">{label}</dt>
      <dd className={cn('font-semibold tabular-nums text-white', tone)}>{value}</dd>
    </div>
  );
}

function Person({ name, email, phone }: { name: string | null; email: string | null; phone: string | null }) {
  const label = name || email || phone || 'Rider';
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-200">
        {label.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0">
        <p className="truncate font-medium text-white">{name || '—'}</p>
        <p className="truncate text-xs text-slate-500">{[email, phone].filter(Boolean).join(' · ') || 'No contact saved'}</p>
      </div>
    </div>
  );
}

export function WimbBusinessSection({ platformId, platformName, isSuperAdmin }: { platformId: string; platformName: string; isSuperAdmin: boolean }) {
  const [data, setData] = useState<WimbBusiness | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [shareView, setShareView] = useState<'lifetime' | 'thisMonth'>('lifetime');
  const [tab, setTab] = useState<ListTab>('riders');
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getWimbBusiness(platformId));
    } catch (thrown) {
      setError({ status: thrown instanceof ApiError ? thrown.status : 0, message: getErrorMessage(thrown) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setData(null);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platformId]);

  const term = search.trim().toLowerCase();
  const matches = (...fields: Array<string | null | undefined>) =>
    !term || fields.some((field) => field?.toLowerCase().includes(term));

  const riders = useMemo(
    () => (data?.recentUsers ?? []).filter((u) => matches(u.name, u.email, u.phone, u.referralCode)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, term],
  );
  const payments = useMemo(
    () => (data?.recentPayments ?? []).filter((p) => matches(p.name, p.email, p.phone, p.ticketId, p.razorpayPaymentId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, term],
  );
  const tickets = useMemo(
    () => (data?.recentTickets ?? []).filter((t) => matches(t.name, t.email, t.phone, t.id, t.route?.number, t.route?.from, t.route?.to)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, term],
  );
  const support = useMemo(
    () => (data?.supportRequests ?? []).filter((s) => matches(s.name, s.email, s.phone, s.subject, s.message)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, term],
  );

  if (loading && !data) {
    return (
      <section className="space-y-4">
        <CardGridSkeleton />
        <div className="glass-card h-56 animate-pulse" />
      </section>
    );
  }

  if (error || !data) {
    return (
      <InfoNote tone={error?.status === 409 ? 'info' : 'warning'}>
        {error?.message ?? 'The business summary is unavailable.'}{' '}
        {isSuperAdmin && error?.status === 409 && (
          <>Generate one long random key and set it as <code>HUB_API_KEY</code> on {platformName}’s server and as <code>WIMB_HUB_API_KEY</code> on this hub’s backend.</>
        )}
      </InfoNote>
    );
  }

  const split = data.shares[shareView];
  const signInSlices = [
    { label: 'Google', value: data.users.withGoogle, color: '#3f7bfd' },
    { label: 'Mobile number', value: data.users.withPhone, color: '#22c08a' },
  ].filter((s) => s.value > 0);
  const sourceSlices = [
    { label: 'Ticket bought', value: data.journeys.bySource.ticket ?? 0, color: '#f0b429' },
    { label: '“I’m on this bus”', value: data.journeys.bySource.boarded ?? 0, color: '#a78bfa' },
  ].filter((s) => s.value > 0);
  const hasPeople = isSuperAdmin && !!data.recentUsers;

  const tabs: Array<{ key: ListTab; label: string; count: number }> = [
    { key: 'riders', label: 'Riders', count: data.users.total },
    { key: 'payments', label: 'Payments', count: data.revenue.payments + data.revenue.testMode.count },
    { key: 'tickets', label: 'Tickets', count: data.tickets.total },
    { key: 'support', label: 'Support', count: data.support.open + data.support.closed },
  ];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Business</h2>
          <p className="text-xs text-slate-500">
            From {platformName} directly · updated {formatDateTime(data.generatedAt)}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void load()} loading={loading}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <FinanceCard
          icon={Users}
          label="Riders"
          value={n(data.users.total)}
          hint={`${data.users.signupsThisMonth} joined this month · ${data.users.activeLast30Days} active in 30 days`}
          tone="brand"
        />
        <FinanceCard
          icon={IndianRupee}
          label="Revenue received"
          value={data.revenue.total}
          format={inr}
          hint={`${inr(data.revenue.thisMonth)} this month · ${data.revenue.payments} payments`}
          tone="amber"
        />
        <FinanceCard
          icon={Ticket}
          label="Tickets"
          value={n(data.tickets.total)}
          hint={`${n(data.tickets.passengers)} passengers · ${data.tickets.thisMonth} this month`}
          tone="violet"
        />
        <FinanceCard
          icon={Bus}
          label="Trips tracked"
          value={n(data.journeys.total)}
          hint={`${data.journeys.thisMonth} this month · ${data.journeys.ridersLast30Days} riders in 30 days`}
          tone="green"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Payments" subtitle="Online ticket payments (Razorpay)">
          <dl className="space-y-3 text-sm">
            <Row label="Paying riders" value={n(data.revenue.payingUsers)} />
            <Row label="Average ticket" value={inr(data.revenue.averageTicket)} />
            <Row label="Refunded" value={`${data.revenue.refunded.count} · ${inr(data.revenue.refunded.amount)}`} />
            <Row label="Failed" value={n(data.revenue.failed)} />
            <div className="border-t border-white/5 pt-3">
              <Row label="Test-mode / demo (not revenue)" value={`${data.revenue.testMode.count} · ${inr(data.revenue.testMode.amount)}`} tone="text-slate-400" />
            </div>
          </dl>
        </Card>

        <Card title="Riders" subtitle="Accounts and how they sign in">
          {signInSlices.length ? (
            <DonutChart slices={signInSlices} size={110} centerLabel="sign-ins" formatValue={(v) => String(Math.round(v))} />
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">No riders yet.</p>
          )}
          <dl className="mt-4 space-y-2 text-sm">
            <Row label="Active in the last 7 days" value={n(data.users.activeLast7Days)} />
            <Row label="Joined through a referral" value={n(data.users.referred)} />
            <Row label="Deactivated" value={n(data.users.deactivated)} tone="text-slate-400" />
          </dl>
        </Card>

        <Card title="Right now" subtitle="Features in use at this moment">
          <dl className="space-y-3 text-sm">
            <Row label="Trips shared with family" value={n(data.engagement.activeTripShares)} />
            <Row label="Stop alerts set" value={n(data.engagement.activeStopAlerts)} />
            <Row label="Bus positions shared (7 days)" value={n(data.engagement.busReportsLast7Days)} />
            <Row label="Open support requests" value={n(data.support.open)} tone={data.support.open ? 'text-amber-300' : undefined} />
            <Row
              label="Safety reports (active)"
              value={n(data.safety.activeReports)}
              tone={data.safety.activeReports ? 'text-rose-300' : undefined}
            />
          </dl>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartFrame title="Revenue by month" subtitle="Payments received, last 12 months" isEmpty={!data.revenue.byMonth.some((m) => m.amount > 0)} emptyMessage="No payments received yet.">
          <BarChart
            categories={data.revenue.byMonth.map((m) => monthShort(m.month))}
            series={[{ key: 'revenue', label: 'Revenue', color: '#f0b429', values: data.revenue.byMonth.map((m) => m.amount) }]}
            formatValue={inr}
          />
        </ChartFrame>
        <ChartFrame title="New riders by month" subtitle="Sign-ups, last 12 months" isEmpty={!data.users.signupsByMonth.some((m) => m.count > 0)}>
          <BarChart
            categories={data.users.signupsByMonth.map((m) => monthShort(m.month))}
            series={[{ key: 'signups', label: 'Sign-ups', color: '#3f7bfd', values: data.users.signupsByMonth.map((m) => m.count) }]}
            formatValue={(v) => String(Math.round(v))}
          />
        </ChartFrame>
        <ChartFrame title="Tickets and trips by month" subtitle="Last 12 months" isEmpty={!data.tickets.byMonth.some((m) => m.count > 0) && !data.journeys.byMonth.some((m) => m.count > 0)}>
          <BarChart
            categories={data.tickets.byMonth.map((m) => monthShort(m.month))}
            series={[
              { key: 'tickets', label: 'Tickets', color: '#a78bfa', values: data.tickets.byMonth.map((m) => m.count) },
              { key: 'trips', label: 'Trips tracked', color: '#22c08a', values: data.journeys.byMonth.map((m) => m.count) },
            ]}
            formatValue={(v) => String(Math.round(v))}
          />
        </ChartFrame>
        <Card title="Most-used routes" subtitle="By trips riders tracked or bought tickets for">
          {data.journeys.topRoutes.length ? (
            <ol className="space-y-2 text-sm">
              {data.journeys.topRoutes.map((r, i) => (
                <li key={`${r.route}-${r.headsign}-${i}`} className="flex items-center gap-3">
                  <span className="w-5 text-right text-xs tabular-nums text-slate-500">{i + 1}</span>
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs font-semibold text-white">{r.route ?? '—'}</span>
                  <span className="min-w-0 flex-1 truncate text-slate-300">{r.headsign ?? ''}</span>
                  <span className="text-xs tabular-nums text-slate-400">{n(r.journeys)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">No trips yet.</p>
          )}
          {sourceSlices.length > 0 && (
            <div className="mt-4 border-t border-white/5 pt-4">
              <DonutChart slices={sourceSlices} size={90} centerLabel="trips" formatValue={(v) => String(Math.round(v))} />
            </div>
          )}
        </Card>
      </div>

      {data.safety.activeReports > 0 && (
        <Card title="Safety reports" subtitle="Rider reports about buses, still active">
          <div className="flex flex-wrap gap-2">
            {Object.entries(data.safety.byKind).map(([kind, count]) => (
              <span key={kind} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/10 px-2.5 py-1 text-xs text-rose-200 ring-1 ring-rose-400/20">
                <ShieldAlert className="h-3.5 w-3.5" /> {SAFETY_LABEL[kind] ?? humanize(kind)} · {count}
              </span>
            ))}
          </div>
        </Card>
      )}

      <div className="glass-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/25">
              <Wallet className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-white">Admin shares</h3>
              <p className="text-xs text-slate-500">{platformName}’s revenue, split by its agreement and then the parent split</p>
            </div>
          </div>
          <div className="flex rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-xs">
            {(['lifetime', 'thisMonth'] as const).map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => setShareView(view)}
                className={cn('rounded-md px-3 py-1.5 font-medium transition', shareView === view ? 'bg-brand-500 text-white' : 'text-slate-400 hover:text-white')}
              >
                {view === 'lifetime' ? 'All time' : 'This month'}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3"><ShareStatement split={split} /></div>
          <div className="lg:col-span-2">
            {split.revenue > 0 ? (
              <DonutChart
                slices={[
                  ...split.platformLines.map((l) => ({ label: l.name, value: l.amount })),
                  ...split.parentLines.map((l) => ({ label: `${l.name} (via Esscentra)`, value: l.amount })),
                ]}
                size={150}
                centerLabel="shared"
                formatValue={inr}
              />
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">No revenue to share for this period yet.</p>
            )}
          </div>
        </div>
      </div>

      {hasPeople && (
        <div className="glass-card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-xs">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={cn('rounded-md px-3 py-1.5 font-medium transition', tab === t.key ? 'bg-brand-500 text-white' : 'text-slate-400 hover:text-white')}
                >
                  {t.label} <span className="opacity-70">{n(t.count)}</span>
                </button>
              ))}
            </div>
            <label className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, phone or id"
                className="h-9 w-64 rounded-lg border border-white/10 bg-white/[0.05] pl-8 pr-3 text-xs text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-400/50"
              />
            </label>
          </div>

          {tab === 'riders' && (
            <>
              {data.users.total > (data.recentUsersLimit ?? 0) && (
                <p className="mb-3 text-xs text-slate-500">Newest {data.recentUsersLimit} of {n(data.users.total)} riders.</p>
              )}
              <FinanceTable<WimbRider>
                rows={riders}
                rowKey={(u) => u.id}
                emptyTitle="No riders match"
                maxHeight={560}
                columns={[
                  { key: 'rider', header: 'Rider', render: (u) => <Person name={u.name} email={u.email} phone={u.phone} /> },
                  { key: 'signin', header: 'Signs in with', render: (u) => <span className="text-xs text-slate-300">{u.signIn.map((s) => (s === 'phone' ? 'Mobile' : humanize(s))).join(' + ') || '—'}</span> },
                  { key: 'status', header: 'Status', render: (u) => <Pill tone={u.status === 'active' ? 'green' : 'gray'}>{humanize(u.status)}</Pill> },
                  { key: 'referrals', header: 'Referrals', numeric: true, hideOnMobile: true, render: (u) => u.referrals },
                  { key: 'joined', header: 'Joined', hideOnMobile: true, render: (u) => <span className="whitespace-nowrap text-slate-400">{formatDate(u.joinedAt)}</span> },
                  { key: 'seen', header: 'Last seen', hideOnMobile: true, render: (u) => <span className="whitespace-nowrap text-slate-400">{formatDate(u.lastSeenAt)}</span> },
                ]}
              />
            </>
          )}

          {tab === 'payments' && (
            <FinanceTable<WimbPayment>
              rows={payments}
              rowKey={(p) => p.id}
              emptyTitle="No payments match"
              maxHeight={560}
              columns={[
                { key: 'rider', header: 'Rider', render: (p) => <Person name={p.name} email={p.email} phone={p.phone} /> },
                { key: 'amount', header: 'Amount', numeric: true, render: (p) => <span className="font-semibold text-white">{inr(p.amount)}</span> },
                {
                  key: 'status',
                  header: 'Status',
                  render: (p) => (
                    <span className="flex flex-wrap gap-1">
                      <Pill tone={p.status === 'paid' ? 'green' : p.status === 'refunded' ? 'amber' : 'red'}>{humanize(p.status)}</Pill>
                      {p.testMode && <Pill tone="gray">Test</Pill>}
                    </span>
                  ),
                },
                { key: 'method', header: 'Method', hideOnMobile: true, render: (p) => <span className="text-xs text-slate-300">{humanize(p.method)}</span> },
                { key: 'ref', header: 'Reference', hideOnMobile: true, render: (p) => <span className="font-mono text-[11px] text-slate-400">{p.razorpayPaymentId ?? p.ticketId}</span> },
                { key: 'date', header: 'Date', hideOnMobile: true, render: (p) => <span className="whitespace-nowrap text-slate-400">{formatDateTime(p.createdAt)}</span> },
              ]}
            />
          )}

          {tab === 'tickets' && (
            <FinanceTable<WimbTicket>
              rows={tickets}
              rowKey={(t) => t.id}
              emptyTitle="No tickets match"
              maxHeight={560}
              columns={[
                { key: 'rider', header: 'Rider', render: (t) => <Person name={t.name} email={t.email} phone={t.phone} /> },
                {
                  key: 'route',
                  header: 'Journey',
                  render: (t) =>
                    t.route ? (
                      <span className="text-xs text-slate-300">
                        <span className="font-semibold text-white">{t.route.number}</span> {t.route.headsign}
                        <span className="block text-slate-500">{t.route.from} → {t.route.to}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    ),
                },
                { key: 'pax', header: 'Passengers', numeric: true, hideOnMobile: true, render: (t) => t.pax },
                { key: 'fare', header: 'Fare', numeric: true, render: (t) => inr(t.fare) },
                { key: 'id', header: 'Ticket', hideOnMobile: true, render: (t) => <span className="font-mono text-[11px] text-slate-400">{t.id}</span> },
                { key: 'date', header: 'Issued', hideOnMobile: true, render: (t) => <span className="whitespace-nowrap text-slate-400">{formatDateTime(t.createdAt)}</span> },
              ]}
            />
          )}

          {tab === 'support' && (
            <FinanceTable<WimbSupport>
              rows={support}
              rowKey={(s) => s.id}
              emptyTitle="No support requests"
              maxHeight={560}
              columns={[
                { key: 'rider', header: 'Rider', render: (s) => <Person name={s.name} email={s.email} phone={s.phone} /> },
                {
                  key: 'message',
                  header: 'Request',
                  render: (s) => (
                    <span className="block max-w-md text-xs text-slate-300">
                      <span className="flex items-center gap-1 font-semibold text-white"><LifeBuoy className="h-3.5 w-3.5 text-slate-500" /> {s.subject}</span>
                      <span className="line-clamp-2 text-slate-400">{s.message}</span>
                    </span>
                  ),
                },
                { key: 'status', header: 'Status', render: (s) => <Pill tone={s.status === 'open' ? 'amber' : 'gray'}>{humanize(s.status)}</Pill> },
                { key: 'date', header: 'Sent', hideOnMobile: true, render: (s) => <span className="whitespace-nowrap text-slate-400">{formatDateTime(s.createdAt)}</span> },
              ]}
            />
          )}
        </div>
      )}
    </section>
  );
}
