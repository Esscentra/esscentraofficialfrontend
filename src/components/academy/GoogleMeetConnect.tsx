import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Copy, ExternalLink, Video } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/utils';
import { connectMeet, disconnectMeet, getMeetSetup, saveMeetClient, type MeetSetup } from '@/lib/academyApi';

/**
 * Google Meet, connected once: then every batch gets its own Meet link by itself.
 * Not connected: says how, in the CRM, without a terminal.
 */
export function GoogleMeetConnect({ onChanged }: { onChanged: () => void }) {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [setup, setSetup] = useState<MeetSetup | null>(null);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [busy, setBusy] = useState<'save' | 'connect' | 'off' | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  const load = () =>
    getMeetSetup()
      .then(setSetup)
      .catch((e) => setError(getErrorMessage(e)));

  useEffect(() => {
    void load();
    // Back from Google's page.
    const result = params.get('meet');
    if (result) {
      if (result === 'connected') {
        toast.success('Google Meet connected', 'Every batch now gets its own Meet link automatically.');
        onChanged();
      } else toast.error('Google Meet not connected', params.get('reason') ?? 'Please try again.');
      params.delete('meet');
      params.delete('reason');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const act = async (key: 'save' | 'connect' | 'off', work: () => Promise<void>) => {
    setBusy(key);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(getErrorMessage(e).replace(/^[a-zA-Z]+: /, ''));
    } finally {
      setBusy(null);
    }
  };

  const connect = () =>
    act('connect', async () => {
      const { url } = await connectMeet();
      // Only ever Google's own sign-in page.
      if (!url.startsWith('https://accounts.google.com/')) throw new Error('Unexpected sign-in address.');
      window.location.assign(url);
    });

  if (!setup) return null;

  if (setup.connected)
    return (
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-5 py-3 text-sm">
        <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden />
        <span className="font-semibold text-white">Google Meet connected</span>
        <span className="text-slate-300">Each batch gets its own Meet link automatically, used by all its sessions.</span>
        {setup.source === 'crm' && (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            loading={busy === 'off'}
            onClick={() =>
              void act('off', async () => {
                setSetup(await disconnectMeet());
                toast.info('Google Meet disconnected', 'Existing links keep working. New batches wait for a link until you connect again.');
              })
            }
          >
            Disconnect
          </Button>
        )}
      </div>
    );

  const showForm = !setup.hasClient || editing;

  return (
    <section className="glass-card mb-6 p-5" aria-label="Connect Google Meet">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
          <Video className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-white">Connect Google Meet</h2>
          <p className="mt-0.5 text-sm text-slate-300">
            Once connected, every batch gets its own Google Meet link automatically, and all its sessions use it. Until then sessions are
            scheduled without a link, and they get it the moment you connect.
          </p>
        </div>
        {setup.hasClient && !editing && (
          <Button loading={busy === 'connect'} onClick={() => void connect()}>
            Connect Google Meet
          </Button>
        )}
      </div>

      {showForm && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              Open{' '}
              <a className="text-brand-300 hover:text-brand-200" href="https://console.cloud.google.com/apis/library/meet.googleapis.com" target="_blank" rel="noreferrer">
                Google Meet REST API <ExternalLink className="inline h-3 w-3" aria-hidden />
              </a>{' '}
              and press <b>Enable</b>.
            </li>
            <li>
              In{' '}
              <a className="text-brand-300 hover:text-brand-200" href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noreferrer">
                Google Auth Platform → Audience <ExternalLink className="inline h-3 w-3" aria-hidden />
              </a>
              , press <b>Publish app</b> (In production), so the connection doesn't expire after 7 days.
            </li>
            <li>
              In{' '}
              <a className="text-brand-300 hover:text-brand-200" href="https://console.cloud.google.com/auth/clients/create" target="_blank" rel="noreferrer">
                Clients → Create client <ExternalLink className="inline h-3 w-3" aria-hidden />
              </a>
              , choose <b>Web application</b>, and under <b>Authorized redirect URIs</b> add:
              <span className="mt-1 flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-xs text-white">
                <span className="min-w-0 flex-1 break-all">{setup.redirectUri}</span>
                <button
                  type="button"
                  aria-label="Copy the redirect address"
                  className="text-slate-400 hover:text-white"
                  onClick={() => void navigator.clipboard.writeText(setup.redirectUri).then(() => toast.success('Copied'))}
                >
                  <Copy className="h-4 w-4" />
                </button>
              </span>
            </li>
            <li>Paste the client ID and secret here, save, then press Connect and allow access with the Google account that hosts the classes.</li>
          </ol>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void act('save', async () => {
                const s = await saveMeetClient({ clientId: clientId.trim(), clientSecret: clientSecret.trim() });
                setSetup(s);
                setClientSecret('');
                setEditing(false);
                toast.success('Google client saved', 'Now press Connect Google Meet.');
              });
            }}
          >
            <Input label="Client ID" value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="1234567890-abc….apps.googleusercontent.com" autoComplete="off" required />
            <Input
              label="Client secret"
              type="password"
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder="GOCSPX-…"
              autoComplete="new-password"
              hint="Stored encrypted on the server and never shown again."
              required
            />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" loading={busy === 'save'} disabled={!clientId.trim() || !clientSecret.trim()}>
                Save
              </Button>
              {editing && (
                <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </div>
      )}

      {setup.hasClient && !editing && (
        <p className="mt-3 text-xs text-slate-400">
          Client {setup.clientId} is saved.{' '}
          {setup.source === 'crm' && (
            <button type="button" className="text-brand-300 hover:text-brand-200" onClick={() => setEditing(true)}>
              Use a different client
            </button>
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}
    </section>
  );
}
