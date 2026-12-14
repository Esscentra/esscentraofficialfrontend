import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { PAYMENT_PAGES, PROGRAMME, rupeesFromPaise } from '@/lib/academyApi';

/** The two public payment pages, one per program, ready to send to anyone. */
export function PaymentLinks() {
  const toast = useToast();
  const [copied, setCopied] = useState('');

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      window.setTimeout(() => setCopied(''), 2000);
      toast.success('Payment link copied', url);
    } catch {
      toast.error('Could not copy the link', `Copy it by hand: ${url}`);
    }
  };

  return (
    <section className="glass-card mb-6 p-5 sm:p-6" aria-labelledby="payment-links">
      <h2 id="payment-links" className="text-sm font-semibold uppercase tracking-wide text-slate-400">
        General payment links
      </h2>
      <p className="mt-1 text-sm text-slate-300">
        For someone who never filled in the form. Applicants have their own link on their application page.
      </p>
      <ul className="mt-4 grid gap-4 lg:grid-cols-2">
        {PAYMENT_PAGES.map((l, i) => (
          <li key={l.url} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">
                {l.label} <span className="tabular-nums text-slate-400">· {rupeesFromPaise(PROGRAMME.courses[i].feePaise)}</span>
              </p>
              <a
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 break-all text-xs text-slate-400 transition hover:text-white"
              >
                {l.url.replace('https://www.', '')} <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
              </a>
            </div>
            <Button variant="secondary" size="sm" onClick={() => copy(l.url)} aria-label={`Copy the ${l.label} payment link`}>
              {copied === l.url ? <Check /> : <Copy />} {copied === l.url ? 'Copied' : 'Copy link'}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
