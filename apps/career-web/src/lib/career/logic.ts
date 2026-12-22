import {
  GATE_KEYS,
  STAGES,
  type Application,
  type EvidenceAtom,
  type Feedback,
  type Gate,
  type GateKey,
  type Skill,
  type Stage,
} from "./types";

/* ---------- Human approval gate ---------- */

export function missingGates(gate: Gate): GateKey[] {
  return GATE_KEYS.filter((k) => !gate[k]);
}

export function gateComplete(gate: Gate): boolean {
  return missingGates(gate).length === 0;
}

/** Stages that can only be entered once a human has ticked every gate check. */
export function requiresGate(stage: Stage): boolean {
  return stage === "Submitted" || stage === "Interviewing" || stage === "Offer";
}

export function canMove(app: Pick<Application, "gate">, to: Stage): { ok: boolean; missing: GateKey[] } {
  if (!requiresGate(to)) return { ok: true, missing: [] };
  const missing = missingGates(app.gate);
  return { ok: missing.length === 0, missing };
}

export type AuditStatus = "Approved" | "In review" | "Not started";

/** Where a job packet stands on the three human checks. */
export function auditStatus(gate: Gate): AuditStatus {
  const open = missingGates(gate).length;
  if (open === 0) return "Approved";
  return open === GATE_KEYS.length ? "Not started" : "In review";
}

/* ---------- Job description alignment ---------- */

export type RequirementStatus = "verified" | "unverified" | "gap";
export type Requirement = {
  skill: string;
  mentions: number;
  weight: 1 | 2 | 3;
  status: RequirementStatus;
  atom: EvidenceAtom | null;
};
export type Alignment = { requirements: Requirement[]; score: number };

function countMentions(text: string, keyword: string): number {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tail = /[a-z0-9]$/.test(keyword) ? "s?(?![a-z0-9])" : "";
  const re = new RegExp(`(?<![a-z0-9])${escaped}${tail}`, "g");
  return text.match(re)?.length ?? 0;
}

/**
 * Finds the skills a job description asks for and matches each to career evidence.
 * Only verified evidence counts toward the score; unverified evidence and missing
 * evidence are reported, never filled in.
 */
export function analyzeJD(text: string, skills: Skill[], atoms: EvidenceAtom[]): Alignment {
  const lower = text.toLowerCase();
  const requirements: Requirement[] = [];
  for (const skill of skills) {
    const mentions = skill.keywords.reduce((n, k) => n + countMentions(lower, k), 0);
    if (mentions === 0) continue;
    const verified = atoms.find((a) => a.verified && a.skills.includes(skill.name));
    const unverified = atoms.find((a) => !a.verified && a.skills.includes(skill.name));
    requirements.push({
      skill: skill.name,
      mentions,
      weight: mentions >= 3 ? 3 : mentions === 2 ? 2 : 1,
      status: verified ? "verified" : unverified ? "unverified" : "gap",
      atom: verified ?? unverified ?? null,
    });
  }
  requirements.sort((a, b) => b.weight - a.weight || b.mentions - a.mentions);
  const total = requirements.reduce((n, r) => n + r.weight, 0);
  const matched = requirements.filter((r) => r.status === "verified").reduce((n, r) => n + r.weight, 0);
  return { requirements, score: total === 0 ? 0 : Math.round((matched / total) * 100) };
}

/* ---------- Pipeline telemetry ---------- */

export function stageIndex(stage: Stage): number {
  return STAGES.indexOf(stage);
}

const FUNNEL_STAGES = STAGES.filter((s) => s !== "Archived");

/** How many applications have reached each pipeline stage. */
export function funnel(apps: Application[]): { stage: string; count: number }[] {
  return FUNNEL_STAGES.map((stage) => ({
    stage,
    count: apps.filter((a) => stageIndex(a.peakStage) >= stageIndex(stage)).length,
  }));
}

export function kpis(apps: Application[], atoms: EvidenceAtom[]) {
  const active = apps.filter((a) => a.stage !== "Archived");
  const submitted = apps.filter((a) => stageIndex(a.peakStage) >= stageIndex("Submitted")).length;
  const interviewed = apps.filter((a) => stageIndex(a.peakStage) >= stageIndex("Interviewing")).length;
  return {
    active: active.length,
    conversion: submitted === 0 ? 0 : Math.round((interviewed / submitted) * 100),
    submitted,
    interviewed,
    avgAts: active.length === 0 ? 0 : Math.round(active.reduce((n, a) => n + a.ats, 0) / active.length),
    verifiedAtoms: atoms.filter((a) => a.verified).length,
    totalAtoms: atoms.length,
  };
}

export function skillDemand(apps: Application[], skills: Skill[]) {
  const total = apps.length;
  return skills
    .map((s) => {
      const requested = apps.filter((a) => a.skills.includes(s.name)).length;
      return { name: s.name, requested, share: total === 0 ? 0 : requested / total, proficiency: s.proficiency };
    })
    .filter((s) => s.requested > 0)
    .sort((a, b) => b.requested - a.requested || a.proficiency - b.proficiency);
}

export function feedbackThemes(feedback: Feedback[]) {
  const map = new Map<string, { theme: string; count: number; sources: string[] }>();
  for (const f of feedback) {
    for (const tag of f.tags) {
      const entry = map.get(tag) ?? { theme: tag, count: 0, sources: [] };
      entry.count += 1;
      if (!entry.sources.includes(f.source)) entry.sources.push(f.source);
      map.set(tag, entry);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

/* ---------- Small helpers ---------- */

export function bumpVersion(version: string): string {
  const m = /^v(\d+)\.(\d+)$/.exec(version);
  if (!m) return version;
  return `v${m[1] ?? "1"}.${Number(m[2] ?? "0") + 1}`;
}

export function extractVariables(body: string): string[] {
  return [...new Set(body.match(/\{\{\s*[a-z_]+\s*\}\}/g) ?? [])];
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formats "2026-12-14" (optionally with a time) without touching time zones. */
export function fmtDate(value: string): string {
  const [y, m, d] = value.slice(0, 10).split("-");
  const month = MONTHS[Number(m) - 1];
  if (!y || !month || !d) return value;
  return `${month} ${Number(d)}, ${y}`;
}

export function fmtK(amount: number): string {
  return `$${Math.round(amount / 1000)}k`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function stamp(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function daysUntil(date: string, now: Date): number {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

export function nextId(prefix: string, ids: string[], width: number): string {
  const max = ids.reduce((n, id) => Math.max(n, Number(id.replace(/\D/g, "")) || 0), 0);
  return `${prefix}-${String(max + 1).padStart(width, "0")}`;
}
