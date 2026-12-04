import api from './api';
import { downloadFromApi } from './download';
import type { ApiResponse, Project, Task } from '@/types';

/**
 * Company projects — internal work with an owner, budget and timeline.
 *
 * Contractor engagements are NOT here: contracts, agreements, invoices and
 * weekly reports live on the Task a contractor is assigned (see taskApi). A
 * task may reference a project for context, nothing more.
 *
 * Permissions (enforced server-side):
 *   GET    /projects, /projects/:id, /projects/:id/tasks → team roles
 *          (the contract marketer is refused — they get Tasks only)
 *   POST | PATCH | DELETE /projects                      → SUPER_ADMIN
 */

/* --------------------------------- mapping -------------------------------- */

interface RawNamed {
  _id?: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  name?: string;
}

interface RawProject {
  _id?: string;
  id?: string;
  name: string;
  description?: string;
  status: Project['status'];
  startDate?: string;
  endDate?: string;
  budget?: number;
  createdAt?: string;
  ownerId?: RawNamed | string;
  accountId?: RawNamed | string;
  clientName?: string;
  projectLeadId?: RawNamed | string;
  teamMemberIds?: Array<RawNamed | string>;
  taskCount?: number;
}

function personName(ref?: RawNamed | string): string | undefined {
  if (!ref || typeof ref === 'string') return undefined;
  const name = [ref.firstName, ref.lastName].filter(Boolean).join(' ').trim();
  return name || undefined;
}

function refId(ref?: RawNamed | string): string | undefined {
  if (!ref) return undefined;
  return typeof ref === 'string' ? ref : ref._id ? String(ref._id) : undefined;
}

function mapProject(p: RawProject): Project {
  return {
    id: String(p._id ?? p.id ?? ''),
    name: p.name,
    description: p.description,
    status: p.status ?? 'PLANNED',
    startDate: p.startDate,
    endDate: p.endDate,
    budget: p.budget,
    createdAt: p.createdAt,
    ownerName: personName(p.ownerId),
    accountName:
      typeof p.accountId === 'object' ? p.accountId?.companyName : undefined,
    accountId: refId(p.accountId),
    clientName: p.clientName || undefined,
    projectLeadId: refId(p.projectLeadId),
    projectLeadName: personName(p.projectLeadId),
    teamMemberIds: (p.teamMemberIds ?? [])
      .map(refId)
      .filter((id): id is string => Boolean(id)),
    taskCount: p.taskCount,
  };
}

/* -------------------------------- projects -------------------------------- */

export async function listProjects(): Promise<Project[]> {
  const { data } = await api.get<ApiResponse<RawProject[]>>('/projects');
  return (data.data ?? []).map(mapProject);
}

export async function getProject(id: string): Promise<Project> {
  const { data } = await api.get<ApiResponse<RawProject>>(`/projects/${id}`);
  return mapProject(data.data);
}

/**
 * The tasks filed under a project.
 *
 * Documents are stripped server-side — this is an index, not a way around the
 * per-task permission check. Open the task itself to reach its files.
 */
export async function getProjectTasks(id: string): Promise<Task[]> {
  const { data } = await api.get<ApiResponse<Array<Record<string, any>>>>(
    `/projects/${id}/tasks`,
  );

  return (data.data ?? []).map((t) => ({
    id: String(t._id ?? t.id ?? ''),
    title: t.title,
    description: t.description,
    status: t.status ?? 'PENDING',
    priority: t.priority ?? 'MEDIUM',
    dueDate: t.dueDate,
    completedAt: t.completedAt,
    createdAt: t.createdAt,
    assignedTo:
      typeof t.assignedTo === 'object' ? t.assignedTo?._id : t.assignedTo,
    assignedToName:
      typeof t.assignedTo === 'object'
        ? [t.assignedTo?.firstName, t.assignedTo?.lastName]
            .filter(Boolean)
            .join(' ')
            .trim() || undefined
        : undefined,
    projectId: id,
    contractStatus: t.contractStatus ?? 'PENDING',
    contractStartDate: t.contractStartDate,
    contractEndDate: t.contractEndDate,
    paymentStatus: t.paymentStatus ?? 'PENDING',
    documents: [],
  }));
}

export interface ProjectInput {
  name: string;
  description?: string;
  status?: Project['status'];
  startDate?: string;
  endDate?: string;
  budget?: number;
  /** The client company this project is delivered for ('' clears the link). */
  accountId?: string;
  /** Client name as typed, when the client has no CRM account. */
  clientName?: string;
  projectLeadId?: string;
  teamMemberIds?: string[];
}

/** Empty strings become nulls so a cleared date actually clears. */
function clean(input: Partial<ProjectInput>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, v === '' ? null : v]),
  );
}

/** SUPER_ADMIN only. */
export async function createProject(input: ProjectInput): Promise<Project> {
  const { data } = await api.post<ApiResponse<RawProject>>('/projects', clean(input));
  return mapProject(data.data);
}

/** SUPER_ADMIN only. */
export async function updateProject(
  id: string,
  input: Partial<ProjectInput>,
): Promise<Project> {
  const { data } = await api.patch<ApiResponse<RawProject>>(
    `/projects/${id}`,
    clean(input),
  );
  return mapProject(data.data);
}

/** SUPER_ADMIN only. Tasks under it are unlinked, not deleted. */
export async function deleteProject(id: string): Promise<void> {
  await api.delete(`/projects/${id}`);
}

/* ---------------------------- project payments ---------------------------- */
/**
 * Money moving through a project:
 *   CLIENT_RECEIPT — what the client paid Esscentra for it.
 *   TEAM_PAYOUT    — what Esscentra paid a team member for their work on it.
 *
 *   GET    /projects/:id/payments               → summary, team, ledgers (SUPER_ADMIN)
 *   POST   /projects/:id/payments               → record, multipart "proof" (SUPER_ADMIN)
 *   PATCH  /projects/payments/:paymentId        → edit / replace proof     (SUPER_ADMIN)
 *   DELETE /projects/payments/:paymentId        → delete                   (SUPER_ADMIN)
 *   GET    /projects/payments/:paymentId/proof  → download proof (super admin or payee)
 *   GET    /projects/earnings/my                → own payouts (anyone signed in)
 */

export type ProjectPaymentKind = 'CLIENT_RECEIPT' | 'TEAM_PAYOUT';
export type ProjectPaymentMode = 'BANK_TRANSFER' | 'UPI' | 'CASH' | 'CHEQUE' | 'OTHER';
export const PROJECT_PAYMENT_MODES: ProjectPaymentMode[] = [
  'BANK_TRANSFER',
  'UPI',
  'CASH',
  'CHEQUE',
  'OTHER',
];

export interface ProjectPaymentProof {
  url: string;
  originalName: string | null;
  mimeType: string | null;
  resourceType: 'image' | 'raw';
  unavailable: boolean;
}

export interface ProjectPayment {
  _id: string;
  projectId: string;
  kind: ProjectPaymentKind;
  memberId: string | null;
  memberName: string | null;
  amount: number;
  currency: string;
  paidAt: string;
  paymentMode: ProjectPaymentMode | null;
  referenceNumber: string | null;
  notes: string | null;
  proof: ProjectPaymentProof | null;
  createdAt?: string;
}

export interface ProjectTeamMember {
  id: string;
  name: string;
  email: string | null;
  profileImage: string | null;
  isLead: boolean;
  onTeam: boolean;
  paidTotal: number;
  paymentCount: number;
  lastPaidAt: string | null;
}

export interface ProjectPaymentsView {
  summary: {
    budget: number;
    receivedFromClient: number;
    /** Budget minus received; null when no budget is set. */
    pendingFromClient: number | null;
    paidToTeam: number;
    /** Received from the client minus paid out to the team. */
    retained: number;
    receiptCount: number;
    payoutCount: number;
    currency: string;
  };
  members: ProjectTeamMember[];
  receipts: ProjectPayment[];
  payouts: ProjectPayment[];
}

export interface ProjectPaymentInput {
  kind: ProjectPaymentKind;
  memberId?: string;
  amount: number;
  paidAt: string;
  paymentMode?: ProjectPaymentMode | '';
  referenceNumber?: string;
  notes?: string;
  proof?: File | null;
  /** On edit: drop the stored proof without uploading a new one. */
  removeProof?: boolean;
}

function paymentForm(input: Partial<ProjectPaymentInput>): FormData {
  const form = new FormData();
  if (input.kind) form.append('kind', input.kind);
  if (input.memberId !== undefined) form.append('memberId', input.memberId);
  if (input.amount !== undefined) form.append('amount', String(input.amount));
  if (input.paidAt) form.append('paidAt', input.paidAt);
  if (input.paymentMode !== undefined) form.append('paymentMode', input.paymentMode);
  if (input.referenceNumber !== undefined) form.append('referenceNumber', input.referenceNumber);
  if (input.notes !== undefined) form.append('notes', input.notes);
  if (input.proof) form.append('proof', input.proof);
  if (input.removeProof) form.append('removeProof', 'true');
  return form;
}

const MULTIPART = { headers: { 'Content-Type': undefined } as never };

export async function getProjectPayments(projectId: string): Promise<ProjectPaymentsView> {
  const { data } = await api.get<ApiResponse<ProjectPaymentsView>>(
    `/projects/${projectId}/payments`,
  );
  return data.data;
}

export async function createProjectPayment(
  projectId: string,
  input: ProjectPaymentInput,
): Promise<ProjectPayment> {
  const { data } = await api.post<ApiResponse<ProjectPayment>>(
    `/projects/${projectId}/payments`,
    paymentForm(input),
    MULTIPART,
  );
  return data.data;
}

export async function updateProjectPayment(
  paymentId: string,
  input: Partial<ProjectPaymentInput>,
): Promise<ProjectPayment> {
  const { data } = await api.patch<ApiResponse<ProjectPayment>>(
    `/projects/payments/${paymentId}`,
    paymentForm(input),
    MULTIPART,
  );
  return data.data;
}

export async function deleteProjectPayment(paymentId: string): Promise<void> {
  await api.delete(`/projects/payments/${paymentId}`);
}

export async function downloadProjectPaymentProof(
  paymentId: string,
  filename = 'payment-proof',
): Promise<void> {
  await downloadFromApi(`/projects/payments/${paymentId}/proof`, filename);
}

export interface MyProjectEarnings {
  summary: {
    total: number;
    thisMonth: number;
    paymentCount: number;
    projectCount: number;
    lastPaidAt: string | null;
    currency: string;
  };
  projects: Array<{
    id: string;
    name: string;
    status: string | null;
    clientName: string | null;
    role: 'LEAD' | 'MEMBER';
    onTeam: boolean;
    total: number;
    count: number;
    lastPaidAt: string | null;
  }>;
  payments: Array<ProjectPayment & { projectName: string; clientName: string | null }>;
}

export async function getMyProjectEarnings(): Promise<MyProjectEarnings> {
  const { data } = await api.get<ApiResponse<MyProjectEarnings>>('/projects/earnings/my');
  return data.data;
}

/* ----------------------------- investor view ----------------------------- */

export interface PortfolioProject {
  id: string;
  name: string;
  clientName: string | null;
  description: string | null;
  status: string;
  startDate: string | null;
  endDate: string | null;
  budget: number;
  received: number;
  pendingFromClient: number | null;
  paidToTeam: number;
  retained: number;
  team: Array<{
    id: string;
    name: string;
    profileImage: string | null;
    isLead: boolean;
    paidTotal: number;
  }>;
  receipts: ProjectPayment[];
  payouts: ProjectPayment[];
}

export interface ProjectPortfolio {
  totals: {
    projectCount: number;
    activeCount: number;
    budget: number;
    received: number;
    pendingFromClient: number;
    paidToTeam: number;
    retained: number;
    currency: string;
  };
  projects: PortfolioProject[];
}

/** GET /projects/portfolio — investors and super admin. from/to narrow the payments. */
export async function getProjectPortfolio(
  range: { from?: string; to?: string } = {},
): Promise<ProjectPortfolio> {
  const params = new URLSearchParams();
  if (range.from) params.set('from', range.from);
  if (range.to) params.set('to', range.to);
  const query = params.toString();
  const { data } = await api.get<ApiResponse<ProjectPortfolio>>(
    `/projects/portfolio${query ? `?${query}` : ''}`,
  );
  return data.data;
}
