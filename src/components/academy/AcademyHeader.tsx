import { useState } from 'react';
import { Check, ExternalLink, Link2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { LEARNER_PROFILE_URL } from '@/lib/academyApi';

/** The header every E-Academy page shares, with the learner profile link ready to copy. */
export function AcademyHeader({ title, subtitle }: { title: string; subtitle: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(LEARNER_PROFILE_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast.success('Learner profile link copied', LEARNER_PROFILE_URL);
    } catch {
      toast.error('Could not copy the link', `Copy it by hand: ${LEARNER_PROFILE_URL}`);
    }
  };

  return (
    <PageHeader
      eyebrow="E-Academy"
      title={title}
      subtitle={subtitle}
      action={
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <Button variant="secondary" size="sm" onClick={copy}>
            {copied ? <Check /> : <Link2 />} {copied ? 'Copied' : 'Copy learner profile link'}
          </Button>
          <a
            href={LEARNER_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-slate-400 transition hover:text-white"
          >
            esscentra.in/academy/learner-profile <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </div>
      }
    />
  );
}
