import api from './api';
import type { ApiResponse } from '@/types';
import type { Tone } from '@/components/ui/StatusBadge';

/* ============================================================
   Esscentra Digital Builder Academy: applications from
   esscentra.in/academy/apply. Super admins only (backend:
   protect + isSuperAdmin, under /academy).

   The option labels below mirror the public form
   (esscentrapublicwebsite, src/data/academy.ts) and the API's
   closed lists (esscentraofficialbackend, academy.constants.ts).
   Add an option in all three places.
============================================================ */

export const APPLICATION_STATUSES = [
  'NEW',
  'UNDER_REVIEW',
  'CONTACTED',
  'SHORTLISTED',
  'WAITLISTED',
  'ENROLLED',
  'NOT_SELECTED',
  'WITHDRAWN',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  NEW: 'New',
  UNDER_REVIEW: 'Under review',
  CONTACTED: 'Contacted',
  SHORTLISTED: 'Shortlisted',
  WAITLISTED: 'Waitlisted',
  ENROLLED: 'Enrolled',
  NOT_SELECTED: 'Not selected',
  WITHDRAWN: 'Withdrawn',
};

/** Badge colour per status. */
export const STATUS_TONE: Record<ApplicationStatus, Tone> = {
  NEW: 'blue',
  UNDER_REVIEW: 'sky',
  CONTACTED: 'violet',
  SHORTLISTED: 'amber',
  WAITLISTED: 'gray',
  ENROLLED: 'green',
  NOT_SELECTED: 'red',
  WITHDRAWN: 'gray',
};

export type CoursePreference = 'website' | 'application' | 'guidance';

/** Course fee paid through Razorpay. NOT_REQUIRED: no online payment (before it was added, or since it was removed); the team collects the fee. */
export const PAYMENT_STATUSES = ['PAID', 'PENDING', 'FAILED', 'NOT_REQUIRED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  PAID: 'Paid',
  PENDING: 'Payment pending',
  FAILED: 'Payment failed',
  NOT_REQUIRED: 'Not paid online (follow up)',
};

export const PAYMENT_TONE: Record<PaymentStatus, Tone> = {
  PAID: 'green',
  PENDING: 'amber',
  FAILED: 'red',
  NOT_REQUIRED: 'gray',
};

export const COURSE_LABEL: Record<CoursePreference, string> = {
  website: 'Website Builder',
  application: 'Application Builder',
  guidance: 'Needs guidance',
};

/** Classes run on Saturday and Sunday only; learners choose a time for each day. */
export const CLASS_SLOTS = ['morning', 'evening'] as const;
export type ClassSlot = (typeof CLASS_SLOTS)[number];
export const CLASS_SLOT_LABEL: Record<ClassSlot, string> = {
  morning: 'Morning (6–8 AM)',
  evening: 'Evening (4–6 PM)',
};
export const CLASS_DAYS = [
  { key: 'saturday', label: 'Saturday', short: 'Sat', field: 'saturdaySlot' },
  { key: 'sunday', label: 'Sunday', short: 'Sun', field: 'sundaySlot' },
] as const;
export type ClassDay = (typeof CLASS_DAYS)[number]['key'];
type SlotFields = { saturdaySlot?: ClassSlot; sundaySlot?: ClassSlot; classSlot?: ClassSlot };
/** A day's class time: its own, else (older applications) the one slot chosen for both days. */
export const slotOn = (cp: SlotFields | undefined, day: ClassDay): ClassSlot | undefined =>
  cp ? ((day === 'saturday' ? cp.saturdaySlot : cp.sundaySlot) ?? cp.classSlot) : undefined;

/** value → label for every closed option the form offers. */
export const OPTION_LABELS: Record<string, Record<string, string>> = {
  ageGroup: { under_18: 'Under 18', '18_24': '18–24', '25_34': '25–34', '35_44': '35–44', '45_plus': '45 and above', prefer_not: 'Prefer not to say' },
  occupation: {
    student: 'Student', professional: 'Working professional', business_owner: 'Business owner', entrepreneur: 'Entrepreneur',
    freelancer: 'Freelancer', job_seeker: 'Job seeker', homemaker: 'Homemaker', other: 'Other',
  },
  language: { english: 'English', telugu: 'Telugu', hindi: 'Hindi', other: 'Other' },
  level3: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' },
  programming: { none: 'None', basic: 'Basic', intermediate: 'Intermediate', advanced: 'Advanced' },
  yesNo: { yes: 'Yes', no: 'No' },
  aiTools: { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', cursor: 'Cursor', copilot: 'GitHub Copilot', other: 'Other', none: 'None' },
  availability3: { yes: 'Yes', no: 'No', planning: 'Planning to arrange one' },
  os: { windows: 'Windows', macos: 'macOS', linux: 'Linux', other: 'Other', not_sure: 'Not sure' },
  yesNoUnsure: { yes: 'Yes', no: 'No', not_sure: 'Not sure' },
  objectives: {
    own_website: 'Build my own website', business_website: 'Build a business website', freelancing: 'Start freelancing',
    portfolio: 'Create a professional portfolio', academic: 'Build academic projects', skills: 'Improve professional skills',
    startup: 'Build a startup or SaaS product', automate: 'Automate business operations', independence: 'Reduce dependency on developers',
    ai_dev: 'Learn AI-powered development', income: 'Explore additional income opportunities', career: 'Explore career opportunities', other: 'Other',
  },
  slots: {
    '06-08': '6–8 AM', '08-10': '8–10 AM', '10-12': '10 AM–12 PM', '12-14': '12–2 PM',
    '14-16': '2–4 PM', '16-18': '4–6 PM', '18-20': '6–8 PM', '20-22': '8–10 PM',
  },
  bothDays: { yes: 'Yes', no: 'No', depends: 'Depends on the timings' },
  practiceHours: { lt3: 'Less than 3 hours', '3_5': '3–5 hours', '5_10': '5–10 hours', gt10: 'More than 10 hours' },
  assignment: { yes: 'Yes', no: 'No', more_info: 'Needs more information' },
  startPeriod: { asap: 'As soon as possible', '2_weeks': 'Within two weeks', '1_month': 'Within one month', exploring: 'Exploring options' },
  feeReadiness: { yes: 'Yes', discuss: 'Needs further discussion', not_now: 'Not currently' },
  claudeReadiness: { yes: 'Yes', subscribed: 'Already subscribed', clarify: 'Needs clarification', not_now: 'Not currently' },
  costAck: { yes: 'Yes', clarify: 'Needs clarification' },
  enrollReadiness: { '24h': 'Within 24 hours', '3d': 'Within three days', '7d': 'Within seven days', undecided: 'Not decided' },
};

/** Label for one value; unknown values are shown as they are rather than hidden. */
export const labelOf = (set: keyof typeof OPTION_LABELS | string, value?: string | null) =>
  value ? (OPTION_LABELS[set]?.[value] ?? value) : '—';

export const labelsOf = (set: string, values?: string[] | null) =>
  values?.length ? values.map((v) => labelOf(set, v)).join(', ') : '—';

/** The seven required confirmations, in the order the form shows them. The first and
    fourth were reworded when the fee moved online (consent version 2026-12-v3). */
export const ACKNOWLEDGEMENT_LABELS: Record<string, string> = {
  applicationAcknowledgement: 'Admission and seat terms',
  subscriptionAcknowledgement: 'Claude Pro is purchased separately',
  extensionAcknowledgement: 'One-month plan may be extended',
  refundPolicyAcknowledgement: 'Refund policy',
  learningCommitmentAcknowledgement: 'Active participation and assignments',
  dataProcessingConsent: 'Consent to processing and contact',
  informationAccuracy: 'Information is accurate',
};

/** ₹ from integer paise. */
export const rupeesFromPaise = (paise?: number | null) =>
  typeof paise === 'number' ? `₹${Math.round(paise / 100).toLocaleString('en-IN')}` : '—';

/* ---------------------------------- types --------------------------------- */

export interface Assignee {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
}

export const assigneeName = (a?: Assignee | null) =>
  a ? [a.firstName, a.lastName].filter(Boolean).join(' ') || a.email || 'Team member' : '';

export interface ApplicationSummary {
  id: string;
  applicationReference: string;
  status: ApplicationStatus;
  possibleDuplicate: boolean;
  createdAt: string;
  assignedTo?: Assignee | null;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  course: CoursePreference;
  saturdaySlot?: ClassSlot;
  sundaySlot?: ClassSlot;
  feeReadiness?: string;
  startPeriod?: string;
  payment: PaymentStatus;
  amountPaise?: number;
  paidAt?: string;
  batch?: { _id: string; name: string } | null;
  batchSince?: string;
}

export interface StatusChange {
  from?: ApplicationStatus;
  to: ApplicationStatus;
  note?: string;
  changedBy?: Assignee | null;
  changedAt: string;
}

export interface AcademyApplication {
  _id: string;
  applicationReference: string;
  schemaVersion: number;
  personalInformation: {
    fullName: string;
    email: string;
    phone: string;
    country: string;
    state: string;
    city: string;
    ageGroup: string;
    occupation: string;
    occupationOther?: string;
    education?: string;
    organisation?: string;
    preferredLanguages: string[];
    preferredLanguageOther?: string;
  };
  /** This and the availability and readiness blocks are on older applications only: today's form doesn't ask. */
  technicalBackground?: {
    computerProficiency: string;
    programmingExperience: string;
    previousWebsiteExperience: string;
    previousApplicationExperience: string;
    aiExperience: string;
    aiToolsUsed: string[];
    aiToolsOther?: string;
    deviceAvailability: string;
    operatingSystem: string;
    internetAvailability: string;
    githubAccount: string;
  };
  coursePreference: { selectedCourse: CoursePreference; pricingVersion: string } & SlotFields;
  pricingSnapshot: { courseFeePaise?: number; claudeProMonthlyPaise: number; pricingVersion: string; currency: 'INR' };
  /** v1 only. */
  learningObjectives?: {
    motivation?: string;
    projectIdea?: string;
    businessIdea?: string;
    technicalChallenges?: string;
    expectedOutcome?: string;
    primaryObjectives?: string[];
    primaryObjectiveOther?: string;
  };
  availability?: {
    timezone: string;
    saturdaySlots: string[];
    mondaySlots: string[];
    flexibleTiming?: boolean;
    customTiming?: string;
    bothDaysAvailability: string;
    weeklyPracticeHours: string;
    assignmentCommitment: string;
    preferredStartPeriod: string;
  };
  financialReadiness?: {
    /** v1 only, like enrollmentReadiness: the fee is now paid when applying. */
    courseFeeReadiness?: string;
    claudeSubscriptionReadiness: string;
    additionalCostAcknowledgement: string;
    enrollmentReadiness?: string;
  };
  consent: Record<string, boolean | string | undefined> & {
    /** The one checkbox of today's form. Older applications have the seven acknowledgements instead. */
    termsAcceptance?: boolean;
    optionalMarketingConsent?: boolean;
    consentVersion: string;
    consentedAt: string;
  };
  attribution: { source: string; utmSource?: string; utmMedium?: string; utmCampaign?: string; utmContent?: string };
  /** Missing on v1 applications. */
  payment?: {
    status: PaymentStatus;
    provider?: 'razorpay';
    amountPaise?: number;
    currency?: 'INR';
    orderId?: string;
    /** This person's own Razorpay payment link. */
    linkId?: string;
    linkUrl?: string;
    /** When the link was last emailed to the applicant from here. */
    linkEmailedAt?: string;
    paymentId?: string;
    invoiceNumber?: string;
    method?: string;
    paidAt?: string;
    lastError?: string;
  };
  status: ApplicationStatus;
  statusHistory: StatusChange[];
  assignedTo?: Assignee | null;
  /** The batch the learner sits in. Only while enrolled. */
  batchId?: { _id: string; name: string } | null;
  /** The learner closed their own account. They can reopen it by signing in. */
  deactivatedAt?: string;
  internalNotes?: string;
  possibleDuplicate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationPage {
  items: ApplicationSummary[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  statusCounts: Partial<Record<ApplicationStatus, number>>;
}

/** What esscentra.in/academy currently offers. Change it there (src/data/academy.ts) and here together. */
export const PROGRAMME = {
  name: 'Esscentra Digital Builder Academy',
  courses: [
    { title: 'Professional Website Builder', feePaise: 499_900 },
    { title: 'Professional Application Builder', feePaise: 1_499_900 },
  ],
  facts: [
    { label: 'Duration', value: 'One month, 8 sessions of 2 hours' },
    { label: 'Days', value: 'Saturday and Sunday: 6–8 AM or 4–6 PM (IST)' },
    { label: 'Batches', value: '2 active, up to 10 people each' },
    { label: 'Support', value: 'One year' },
    { label: 'Claude Pro', value: '₹2,399 / month, paid by the participant' },
  ],
} as const;

export type RegistrationStatus = 'OPEN' | 'PAUSED' | 'CLOSED';

/** GET /academy/status (public): whether the API accepts applications right now. */
export async function getRegistrationStatus(): Promise<RegistrationStatus> {
  const { data } = await api.get<ApiResponse<{ registrationStatus: RegistrationStatus }>>('/academy/status');
  return data.data.registrationStatus;
}

/** The E-Academy tab in the Ecosystem hub. */
export const ACADEMY_PATH = '/app/ecosystem/e-academy';

/* ------------------------------------ calls ------------------------------------ */

interface RawSummary {
  _id: string;
  applicationReference: string;
  status: ApplicationStatus;
  possibleDuplicate?: boolean;
  createdAt: string;
  assignedTo?: Assignee | null;
  personalInformation?: { fullName?: string; email?: string; phone?: string; city?: string };
  coursePreference?: { selectedCourse?: CoursePreference } & SlotFields;
  financialReadiness?: { courseFeeReadiness?: string };
  availability?: { preferredStartPeriod?: string };
  payment?: { status?: PaymentStatus; amountPaise?: number; paidAt?: string };
  batchId?: { _id: string; name: string } | null;
  batchSince?: string;
}

const mapSummary = (r: RawSummary): ApplicationSummary => ({
  id: r._id,
  applicationReference: r.applicationReference,
  status: r.status,
  possibleDuplicate: !!r.possibleDuplicate,
  createdAt: r.createdAt,
  assignedTo: r.assignedTo ?? null,
  fullName: r.personalInformation?.fullName ?? '',
  email: r.personalInformation?.email ?? '',
  phone: r.personalInformation?.phone ?? '',
  city: r.personalInformation?.city ?? '',
  course: r.coursePreference?.selectedCourse ?? 'guidance',
  saturdaySlot: slotOn(r.coursePreference, 'saturday'),
  sundaySlot: slotOn(r.coursePreference, 'sunday'),
  feeReadiness: r.financialReadiness?.courseFeeReadiness,
  startPeriod: r.availability?.preferredStartPeriod,
  payment: r.payment?.status ?? 'NOT_REQUIRED',
  amountPaise: r.payment?.amountPaise,
  paidAt: r.payment?.paidAt,
  batch: r.batchId ?? null,
  batchSince: r.batchSince,
});

export interface ApplicationQuery {
  status?: ApplicationStatus | '';
  course?: CoursePreference | '';
  saturday?: ClassSlot | '';
  sunday?: ClassSlot | '';
  payment?: PaymentStatus | '';
  search?: string;
  /** 'none': enrolled learners waiting for a batch; an id: the learners in that batch. */
  batch?: string;
  page?: number;
  limit?: number;
}

/** GET /academy/applications (super admin) — newest first, with a count per status. */
export async function listApplications(q: ApplicationQuery = {}): Promise<ApplicationPage> {
  const params = Object.fromEntries(Object.entries(q).filter(([, v]) => v !== '' && v !== undefined));
  const { data } = await api.get<ApiResponse<Omit<ApplicationPage, 'items'> & { items: RawSummary[] }>>('/academy/applications', { params });
  return { ...data.data, items: (data.data.items ?? []).map(mapSummary) };
}

/** A MongoDB id. The id comes from the page URL, so it is checked before it goes into an API path. */
export const isApplicationId = (id: string) => /^[a-f0-9]{24}$/i.test(id);

const applicationPath = (id: string) => {
  if (!isApplicationId(id)) throw new Error('Invalid application id.');
  return `/academy/applications/${encodeURIComponent(id)}`;
};

/** GET /academy/applications/:id (super admin) — every answer. */
export async function getApplication(id: string): Promise<AcademyApplication> {
  const { data } = await api.get<ApiResponse<AcademyApplication>>(applicationPath(id));
  return data.data;
}

export interface ApplicationUpdate {
  status?: ApplicationStatus;
  /** Recorded with a status change. */
  note?: string;
  internalNotes?: string;
  /** A user id, or '' to unassign. */
  assignedTo?: string;
  /** A batch id, or '' to take the learner out of their batch. */
  batchId?: string;
  saturdaySlot?: ClassSlot;
  sundaySlot?: ClassSlot;
}

/** PATCH /academy/applications/:id (super admin). */
export async function updateApplication(id: string, patch: ApplicationUpdate): Promise<AcademyApplication> {
  const { data } = await api.patch<ApiResponse<AcademyApplication>>(applicationPath(id), patch);
  return data.data;
}

/** DELETE /academy/applications/:id (super admin). Erases personal details; payment and attendance records stay. */
export async function deleteApplication(
  id: string,
  body: { confirmReference: string; reason?: string },
): Promise<{ applicationReference: string; paymentKept: boolean }> {
  const { data } = await api.delete<ApiResponse<{ applicationReference: string; paymentKept: boolean }>>(applicationPath(id), { data: body });
  return data.data;
}

/** The public page where a learner signs in with an emailed code. */
export const LEARNER_PROFILE_URL = 'https://www.esscentra.in/academy/learner-profile';

/** The public payment pages, in the order of PROGRAMME.courses. */
export const PAYMENT_PAGES = [
  { label: COURSE_LABEL.website, url: 'https://www.esscentra.in/academy/pay/website' },
  { label: COURSE_LABEL.application, url: 'https://www.esscentra.in/academy/pay/application' },
] as const;

/** GET /academy/applications/:id/invoice (super admin): saves the PDF. */
export async function downloadInvoice(id: string, invoiceNumber = 'invoice'): Promise<void> {
  const { data } = await api.get<Blob>(`${applicationPath(id)}/invoice`, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoiceNumber}.pdf`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/* ---------------------- batches, classes and attendance ---------------------- */

/** The two programs people enrol in; "guidance" only exists on old applications. */
export type CourseId = Exclude<CoursePreference, 'guidance'>;

export const COURSE_OPTIONS: { value: CourseId; label: string }[] = [
  { value: 'website', label: COURSE_LABEL.website },
  { value: 'application', label: COURSE_LABEL.application },
];

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface Batch {
  _id: string;
  name: string;
  course: CourseId;
  capacity: number;
  status: 'ACTIVE' | 'COMPLETED';
  /** Enrolled learners in the batch now. */
  learners: number;
  /** The one Google Meet link every session of this batch uses. */
  meetingUrl?: string;
  /** Whether its Meet room records by itself. NEEDS_PERMISSION: connect Google Meet again. Unset: not asked yet. */
  autoRecord?: 'ON' | 'NEEDS_PERMISSION' | 'UNAVAILABLE';
}

export const ATTENDANCE_STATUSES = ['PRESENT', 'LATE', 'ABSENT'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = { PRESENT: 'Present', LATE: 'Late', ABSENT: 'Absent' };
export const ATTENDANCE_TONE: Record<AttendanceStatus, Tone> = { PRESENT: 'green', LATE: 'amber', ABSENT: 'red' };

/** Late counts as attended. percentage is null until something is marked. */
export interface AttendanceTotals {
  present: number;
  late: number;
  absent: number;
  marked: number;
  percentage: number | null;
}

export interface AcademyClass {
  _id: string;
  title: string;
  course: CourseId;
  batchId: { _id: string; name: string } | null;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  meetingProvider: MeetingProvider;
  joinUrl?: string;
  recordingUrl?: string;
  /** The search for the Google Meet recording. NOT_SHARED: made, but learners can't open it in Drive. OFF: not looked for. */
  recordingState?: 'WAITING' | 'NOT_SHARED' | 'ADDED' | 'NONE' | 'OFF';
  /** The recording that isn't shared yet. */
  recordingFound?: string;
  /** How many recordings the class has; the longest is linked. */
  recordingParts?: number;
  status: 'SCHEDULED' | 'CANCELLED';
  cancelReason?: string;
  attendance: AttendanceTotals;
}

export interface ClassLearner {
  applicationId: string;
  applicationReference: string;
  fullName: string;
  email: string;
  deleted: boolean;
  inBatch: boolean;
  status: AttendanceStatus | null;
  /** How it was recorded: from the Google Meet call (MEET), by hand (ADMIN), or the older JOIN and AUTO. */
  source?: 'JOIN' | 'AUTO' | 'ADMIN' | 'MEET';
  /** First time in the Google Meet call. */
  joinedAt?: string;
  /** Minutes in the Google Meet call during the class. */
  minutes?: number;
}

export interface AcademyClassDetail extends AcademyClass {
  canMark: boolean;
  learners: ClassLearner[];
  /** People in the Meet call who weren't matched to a learner: the teacher, guests, or a learner under another name. */
  meetReport?: { checkedAt: string; unmatched: { name: string; minutes: number }[] };
}

export type ClassTab = 'upcoming' | 'past' | 'cancelled';

export interface ClassPage extends Paged<AcademyClass> {
  counts: Record<ClassTab, number>;
  /** Whether the server can create Zoom meetings itself. */
  zoomConfigured: boolean;
  /** Whether the server can create Google Meet links itself. */
  meetConfigured?: boolean;
}

/** MEET: the batch's own Google Meet link, shared by all its sessions. LINK: a link pasted for one class. ZOOM: the server makes a Zoom meeting. */
export type MeetingProvider = 'LINK' | 'MEET' | 'ZOOM';
/** Which meetings the server can make itself. */
export interface MeetingMakers {
  meet: boolean;
  zoom: boolean;
}
export const makersOf = (p?: { meetConfigured?: boolean; zoomConfigured?: boolean } | null): MeetingMakers => ({
  meet: !!p?.meetConfigured,
  zoom: !!p?.zoomConfigured,
});
/** Every session uses its batch's Google Meet link unless told otherwise. */
export const defaultProvider = (_m?: MeetingMakers): MeetingProvider => 'MEET';
export const providerOptions = (m: MeetingMakers, current?: MeetingProvider) =>
  [
    { value: 'MEET', label: "The batch's Google Meet link (same for every session)" },
    (m.zoom || current === 'ZOOM') && { value: 'ZOOM', label: 'Create a Zoom meeting for me' },
    { value: 'LINK', label: 'A different link for this class' },
  ].filter((o): o is { value: MeetingProvider; label: string } => !!o);
export const MEETING_NAME: Record<MeetingProvider, string> = { MEET: 'Google Meet', ZOOM: 'Zoom', LINK: 'meeting' };

export interface ClassInput {
  title: string;
  batchId: string;
  /** IST, YYYY-MM-DD. */
  date: string;
  /** IST, HH:MM (24-hour). */
  time: string;
  durationMinutes: number;
  meetingProvider: MeetingProvider;
  joinUrl?: string;
  /** Only when editing. */
  recordingUrl?: string;
}

export interface LearnerAttendance {
  applicationId: string;
  applicationReference: string;
  fullName: string;
  email: string;
  course: CoursePreference;
  status: ApplicationStatus;
  batch: { _id: string; name: string } | null;
  attendance: AttendanceTotals;
}

export interface LearnerRecord {
  profile: {
    displayName: string;
    phone?: string;
    city?: string;
    occupation?: string;
    about?: string;
    goal?: string;
    linkedinUrl?: string;
    githubUrl?: string;
    websiteUrl?: string;
    updatedAt: string;
  } | null;
  attendance: AttendanceTotals & { classes: { classId: string; title: string; startsAt: string; status: AttendanceStatus }[] };
}

export interface PaymentRow {
  applicationId: string;
  applicationReference: string;
  fullName: string;
  email: string;
  deleted: boolean;
  course: CoursePreference;
  status: PaymentStatus;
  amountPaise?: number;
  paidAt?: string;
  appliedAt: string;
  method?: string;
  paymentId?: string;
  orderId?: string;
  invoiceNumber?: string;
  lastError?: string;
}

export interface PaymentPage extends Paged<PaymentRow> {
  totals: Record<'collected' | 'outstanding' | 'failed', { count: number; paise: number }>;
}

const get = async <T>(path: string, query: object = {}): Promise<T> => {
  const params = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== '' && v !== undefined));
  return (await api.get<ApiResponse<T>>(`/academy${path}`, { params })).data.data;
};

export const listBatches = () => get<Batch[]>('/batches');
export const createBatch = async (body: { name: string; course: CourseId; capacity: number }) =>
  (await api.post<ApiResponse<Batch>>('/academy/batches', body)).data.data;
export const updateBatch = async (id: string, body: Partial<Pick<Batch, 'name' | 'capacity' | 'status' | 'meetingUrl'>>) =>
  (await api.patch<ApiResponse<Batch>>(`/academy/batches/${id}`, body)).data.data;
/** A new Google Meet room for the batch; its sessions still to come get the new link. */
export interface MeetSetup {
  connected: boolean;
  /** 'env': set up on the server itself, so the CRM can't change it. */
  source: 'env' | 'crm';
  /** GOOGLE_MEET_CLIENT_ID and GOOGLE_MEET_CLIENT_SECRET are in the server's .env. */
  hasClient: boolean;
  connectedAt: string | null;
  /** Must be listed under "Authorized redirect URIs" on the Google OAuth client. */
  redirectUri: string;
  /** How many active batches record by themselves, wait for Google to be connected again, or can't. */
  recording: { on: number; needsPermission: number; unavailable: number };
}
export const getMeetSetup = () => get<MeetSetup>('/google-meet');
/** Google's permission page to send the browser to. */
export const connectMeet = async () => (await api.post<ApiResponse<{ url: string }>>('/academy/google-meet/connect')).data.data;
export const disconnectMeet = async () => (await api.delete<ApiResponse<MeetSetup>>('/academy/google-meet')).data.data;
/** Deletes a batch and its sessions; its learners wait for a batch again. */
export const deleteBatch = async (id: string) =>
  (await api.delete<ApiResponse<{ sessions: number; learners: number }>>(`/academy/batches/${id}`)).data.data;
export const newBatchMeetLink = async (id: string) =>
  (await api.post<ApiResponse<Batch>>(`/academy/batches/${id}/meet-link`)).data.data;

export const listClasses = (q: { when: ClassTab; batchId?: string; page?: number; limit?: number }) => get<ClassPage>('/classes', q);
export const getClass = (id: string) => get<AcademyClassDetail>(`/classes/${id}`);
/** Repeating the same idempotencyKey returns the class already made. */
export const createClass = async (body: ClassInput & { idempotencyKey: string }) =>
  (await api.post<ApiResponse<AcademyClassDetail>>('/academy/classes', body)).data.data;
export const updateClass = async (id: string, body: ClassInput) =>
  (await api.patch<ApiResponse<AcademyClassDetail>>(`/academy/classes/${id}`, body)).data.data;
/** meetingRemoved is false when the class was cancelled but its Google Meet or Zoom meeting is still there. */
export const cancelClass = async (id: string, reason?: string) =>
  (await api.post<ApiResponse<AcademyClassDetail> & { meetingRemoved: boolean }>(`/academy/classes/${id}/cancel`, { reason })).data;
export const markAttendance = async (id: string, marks: { applicationId: string; status: AttendanceStatus | null }[]) =>
  (await api.put<ApiResponse<AcademyClassDetail>>(`/academy/classes/${id}/attendance`, { marks })).data.data;

export const listAttendance = (q: { batchId?: string; search?: string; page?: number; limit?: number }) =>
  get<Paged<LearnerAttendance>>('/attendance', q);
export const getLearnerRecord = (id: string) => get<LearnerRecord>(`/applications/${encodeURIComponent(id)}/learner`);
export const listPayments = (q: { status?: PaymentStatus | ''; search?: string; page?: number; limit?: number }) =>
  get<PaymentPage>('/payments', q);

/** The applicant's own Razorpay link: made if there isn't one yet, otherwise returned as it is. */
export async function createPaymentLink(id: string): Promise<AcademyApplication> {
  const { data } = await api.post<ApiResponse<AcademyApplication>>(`/academy/applications/${id}/payment-link`);
  return data.data;
}

/** Emails the applicant their payment link from Esscentra's address, making the link first if needed. */
export async function emailPaymentLink(id: string): Promise<AcademyApplication> {
  const { data } = await api.post<ApiResponse<AcademyApplication>>(`/academy/applications/${id}/payment-link/email`);
  return data.data;
}

/** Asks Razorpay whether the link has been paid. */
export async function checkPaymentLink(id: string): Promise<AcademyApplication> {
  const { data } = await api.post<ApiResponse<AcademyApplication>>(`/academy/applications/${id}/payment-link/check`);
  return data.data;
}

/* ------------------------------- projects ------------------------------- */

export type ProjectStatus = 'SUBMITTED' | 'REVIEWED';
export interface LearnerProject {
  _id: string;
  title: string;
  description: string;
  liveUrl?: string;
  repoUrl?: string;
  files: { url: string; name: string; mimeType: string; size: number }[];
  status: ProjectStatus;
  feedback?: string;
  reviewedAt?: string;
  createdAt: string;
  learner: { id: string; reference: string; name: string; email: string | null; course: string } | null;
  batch: string | null;
}
export interface ProjectPage {
  items: LearnerProject[];
  total: number;
  page: number;
  pages: number;
  /** Waiting for review, across every learner. */
  waiting: number;
}
export const listProjects = (q: { status?: ProjectStatus | ''; batchId?: string; page?: number; limit?: number }) =>
  get<ProjectPage>('/projects', q);
export const reviewProject = async (id: string, feedback: string) =>
  (await api.patch<ApiResponse<LearnerProject>>(`/academy/projects/${id}/review`, { feedback })).data.data;
