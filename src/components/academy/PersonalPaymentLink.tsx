import { useState } from 'react';
import { Check, Copy, Link2, Mail, MessageCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { COURSE_LABEL, checkPaymentLink, createPaymentLink, rupeesFromPaise, type AcademyApplication } from '@/lib/academyApi';
import { getErrorMessage } from '@/lib/utils';

const shareClass =
  'inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-xs font-semibold text-white transition hover:bg-white/10';

/** wa.me wants digits only, with the country code. */
const whatsappNumber = (phone: string, country?: string) => {
  const digits = phone.replace(/\D/g, '');
  const abroad = !!country && !/^india$/i.test(country);
  return abroad || phone.trim().startsWith('+') ? digits : `91${digits.slice(-10)}`;
};

/**
 * One applicant's own Razorpay link. It is made when they apply; nobody gets
 * it until a super admin, having spoken to them, shares it from here.
 */
export function PersonalPaymentLink({ app, onChange }: { app: AcademyApplication; onChange: (a: AcademyApplication) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<'create' | 'check' | null>(null);
  const [copied, setCopied] = useState(false);

  const url = app.payment?.linkUrl;
  const { fullName, email, phone, country } = app.personalInformation;
  const closed = app.status === 'NOT_SELECTED' || app.status === 'WITHDRAWN';
  const guidance = app.coursePreference.selectedCourse === 'guidance';

  const run = async (kind: 'create' | 'check') => {
    setBusy(kind);
    try {
      const updated = await (kind === 'create' ? createPaymentLink : checkPaymentLink)(app._id);
      onChange(updated);
      if (kind === 'create') toast.success('Payment link ready');
      else if (updated.payment?.status === 'PAID') toast.success('Payment received');
      else if (!updated.payment?.linkUrl) toast.error('This link has expired or was cancelled', 'Create a new one to share.');
      else toast.success('Not paid yet');
    } catch (e) {
      toast.error(kind === 'create' ? 'Could not create the link' : 'Could not check the payment', getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast.success('Payment link copied', url);
    } catch {
      toast.error('Could not copy the link', `Copy it by hand: ${url}`);
    }
  };

  if (!url) {
    return (
      <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
        {closed || guidance ? (
          <p>
            {closed
              ? 'No payment link while the status is Not selected or Withdrawn.'
              : "This person hasn't chosen a program, so there is no fee to collect yet."}
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>There is no payment link for this person yet.</p>
            <Button size="sm" onClick={() => run('create')} loading={busy === 'create'}>
              <Link2 /> Create payment link
            </Button>
          </div>
        )}
      </div>
    );
  }

  const program = COURSE_LABEL[app.coursePreference.selectedCourse];
  const message =
    `Hi ${fullName === email ? 'there' : fullName.split(' ')[0]}, here is your payment link for the ${program} program at Esscentra Academy ` +
    `(${rupeesFromPaise(app.payment?.amountPaise)}): ${url}\n\n` +
    `After paying, sign in with ${email} at https://www.esscentra.in/academy/learner-profile to open your dashboard.`;

  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-sm text-slate-300">
        Payment link for {fullName} only. Share it once you've confirmed their place.
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <code className="break-all font-mono text-sm text-white">{url}</code>
        <Button size="sm" onClick={copy}>
          {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy link'}
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <a className={shareClass} href={`https://wa.me/${whatsappNumber(phone, country)}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
        </a>
        <a
          className={shareClass}
          href={`mailto:${email}?subject=${encodeURIComponent(`Your ${program} payment link, Esscentra Academy`)}&body=${encodeURIComponent(message)}`}
        >
          <Mail className="h-4 w-4" aria-hidden /> Email
        </a>
        <Button variant="ghost" size="sm" onClick={() => run('check')} loading={busy === 'check'}>
          <RefreshCw /> Check payment
        </Button>
      </div>
    </div>
  );
}
