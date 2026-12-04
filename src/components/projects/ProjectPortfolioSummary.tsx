import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase } from 'lucide-react';
import { getProjectPortfolio, type ProjectPortfolio } from '@/lib/projectApi';
import { inr } from '@/lib/format';

/**
 * Investor overview strip: client money in, team payouts out, and what
 * Esscentra kept, across all projects — with the top projects and a link to
 * the full Projects page. Renders nothing until there is a project.
 */
export function ProjectPortfolioSummary({ className = '' }: { className?: string }) {
  const [data, setData] = useState<ProjectPortfolio | null>(null);

  useEffect(() => {
    let active = true;
    getProjectPortfolio()
      .then((d) => active && setData(d))
      .catch(() => active && setData(null));
    return () => {
      active = false;
    };
  }, []);

  if (!data || data.projects.length === 0) return null;

  const { totals } = data;
  const top = [...data.projects].sort((a, b) => b.received - a.received).slice(0, 4);

  return (
    <section className={`glass-card p-5 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-400/25 to-brand-700/10 text-brand-300 ring-1 ring-brand-500/30">
            <Briefcase className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-white">Client projects</h2>
            <p className="text-xs text-slate-500">
              {totals.projectCount} project{totals.projectCount === 1 ? '' : 's'} · {totals.activeCount} in progress
            </p>
          </div>
        </div>
        <Link
          to="/app/investor/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-300 transition hover:text-brand-200"
        >
          All projects & proofs
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Received from clients', value: totals.received, cls: 'text-emerald-300' },
          { label: 'Paid to teams', value: totals.paidToTeam, cls: 'text-violet-300' },
          { label: 'Retained by Esscentra', value: totals.retained, cls: totals.retained < 0 ? 'text-rose-300' : 'text-white' },
          { label: 'Pending from clients', value: totals.pendingFromClient, cls: 'text-amber-300' },
        ].map((s) => (
          <div key={s.label}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{s.label}</p>
            <p className={`mt-1.5 font-display text-2xl font-bold leading-none tabular-nums ${s.cls}`}>
              {inr(s.value)}
            </p>
          </div>
        ))}
      </div>

      <ul className="mt-5 divide-y divide-white/[0.06] border-t border-white/[0.06]">
        {top.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-white">{p.name}</p>
              <p className="truncate text-xs text-slate-500">
                {p.clientName ?? 'No client recorded'} · {p.team.map((m) => m.name).join(', ') || 'No team yet'}
              </p>
            </div>
            <span className="tabular-nums text-emerald-300">{inr(p.received)}</span>
            <span className="tabular-nums text-violet-300">−{inr(p.paidToTeam)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
