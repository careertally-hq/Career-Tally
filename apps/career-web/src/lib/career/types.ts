export const STAGES = [
  "Ingested",
  "Tailoring",
  "Human Review",
  "Submitted",
  "Interviewing",
  "Offer",
  "Archived",
] as const;
export type Stage = (typeof STAGES)[number];

export const WORK_MODES = ["Remote", "Hybrid", "Onsite"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export type GateKey = "resume" | "cover" | "metrics";
export type Gate = Record<GateKey, boolean>;

export const GATE_LABELS: Record<GateKey, string> = {
  resume: "Resume Audited",
  cover: "Cover Letter Audited",
  metrics: "Metrics Verified",
};
export const GATE_KEYS: GateKey[] = ["resume", "cover", "metrics"];

export type TimelineEntry = { at: string; text: string };

export type Application = {
  id: string;
  company: string;
  role: string;
  mode: WorkMode;
  location: string;
  travel: number;
  salaryMin: number;
  salaryMax: number;
  stage: Stage;
  /** Furthest pipeline stage reached before archiving; used by the funnel. */
  peakStage: Stage;
  ats: number;
  dateIngested: string;
  url: string;
  jdNotes: string;
  skills: string[];
  gate: Gate;
  resumeId: string | null;
  coverId: string | null;
  followUpDue: string | null;
  timeline: TimelineEntry[];
};

export type EvidenceAtom = {
  id: string;
  text: string;
  skills: string[];
  verified: boolean;
  source: string;
};

export type Skill = { name: string; keywords: string[]; proficiency: number };

export type Resume = {
  id: string;
  version: string;
  appId: string;
  role: string;
  company: string;
  ats: number;
  printAudit: "Pass" | "Needs Trim";
  updatedAt: string;
  summary: string;
  skills: string[];
  highlights: string[];
};

export type CoverLetter = {
  id: string;
  appId: string;
  role: string;
  company: string;
  recruiterGate: number;
  managerGate: number;
  tones: string[];
  body: string;
  updatedAt: string;
};

export const CREDENTIAL_TYPES = ["Certification", "Diploma", "Continuing Education"] as const;
export type CredentialType = (typeof CREDENTIAL_TYPES)[number];
export const VERIFICATION = ["Verified", "Pending", "Expired"] as const;
export type Verification = (typeof VERIFICATION)[number];

export type Credential = {
  id: string;
  type: CredentialType;
  title: string;
  issuer: string;
  code: string;
  completed: string;
  hours: number;
  status: Verification;
};

export type Recommendation = {
  id: string;
  name: string;
  title: string;
  organization: string;
  relationship: string;
  date: string;
  body: string;
};

export type Snippet = { id: string; recId: string; competency: string; text: string };

export const SENTIMENTS = ["Positive", "Neutral", "Critical"] as const;
export type Sentiment = (typeof SENTIMENTS)[number];
export const FEEDBACK_SOURCES = ["Recruiter", "Hiring Manager", "Mock Interview"] as const;
export type FeedbackSource = (typeof FEEDBACK_SOURCES)[number];

export type Feedback = {
  id: string;
  source: FeedbackSource;
  appId: string | null;
  stage: Stage;
  sentiment: Sentiment;
  tags: string[];
  notes: string;
  date: string;
  convertedGoal: boolean;
  convertedRule: boolean;
};

export type PromptRule = { if: string; then: string; this: string };
export const PROMPT_CATEGORIES = [
  "Resume Compiler",
  "Cover Letter Writer",
  "Recruiter Audit Gate",
  "Hiring Manager Audit Gate",
  "LinkedIn Optimizer",
] as const;
export type PromptCategory = (typeof PROMPT_CATEGORIES)[number];

export type Prompt = {
  id: string;
  name: string;
  category: PromptCategory;
  version: string;
  rules: PromptRule[];
  body: string;
  updatedAt: string;
};

export type StudyItem = {
  id: string;
  title: string;
  issuer: string;
  examDate: string | null;
  milestones: { label: string; done: boolean }[];
};

export const ROADMAP_STATUSES = ["Planned", "In Progress", "Done"] as const;
export type RoadmapStatus = (typeof ROADMAP_STATUSES)[number];
export type RoadmapItem = {
  id: string;
  quarter: string;
  title: string;
  status: RoadmapStatus;
  source: string | null;
};

export type LinkedInKey = "headline" | "about" | "experience";
export type LinkedInSection = {
  label: string;
  limit: number;
  current: string;
  draft: string;
  keywords: string[];
};

export type ActivityKind = "compile" | "gate" | "feedback" | "ingest" | "move" | "edit";
export type Activity = { id: string; at: string; kind: ActivityKind; text: string };

export type WeekActivity = { week: string; applications: number; documents: number; feedback: number };


