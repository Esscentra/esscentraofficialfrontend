import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Built-in logos, by slug, for platforms that have no uploaded logo yet. Files
 * live in public/platforms. An uploaded logo (`logoUrl`) always wins; with
 * neither, or if the file fails to load, a lettered badge is shown.
 */
const PLATFORM_LOGOS: Record<string, string> = {
  esscentraprep: '/platforms/esscentraprep.webp',
};

/** A stable gradient per platform, so lettered badges are told apart. */
const BADGES = [
  'from-brand-400 to-brand-700',
  'from-violet-400 to-violet-700',
  'from-emerald-400 to-emerald-700',
  'from-amber-400 to-amber-600',
  'from-sky-400 to-sky-700',
  'from-rose-400 to-rose-600',
];

function badgeFor(slug: string): string {
  const sum = [...slug].reduce((total, char) => total + char.charCodeAt(0), 0);
  return BADGES[sum % BADGES.length]!;
}

export function PlatformLogo({
  slug,
  name,
  logoUrl,
  className,
  letterClassName,
}: {
  slug: string;
  name: string;
  /** Logo uploaded by the super admin; takes priority over the built-in one. */
  logoUrl?: string | null;
  /** Size and shape, e.g. "h-16 w-16 rounded-2xl". */
  className?: string;
  /** Font size for the lettered fallback. */
  letterClassName?: string;
}) {
  const src = logoUrl || PLATFORM_LOGOS[slug];
  const [failed, setFailed] = useState(false);

  // A new upload (or removal) must get a fresh chance to load.
  useEffect(() => setFailed(false), [src]);

  if (src && !failed) {
    // White behind the mark keeps a blue logo readable on the dark theme.
    return (
      <span className={cn('grid shrink-0 place-items-center overflow-hidden bg-white shadow-sm', className)}>
        <img
          src={src}
          alt={`${name} logo`}
          className="h-[88%] w-[88%] object-contain"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center bg-gradient-to-br font-bold text-white shadow-sm',
        badgeFor(slug),
        className,
        letterClassName,
      )}
      aria-hidden
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
