import { useEffect, useState } from 'react';

/** The trimmed text, 350 ms after typing stops, so each keystroke isn't a request. */
export function useDebounced(value: string): string {
  const [settled, setSettled] = useState(value.trim());
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(value.trim()), 350);
    return () => window.clearTimeout(t);
  }, [value]);
  return settled;
}
