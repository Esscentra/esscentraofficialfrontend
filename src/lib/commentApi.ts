import api from './api';
import type { ApiResponse } from '@/types';

/** Same rule the website and the API enforce: 150 characters, an emoji counts as one. */
export const COMMENT_MAX = 150;

type Segmenter = { segment(s: string): Iterable<unknown> };
const SegmenterCtor = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => Segmenter })
  .Segmenter;
const segmenter = SegmenterCtor ? new SegmenterCtor('en', { granularity: 'grapheme' }) : null;

export function visibleLength(s: string): number {
  if (!segmenter) return [...s].length;
  let n = 0;
  for (const _ of segmenter.segment(s)) n += 1;
  return n;
}

export interface CommentAuthor {
  _id: string;
  name: string;
  avatar: string | null;
  /** True when the Esscentra team wrote it from the CRM. */
  isStaff?: boolean;
}

export interface AdminComment {
  _id: string;
  content: string;
  parentId: string | null;
  createdAt: string;
  isDeleted: boolean;
  likeCount: number;
  /** Whether the signed-in super admin has liked it. */
  likedByMe: boolean;
  author: CommentAuthor | null;
  /** The reader's Google email — CRM only, never shown on the website. */
  authorEmail: string | null;
  authorBlocked: boolean;
}

export interface CommentSummary {
  blogId: string;
  total: number;
  /** Comments in the last 7 days. */
  recent: number;
  latestAt: string;
}

export async function commentSummary(): Promise<Record<string, CommentSummary>> {
  const { data } = await api.get<ApiResponse<CommentSummary[]>>('/comments/admin/summary');
  return Object.fromEntries(data.data.map((r) => [r.blogId, r]));
}

export async function listComments(blogId: string): Promise<AdminComment[]> {
  const { data } = await api.get<ApiResponse<AdminComment[]>>(`/comments/admin/blog/${blogId}`);
  return data.data;
}

export async function replyAsTeam(
  blogId: string,
  content: string,
  parentId: string | null,
): Promise<AdminComment> {
  const { data } = await api.post<ApiResponse<AdminComment>>(`/comments/admin/blog/${blogId}`, {
    content,
    parentId,
  });
  return data.data;
}

export async function toggleCommentLike(id: string): Promise<{ liked: boolean; likeCount: number }> {
  const { data } = await api.post<ApiResponse<{ liked: boolean; likeCount: number }>>(
    `/comments/admin/like/${id}`,
  );
  return data.data;
}

export async function deleteComment(id: string): Promise<void> {
  await api.delete(`/comments/admin/${id}`);
}
