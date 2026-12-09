import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BadgeCheck, CornerDownRight, ExternalLink, Heart, Loader2, MessageSquare, Reply, Send, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Avatar } from '@/components/ui/Avatar';
import { useToast } from '@/components/ui/Toast';
import {
  COMMENT_MAX,
  deleteComment,
  listComments,
  replyAsTeam,
  toggleCommentLike,
  visibleLength,
  type AdminComment,
} from '@/lib/commentApi';
import { cn, getErrorMessage } from '@/lib/utils';

const SITE = 'https://esscentra.in';

function ago(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

type Node = AdminComment & { replies: Node[] };

function buildTree(list: AdminComment[], newestFirst: boolean): Node[] {
  const byId = new Map<string, Node>();
  list.forEach((c) => byId.set(c._id, { ...c, replies: [] }));
  const roots: Node[] = [];
  byId.forEach((n) => {
    const parent = n.parentId ? byId.get(n.parentId) : undefined;
    if (parent) parent.replies.push(n);
    else roots.push(n);
  });
  const t = (n: Node) => new Date(n.createdAt).getTime();
  roots.sort((a, b) => (newestFirst ? t(b) - t(a) : t(a) - t(b)));
  byId.forEach((n) => n.replies.sort((a, b) => t(a) - t(b)));
  return roots;
}

/** Text box with the 150-character counter, used for new comments and replies. */
function Composer({
  placeholder,
  submitLabel,
  autoFocus,
  onSubmit,
  onCancel,
}: {
  placeholder: string;
  submitLabel: string;
  autoFocus?: boolean;
  onSubmit: (text: string) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const len = visibleLength(text.trim());
  const over = len > COMMENT_MAX;

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || over || busy) return;
    setBusy(true);
    const ok = await onSubmit(text.trim());
    setBusy(false);
    if (ok) setText('');
  };

  return (
    <form
      onSubmit={submit}
      className={cn(
        'rounded-2xl bg-white/[0.04] ring-1 transition focus-within:ring-brand-400/60',
        over ? 'ring-rose-400/60' : 'ring-white/10',
      )}
    >
      <textarea
        ref={ref}
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
          if (e.key === 'Escape' && onCancel) onCancel();
        }}
        placeholder={placeholder}
        className="block w-full resize-none bg-transparent px-3.5 pt-3 text-sm text-white placeholder:text-slate-500 focus:outline-none"
      />
      <div className="flex items-center justify-end gap-2 px-2.5 pb-2.5">
        <span
          className={cn(
            'mr-auto pl-1 text-[11px] tabular-nums',
            over ? 'text-rose-300' : len > COMMENT_MAX - 20 ? 'text-amber-300' : 'text-slate-500',
          )}
        >
          {len}/{COMMENT_MAX}
        </span>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-400 hover:bg-white/[0.06] hover:text-white"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!text.trim() || over || busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function CommentRow({
  node,
  depth,
  replyingTo,
  setReplyingTo,
  onLike,
  onReply,
  onDelete,
}: {
  node: Node;
  depth: number;
  replyingTo: string | null;
  setReplyingTo: (id: string | null) => void;
  onLike: (c: AdminComment) => void;
  onReply: (parentId: string, text: string) => Promise<boolean>;
  onDelete: (c: AdminComment) => void;
}) {
  const staff = !!node.author?.isStaff;
  return (
    <li className={cn(depth > 0 && 'relative pl-5 sm:pl-6')}>
      {depth > 0 && (
        <CornerDownRight className="absolute left-0 top-2.5 h-3.5 w-3.5 text-slate-600" aria-hidden />
      )}
      <div className="flex gap-3">
        {node.isDeleted ? (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.04] text-slate-600 ring-1 ring-white/10">
            <Trash2 className="h-3.5 w-3.5" />
          </span>
        ) : (
          <Avatar src={node.author?.avatar} name={node.author?.name} className="h-8 w-8" rounded="rounded-full" />
        )}
        <div className="min-w-0 flex-1">
          <div
            className={cn(
              'rounded-2xl rounded-tl-md px-3.5 py-2.5 ring-1',
              node.isDeleted
                ? 'bg-transparent ring-dashed ring-white/10'
                : staff
                  ? 'bg-brand-500/10 ring-brand-400/30'
                  : 'bg-white/[0.04] ring-white/10',
            )}
          >
            {node.isDeleted ? (
              <p className="text-xs italic text-slate-500">Deleted — kept so the replies below stay in place.</p>
            ) : (
              <>
                <div className="mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-semibold text-white">{node.author?.name ?? 'Reader'}</span>
                  {staff && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-200">
                      <BadgeCheck className="h-3 w-3" /> Team
                    </span>
                  )}
                  {node.authorEmail && (
                    <span className="truncate text-[11px] text-slate-500">{node.authorEmail}</span>
                  )}
                  {node.authorBlocked && (
                    <span className="rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                      Blocked
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500">· {ago(node.createdAt)}</span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-200">
                  {node.content}
                </p>
              </>
            )}
          </div>

          {!node.isDeleted && (
            <div className="mt-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => onLike(node)}
                aria-pressed={node.likedByMe}
                title={node.likedByMe ? 'Unlike' : 'Like'}
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition hover:bg-white/[0.06]',
                  node.likedByMe ? 'text-rose-300' : 'text-slate-400 hover:text-white',
                )}
              >
                <Heart className={cn('h-3.5 w-3.5', node.likedByMe && 'fill-current')} />
                {node.likeCount > 0 && <span className="tabular-nums">{node.likeCount}</span>}
              </button>
              <button
                type="button"
                onClick={() => setReplyingTo(replyingTo === node._id ? null : node._id)}
                className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <Reply className="h-3.5 w-3.5" /> Reply
              </button>
              <button
                type="button"
                onClick={() => onDelete(node)}
                className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          )}

          {replyingTo === node._id && (
            <div className="mt-2">
              <Composer
                autoFocus
                placeholder={`Reply to ${node.author?.name?.split(' ')[0] ?? 'this comment'} as the Esscentra team…`}
                submitLabel="Reply"
                onCancel={() => setReplyingTo(null)}
                onSubmit={(text) => onReply(node._id, text)}
              />
            </div>
          )}

          {node.replies.length > 0 && (
            <ul className="mt-3 space-y-3">
              {node.replies.map((r) => (
                <CommentRow
                  key={r._id}
                  node={r}
                  depth={depth + 1}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  onLike={onLike}
                  onReply={onReply}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Every comment on one post: read the thread, like, reply as the Esscentra
 * team, delete. Super admin only (the API enforces it too).
 */
export function CommentsModal({
  post,
  onClose,
  onChanged,
}: {
  post: { id: string; title: string; slug?: string } | null;
  onClose: () => void;
  /** New visible-comment total, so the blog list can update its count. */
  onChanged?: (blogId: string, total: number) => void;
}) {
  const toast = useToast();
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [newestFirst, setNewestFirst] = useState(true);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  const blogId = post?.id;

  const load = useCallback(() => {
    if (!blogId) return;
    setLoading(true);
    listComments(blogId)
      .then(setComments)
      .catch((e) => toast.error('Could not load comments', getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [blogId, toast]);

  useEffect(() => {
    setComments([]);
    setReplyingTo(null);
    load();
  }, [load]);

  const visible = comments.filter((c) => !c.isDeleted);
  const readers = new Set(visible.filter((c) => !c.author?.isStaff).map((c) => c.authorEmail ?? c.author?._id)).size;
  const likes = visible.reduce((n, c) => n + c.likeCount, 0);
  const tree = useMemo(() => buildTree(comments, newestFirst), [comments, newestFirst]);

  useEffect(() => {
    if (blogId && !loading) onChanged?.(blogId, visible.length);
    // only when the list itself changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comments]);

  const post_ = async (text: string, parentId: string | null) => {
    if (!blogId) return false;
    try {
      const created = await replyAsTeam(blogId, text, parentId);
      setComments((list) => [...list, created]);
      setReplyingTo(null);
      toast.success(parentId ? 'Reply posted' : 'Comment posted', 'Live on the article now.');
      return true;
    } catch (e) {
      toast.error('Could not post', getErrorMessage(e, 'Please try again.'));
      return false;
    }
  };

  const like = async (c: AdminComment) => {
    const flip = (liked: boolean, count: number) =>
      setComments((list) => list.map((it) => (it._id === c._id ? { ...it, likedByMe: liked, likeCount: count } : it)));
    flip(!c.likedByMe, c.likeCount + (c.likedByMe ? -1 : 1)); // optimistic
    try {
      const res = await toggleCommentLike(c._id);
      flip(res.liked, res.likeCount);
    } catch (e) {
      flip(c.likedByMe, c.likeCount);
      toast.error('Could not update the like', getErrorMessage(e));
    }
  };

  const remove = async (c: AdminComment) => {
    const hasReplies = comments.some((it) => it.parentId === c._id);
    const who = c.author?.name ?? 'this reader';
    if (
      !window.confirm(
        hasReplies
          ? `Delete ${who}'s comment? Its replies stay, under a "deleted" placeholder.`
          : `Delete ${who}'s comment? This cannot be undone.`,
      )
    )
      return;
    try {
      await deleteComment(c._id);
      toast.info('Comment deleted');
      load();
    } catch (e) {
      toast.error('Delete failed', getErrorMessage(e, 'Please try again.'));
    }
  };

  return (
    <Modal open={!!post} onClose={onClose} title="Comments" size="xl">
      {post && (
        <div className="space-y-5">
          {/* ------------------------------ summary ------------------------------ */}
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/10">
            <div className="min-w-0">
              <p className="line-clamp-2 font-medium text-white">{post.title}</p>
              <p className="mt-1 text-xs text-slate-400">
                {visible.length} comment{visible.length === 1 ? '' : 's'} · {readers} reader
                {readers === 1 ? '' : 's'} · {likes} like{likes === 1 ? '' : 's'}
              </p>
            </div>
            {post.slug && (
              <a
                href={`${SITE}/blog/${post.slug}#comments`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-white/[0.06] hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" /> View on site
              </a>
            )}
          </div>

          {/* ------------------------------ composer ----------------------------- */}
          <Composer placeholder="Comment as the Esscentra team…" submitLabel="Post" onSubmit={(t) => post_(t, null)} />

          {/* -------------------------------- list ------------------------------- */}
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Thread</p>
            {comments.length > 1 && (
              <div className="flex gap-1">
                {[
                  { k: true, label: 'Newest' },
                  { k: false, label: 'Oldest' },
                ].map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    onClick={() => setNewestFirst(o.k)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-xs font-semibold transition',
                      newestFirst === o.k ? 'bg-white/[0.1] text-white' : 'text-slate-400 hover:text-white',
                    )}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading && comments.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading comments…
            </div>
          ) : tree.length === 0 ? (
            <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-white/10 py-10 text-center">
              <MessageSquare className="h-6 w-6 text-slate-600" />
              <p className="text-sm text-slate-400">No comments on this post yet.</p>
            </div>
          ) : (
            <ul className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
              {tree.map((n) => (
                <CommentRow
                  key={n._id}
                  node={n}
                  depth={0}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  onLike={like}
                  onReply={(parentId, text) => post_(text, parentId)}
                  onDelete={remove}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
