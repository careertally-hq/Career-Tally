import { create } from "zustand";

import { bumpVersion, canMove, nextId, stageIndex, stamp, type Alignment } from "./logic";
import {
  ACTIVITY,
  APPLICATIONS,
  ATOMS,
  COVER_LETTERS,
  CREDENTIALS,
  FEEDBACK,
  LinkedIn,
  PROFILE,
  PROMPTS,
  RECOMMENDATIONS,
  RESUMES,
  ROADMAP,
  SKILLS,
  SNIPPETS,
  STUDY,
  WEEKLY,
} from "@/data/mockData";
import {
  ROADMAP_STATUSES,
  type Activity,
  type ActivityKind,
  type Application,
  type CoverLetter,
  type Credential,
  type Feedback,
  type GateKey,
  type LinkedInKey,
  type Resume,
  type Stage,
  type WorkMode,
} from "./types";

export type IngestInput = {
  company: string;
  role: string;
  url: string;
  jd: string;
  mode: WorkMode;
  location: string;
  travel: number;
  salaryMin: number;
  salaryMax: number;
};

type State = {
  applications: Application[];
  resumes: Resume[];
  coverLetters: CoverLetter[];
  credentials: Credential[];
  recommendations: typeof RECOMMENDATIONS;
  snippets: typeof SNIPPETS;
  feedback: Feedback[];
  prompts: typeof PROMPTS;
  atoms: typeof ATOMS;
  skills: typeof SKILLS;
  study: typeof STUDY;
  roadmap: typeof ROADMAP;
  LinkedIn: typeof LinkedIn;
  activity: Activity[];
  weekly: typeof WEEKLY;

  ingest: (input: IngestInput, alignment: Alignment) => string;
  move: (id: string, to: Stage) => { ok: boolean; missing: GateKey[] };
  setGate: (id: string, key: GateKey, value: boolean) => void;
  markFollowUpSent: (id: string) => void;
  duplicateResume: (id: string) => string | null;
  saveCoverLetter: (id: string, body: string) => void;
  addCredential: (c: Omit<Credential, "id">) => void;
  addFeedback: (f: Omit<Feedback, "id" | "convertedGoal" | "convertedRule">) => void;
  feedbackToGoal: (id: string) => void;
  feedbackToRule: (id: string, promptId: string) => void;
  savePrompt: (id: string, body: string) => void;
  toggleMilestone: (studyId: string, index: number) => void;
  cycleRoadmap: (id: string) => void;
  setLinkedInCurrent: (key: LinkedInKey, current: string) => void;
  setLinkedInDraft: (key: LinkedInKey, draft: string) => void;
  syncLinkedIn: (key: LinkedInKey) => void;
};

function entry(prev: Activity[], kind: ActivityKind, text: string): Activity[] {
  return [{ id: nextId("ACT", prev.map((a) => a.id), 2), at: stamp(new Date()), kind, text }, ...prev];
}

function bumpWeek(weekly: typeof WEEKLY, key: "applications" | "documents" | "feedback", by = 1) {
  return weekly.map((w, i) => (i === weekly.length - 1 ? { ...w, [key]: w[key] + by } : w));
}

export const useCareer = create<State>()((set, get) => ({
  applications: APPLICATIONS,
  resumes: RESUMES,
  coverLetters: COVER_LETTERS,
  credentials: CREDENTIALS,
  recommendations: RECOMMENDATIONS,
  snippets: SNIPPETS,
  feedback: FEEDBACK,
  prompts: PROMPTS,
  atoms: ATOMS,
  skills: SKILLS,
  study: STUDY,
  roadmap: ROADMAP,
  LinkedIn: LinkedIn,
  activity: ACTIVITY,
  weekly: WEEKLY,

  ingest: (input, alignment) => {
    const s = get();
    const now = stamp(new Date());
    const id = nextId("APP", s.applications.map((a) => a.id), 4);
    const resumeId = nextId("RES", s.resumes.map((r) => r.id), 3);
    const coverId = nextId("CL", s.coverLetters.map((c) => c.id), 3);
    // Drafts are built from verified evidence only; gaps are left out, never filled in.
    const verified = alignment.requirements.filter((r) => r.status === "verified" && r.atom);
    const atomIds = [...new Set(verified.map((r) => r.atom?.id ?? ""))].filter(Boolean);
    const gaps = alignment.requirements.filter((r) => r.status !== "verified").map((r) => r.skill);
    const lead = verified[0]?.atom?.text;

    const app: Application = {
      id,
      company: input.company,
      role: input.role,
      mode: input.mode,
      location: input.location,
      travel: input.travel,
      salaryMin: input.salaryMin,
      salaryMax: input.salaryMax,
      stage: "Tailoring",
      peakStage: "Tailoring",
      ats: alignment.score,
      dateIngested: now.slice(0, 10),
      url: input.url,
      jdNotes:
        (gaps.length > 0 ? `Unverified gaps to review: ${gaps.join(", ")}. ` : "All detected requirements have verified evidence. ") +
        input.jd.trim().slice(0, 220),
      skills: alignment.requirements.map((r) => r.skill),
      gate: { resume: false, cover: false, metrics: false },
      resumeId,
      coverId,
      followUpDue: null,
      timeline: [
        { at: now, text: "Job ingested" },
        { at: now, text: `Application packet generated — estimated ATS ${alignment.score}` },
      ],
    };
    const resume: Resume = {
      id: resumeId,
      version: "v1.0",
      appId: id,
      role: input.role,
      company: input.company,
      ats: alignment.score,
      printAudit: atomIds.length > 6 ? "Needs Trim" : "Pass",
      updatedAt: now,
      summary: `${PROFILE.title}. Draft tailored to ${input.role} at ${input.company} from verified evidence only.`,
      skills: verified.map((r) => r.skill),
      highlights: atomIds,
    };
    const cover: CoverLetter = {
      id: coverId,
      appId: id,
      role: input.role,
      company: input.company,
      recruiterGate: 0,
      managerGate: 0,
      tones: ["Draft"],
      updatedAt: now,
      body:
        `Dear ${input.company} hiring team,\n\n` +
        (lead
          ? `${lead}\n\nThat experience maps directly to the ${input.role} role.`
          : `I am writing about the ${input.role} role. [No verified evidence matched this posting yet — add evidence before sending.]`) +
        `\n\nSincerely,\n${PROFILE.name}`,
    };
    let activity = entry(s.activity, "ingest", `Ingested ${input.company} — ${input.role}`);
    activity = entry(activity, "compile", `Packet compiled for ${id}: ${resumeId} and ${coverId} — awaiting human review`);
    set({
      applications: [app, ...s.applications],
      resumes: [resume, ...s.resumes],
      coverLetters: [cover, ...s.coverLetters],
      activity,
      weekly: bumpWeek(bumpWeek(s.weekly, "applications"), "documents", 2),
    });
    return id;
  },

  move: (id, to) => {
    const s = get();
    const app = s.applications.find((a) => a.id === id);
    if (!app || app.stage === to) return { ok: true, missing: [] };
    const check = canMove(app, to);
    if (!check.ok) {
      set({ activity: entry(s.activity, "gate", `Blocked: ${app.company} cannot enter ${to} — ${check.missing.length} approval check(s) outstanding`) });
      return check;
    }
    const now = stamp(new Date());
    set({
      applications: s.applications.map((a) =>
        a.id === id
          ? {
              ...a,
              stage: to,
              peakStage: to !== "Archived" && stageIndex(to) > stageIndex(a.peakStage) ? to : a.peakStage,
              timeline: [...a.timeline, { at: now, text: to === "Submitted" ? "Submitted by user" : `Moved to ${to} by user` }],
            }
          : a,
      ),
      activity: entry(s.activity, "move", `${app.company} moved to ${to}`),
    });
    return check;
  },

  setGate: (id, key, value) => {
    const s = get();
    const app = s.applications.find((a) => a.id === id);
    if (!app) return;
    const label = { resume: "Resume Audited", cover: "Cover Letter Audited", metrics: "Metrics Verified" }[key];
    set({
      applications: s.applications.map((a) => (a.id === id ? { ...a, gate: { ...a.gate, [key]: value } } : a)),
      activity: entry(s.activity, "gate", `${label} ${value ? "confirmed" : "cleared"} by user for ${app.company} (${id})`),
    });
  },

  markFollowUpSent: (id) => {
    const s = get();
    const app = s.applications.find((a) => a.id === id);
    if (!app) return;
    const now = stamp(new Date());
    set({
      applications: s.applications.map((a) =>
        a.id === id ? { ...a, followUpDue: null, timeline: [...a.timeline, { at: now, text: "Follow-up sent by user" }] } : a,
      ),
      activity: entry(s.activity, "edit", `Follow-up marked sent for ${app.company}`),
    });
  },

  duplicateResume: (id) => {
    const s = get();
    const src = s.resumes.find((r) => r.id === id);
    if (!src) return null;
    const newId = nextId("RES", s.resumes.map((r) => r.id), 3);
    set({
      resumes: [{ ...src, id: newId, version: `${bumpVersion(src.version)}-copy`, updatedAt: stamp(new Date()) }, ...s.resumes],
      activity: entry(s.activity, "compile", `Resume ${id} duplicated as ${newId}`),
      weekly: bumpWeek(s.weekly, "documents"),
    });
    return newId;
  },

  saveCoverLetter: (id, body) => {
    const s = get();
    set({
      coverLetters: s.coverLetters.map((c) => (c.id === id ? { ...c, body, updatedAt: stamp(new Date()) } : c)),
      activity: entry(s.activity, "edit", `Cover letter ${id} edited — audit gates need a fresh pass`),
    });
  },

  addCredential: (c) => {
    const s = get();
    const id = nextId("CRD", s.credentials.map((x) => x.id), 2);
    set({
      credentials: [{ ...c, id }, ...s.credentials],
      activity: entry(s.activity, "edit", `Credential added: ${c.title}`),
    });
  },

  addFeedback: (f) => {
    const s = get();
    const id = nextId("FB", s.feedback.map((x) => x.id), 2);
    set({
      feedback: [{ ...f, id, convertedGoal: false, convertedRule: false }, ...s.feedback],
      activity: entry(s.activity, "feedback", `${f.source} feedback logged (${id})`),
      weekly: bumpWeek(s.weekly, "feedback"),
    });
  },

  feedbackToGoal: (id) => {
    const s = get();
    const f = s.feedback.find((x) => x.id === id);
    if (!f || f.convertedGoal) return;
    const title = f.tags[0] ?? f.notes.slice(0, 60);
    set({
      feedback: s.feedback.map((x) => (x.id === id ? { ...x, convertedGoal: true } : x)),
      roadmap: [
        ...s.roadmap,
        { id: nextId("RM", s.roadmap.map((r) => r.id), 2), quarter: "Q1 2027", title, status: "Planned", source: id },
      ],
      activity: entry(s.activity, "feedback", `Feedback ${id} converted to a development goal`),
    });
  },

  feedbackToRule: (id, promptId) => {
    const s = get();
    const f = s.feedback.find((x) => x.id === id);
    const p = s.prompts.find((x) => x.id === promptId);
    if (!f || !p) return;
    const rule = { if: `feedback ${id}`, then: (f.tags[0] ?? "apply note").toLowerCase(), this: "check before human review" };
    set({
      feedback: s.feedback.map((x) => (x.id === id ? { ...x, convertedRule: true } : x)),
      prompts: s.prompts.map((x) =>
        x.id === promptId
          ? { ...x, rules: [...x.rules, rule], version: bumpVersion(x.version), updatedAt: stamp(new Date()) }
          : x,
      ),
      activity: entry(s.activity, "feedback", `Feedback ${id} added as a rule to ${p.name}`),
    });
  },

  savePrompt: (id, body) => {
    const s = get();
    const p = s.prompts.find((x) => x.id === id);
    if (!p || p.body === body) return;
    const version = bumpVersion(p.version);
    set({
      prompts: s.prompts.map((x) => (x.id === id ? { ...x, body, version, updatedAt: stamp(new Date()) } : x)),
      activity: entry(s.activity, "edit", `Prompt ${p.name} saved as ${version}`),
    });
  },

  toggleMilestone: (studyId, index) =>
    set((s) => ({
      study: s.study.map((item) =>
        item.id === studyId
          ? { ...item, milestones: item.milestones.map((m, i) => (i === index ? { ...m, done: !m.done } : m)) }
          : item,
      ),
    })),

  cycleRoadmap: (id) =>
    set((s) => ({
      roadmap: s.roadmap.map((r) => {
        if (r.id !== id) return r;
        const next = ROADMAP_STATUSES[(ROADMAP_STATUSES.indexOf(r.status) + 1) % ROADMAP_STATUSES.length];
        return { ...r, status: next ?? "Planned" };
      }),
    })),

  setLinkedInCurrent: (key, current) =>
    set((s) => ({ LinkedIn: { ...s.LinkedIn, [key]: { ...s.LinkedIn[key], current } } })),

  setLinkedInDraft: (key, draft) =>
    set((s) => ({ LinkedIn: { ...s.LinkedIn, [key]: { ...s.LinkedIn[key], draft } } })),

  syncLinkedIn: (key) => {
    const s = get();
    const verified = s.atoms.filter((a) => a.verified);
    const top = verified.slice(0, 4).map((a) => a.text);
    const draft =
      key === "headline"
        ? "Senior Implementation Manager | Enterprise Payments Onboarding | ACH, Wire & ISO 20022 Migration | Core Banking API Integration | PMP"
        : key === "about"
          ? `I take enterprise merchants and bank partners from signed contract to stable go-live.\n\n${top.join("\n\n")}\n\nImplementation, stakeholder alignment, core banking API integration and ISO 20022 migration are where I do my best work.`
          : verified.slice(0, 6).map((a) => `• ${a.text}`).join("\n");
    set({
      LinkedIn: { ...s.LinkedIn, [key]: { ...s.LinkedIn[key], draft } },
      activity: entry(s.activity, "compile", `LinkedIn ${s.LinkedIn[key].label} synced from ${verified.length} verified evidence atoms`),
    });
  },
}));


