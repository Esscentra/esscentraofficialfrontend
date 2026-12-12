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

/** Where an applicant can finish paying: the public apply page, with the reference filled in. */
export const paymentLink = (reference: string) =>
  `https://www.esscentra.in/academy/apply?pay=${encodeURIComponent(reference)}`;

export const COURSE_LABEL: Record<CoursePreference, string> = {
  website: 'Website Builder',
  application: 'Application Builder',
  guidance: 'Needs guidance',
};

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
  feeReadiness?: string;
  startPeriod?: string;
  payment: PaymentStatus;
  amountPaise?: number;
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
  technicalBackground: {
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
  coursePreference: { selectedCourse: CoursePreference; pricingVersion: string };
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
  availability: {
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
  financialReadiness: {
    /** v1 only, like enrollmentReadiness: the fee is now paid when applying. */
    courseFeeReadiness?: string;
    claudeSubscriptionReadiness: string;
    additionalCostAcknowledgement: string;
    enrollmentReadiness?: string;
  };
  consent: Record<string, boolean | string | undefined> & {
    optionalMarketingConsent: boolean;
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
    paymentId?: string;
    method?: string;
    paidAt?: string;
    lastError?: string;
  };
  status: ApplicationStatus;
  statusHistory: StatusChange[];
  assignedTo?: Assignee | null;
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
    { label: 'Days', value: 'Saturday and Monday (IST)' },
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
  coursePreference?: { selectedCourse?: CoursePreference };
  financialReadiness?: { courseFeeReadiness?: string };
  availability?: { preferredStartPeriod?: string };
  payment?: { status?: PaymentStatus; amountPaise?: number };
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
  feeReadiness: r.financialReadiness?.courseFeeReadiness,
  startPeriod: r.availability?.preferredStartPeriod,
  payment: r.payment?.status ?? 'NOT_REQUIRED',
  amountPaise: r.payment?.amountPaise,
});

export interface ApplicationQuery {
  status?: ApplicationStatus | '';
  course?: CoursePreference | '';
  payment?: PaymentStatus | '';
  search?: string;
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
}

/** PATCH /academy/applications/:id (super admin). */
export async function updateApplication(id: string, patch: ApplicationUpdate): Promise<AcademyApplication> {
  const { data } = await api.patch<ApiResponse<AcademyApplication>>(applicationPath(id), patch);
  return data.data;
}
