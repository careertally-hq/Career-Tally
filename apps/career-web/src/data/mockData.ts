/**
 * MOCK DATA — the only file in the app that holds sample content.
 *
 * Everything here is invented demo data. `src/lib/career/store.ts` loads these
 * exports into the in-memory store, and the Add Job form reads SAMPLE_POSTING.
 * To go live, replace these exports with API responses of the same shapes
 * (types in `src/lib/career/types.ts`); no view imports sample data directly
 * except the resume sheet (PROFILE) and the Add Job form (SAMPLE_POSTING).
 */
import type {
  Activity,
  Application,
  CoverLetter,
  Credential,
  EvidenceAtom,
  Feedback,
  LinkedInKey,
  LinkedInSection,
  Prompt,
  Recommendation,
  Resume,
  RoadmapItem,
  Skill,
  Snippet,
  StudyItem,
  WeekActivity,
  WorkMode,
} from "@/lib/career/types";

/** Sample persona. Every name, company and figure in this file is invented demo data. */
export const PROFILE = {
  name: "Morgan Reyes",
  title: "Senior Implementation & Technical Project Manager — Payments & Financial Services",
  location: "Charlotte, NC",
  email: "morgan.reyes@example.com",
  phone: "(704) 555-0142",
  LinkedIn: "LinkedIn.com/in/morgan-reyes-pmp",
  experience: [
    {
      company: "Stonebridge Payment Solutions",
      role: "Senior Implementation Manager",
      dates: "2021 – Present",
      bullets: [
        "Lead enterprise merchant and bank-partner implementations across ACH, wire and card rails.",
        "Own delivery governance, executive steering updates and go-live readiness for a 9-person pod.",
      ],
    },
    {
      company: "Halden Financial Technologies",
      role: "Technical Project Manager",
      dates: "2017 – 2021",
      bullets: [
        "Delivered core banking and payments API integrations for regional bank clients.",
        "Ran UAT, cutover and hypercare for treasury services onboarding programs.",
      ],
    },
    {
      company: "First Carolina Community Bank",
      role: "Project Coordinator, Deposit Operations",
      dates: "2014 – 2017",
      bullets: ["Coordinated ACH operations projects and Nacha rules compliance updates."],
    },
  ],
  education: "B.S. Information Systems — University of North Carolina at Charlotte",
};

export const SKILLS: Skill[] = [
  { name: "Stakeholder Management", keywords: ["stakeholder", "cross-functional", "executive sponsor"], proficiency: 5 },
  { name: "Client Onboarding", keywords: ["onboarding", "implementation", "go-live", "go live"], proficiency: 5 },
  { name: "API Integration", keywords: ["api", "rest", "webhook", "integration"], proficiency: 4 },
  { name: "ACH / Wire", keywords: ["ach", "wire", "nacha"], proficiency: 5 },
  { name: "ISO 20022", keywords: ["iso 20022", "iso20022", "swift mx", "pacs."], proficiency: 3 },
  { name: "Real-Time Payments", keywords: ["real-time payments", "rtp", "fednow", "instant payments"], proficiency: 2 },
  { name: "Card Processing", keywords: ["card", "issuer", "acquirer", "interchange"], proficiency: 3 },
  { name: "PCI DSS", keywords: ["pci"], proficiency: 3 },
  { name: "Risk & Compliance", keywords: ["kyc", "aml", "compliance", "regulatory", "audit"], proficiency: 4 },
  { name: "Agile / Scrum", keywords: ["agile", "scrum", "sprint", "kanban"], proficiency: 4 },
  { name: "Jira", keywords: ["jira", "confluence"], proficiency: 5 },
  { name: "SQL", keywords: ["sql", "data analysis", "query"], proficiency: 3 },
  { name: "UAT & Testing", keywords: ["uat", "user acceptance", "test plan", "certification testing"], proficiency: 4 },
  { name: "Data Migration", keywords: ["migration", "conversion", "cutover"], proficiency: 4 },
  { name: "Vendor Management", keywords: ["vendor", "third-party", "third party", "partner management"], proficiency: 4 },
  { name: "Budget Management", keywords: ["budget", "p&l", "forecast", "sow", "statement of work"], proficiency: 3 },
  { name: "Executive Reporting", keywords: ["executive", "steering committee", "status report", "c-level"], proficiency: 4 },
  { name: "Core Banking", keywords: ["core banking", "fis", "fiserv", "jack henry"], proficiency: 4 },
  { name: "Treasury Services", keywords: ["treasury", "cash management", "lockbox"], proficiency: 3 },
  { name: "Cloud (AWS)", keywords: ["aws", "cloud", "azure"], proficiency: 2 },
];

export const ATOMS: EvidenceAtom[] = [
  { id: "EV-001", verified: true, source: "Stonebridge QBR deck, Q4 2025", skills: ["Client Onboarding", "Stakeholder Management"], text: "Led 14 enterprise merchant implementations to go-live in 2025, 13 of them on or ahead of the contracted date." },
  { id: "EV-002", verified: true, source: "Stonebridge delivery dashboard export", skills: ["Client Onboarding", "Executive Reporting"], text: "Cut average implementation cycle time from 97 to 68 days by introducing a gated readiness checklist." },
  { id: "EV-003", verified: true, source: "Halden project closeout report", skills: ["API Integration", "Core Banking"], text: "Delivered 6 core banking API integrations (FIS and Jack Henry) for regional bank clients between 2018 and 2021." },
  { id: "EV-004", verified: true, source: "Stonebridge program charter", skills: ["ACH / Wire", "Data Migration"], text: "Managed migration of 212 originators to a new ACH origination platform with zero missed settlement windows." },
  { id: "EV-005", verified: true, source: "Halden UAT sign-off records", skills: ["UAT & Testing", "Treasury Services"], text: "Authored and ran UAT plans covering 340 test cases for treasury services onboarding, signed off by client operations leads." },
  { id: "EV-006", verified: true, source: "Performance review 2024", skills: ["Stakeholder Management", "Executive Reporting"], text: "Chaired a biweekly steering committee with client CFO and CIO sponsors across three concurrent programs." },
  { id: "EV-007", verified: true, source: "Stonebridge finance summary", skills: ["Budget Management", "Vendor Management"], text: "Owned a $2.4M annual implementation budget and three vendor statements of work, closing the year 4% under forecast." },
  { id: "EV-008", verified: true, source: "PMI certificate record", skills: ["Agile / Scrum", "Jira"], text: "Ran Scrum ceremonies and Jira delivery boards for a 9-person cross-functional implementation pod." },
  { id: "EV-009", verified: true, source: "Compliance attestation log", skills: ["Risk & Compliance"], text: "Coordinated KYC/AML control evidence for 3 annual partner-bank audits with no repeat findings." },
  { id: "EV-010", verified: true, source: "Halden project closeout report", skills: ["Data Migration", "Core Banking"], text: "Planned and executed a weekend core conversion cutover for a $1.8B-asset bank client with a tested rollback plan." },
  { id: "EV-011", verified: true, source: "Stonebridge SOW archive", skills: ["PCI DSS", "Card Processing"], text: "Managed PCI DSS scope reduction workstream for a card-acceptance rollout across 48 merchant locations." },
  { id: "EV-012", verified: true, source: "Client reference letter (D. Okafor)", skills: ["Stakeholder Management", "Client Onboarding"], text: "Recovered an at-risk enterprise onboarding by re-baselining scope with the client's executive sponsor in two weeks." },
  { id: "EV-013", verified: true, source: "SQL report repository", skills: ["SQL"], text: "Built SQL reconciliation queries used by operations to validate daily ACH file totals during hypercare." },
  { id: "EV-014", verified: true, source: "Stonebridge enablement wiki", skills: ["Client Onboarding", "Vendor Management"], text: "Wrote the implementation playbook adopted by 4 delivery pods and 2 channel partners." },
  { id: "EV-015", verified: true, source: "ISO 20022 workshop notes", skills: ["ISO 20022", "ACH / Wire"], text: "Led requirements mapping for wire message migration from legacy formats to ISO 20022 pacs.008 for one bank partner." },
  { id: "EV-016", verified: true, source: "Halden release notes", skills: ["API Integration", "UAT & Testing"], text: "Coordinated certification testing for 11 webhook and REST endpoints with client engineering teams." },
  { id: "EV-017", verified: true, source: "Performance review 2023", skills: ["Executive Reporting"], text: "Introduced a one-page program health report now used in monthly reviews with the Chief Operating Officer." },
  { id: "EV-018", verified: true, source: "Stonebridge team roster", skills: ["Stakeholder Management", "Agile / Scrum"], text: "Mentored 3 associate project managers, two of whom were promoted within 18 months." },
  { id: "EV-019", verified: false, source: "Self-reported — needs source", skills: ["Real-Time Payments"], text: "Supported discovery for a FedNow receive-only pilot with one credit union client." },
  { id: "EV-020", verified: false, source: "Self-reported — needs source", skills: ["Cloud (AWS)"], text: "Worked with platform engineering on an AWS environment migration for the onboarding portal." },
  { id: "EV-021", verified: false, source: "Self-reported — metric unconfirmed", skills: ["Client Onboarding"], text: "Improved client satisfaction scores after go-live (figure not yet confirmed with CX team)." },
  { id: "EV-022", verified: false, source: "Self-reported — needs source", skills: ["Card Processing"], text: "Assisted an issuer-processing partner during a BIN migration." },
  { id: "EV-023", verified: false, source: "Draft — awaiting manager confirmation", skills: ["Budget Management"], text: "Contributed to pricing inputs for two enterprise renewals." },
  { id: "EV-024", verified: false, source: "Self-reported — needs source", skills: ["Treasury Services", "Real-Time Payments"], text: "Scoped RTP send capability for a treasury management client." },
];

const gateAll = { resume: true, cover: true, metrics: true };
const gateNone = { resume: false, cover: false, metrics: false };

export const APPLICATIONS: Application[] = [
  {
    id: "APP-1041", company: "Northgate Payments", role: "Senior Implementation Manager, Enterprise", mode: "Remote", location: "Remote (US)", travel: 15,
    salaryMin: 150000, salaryMax: 175000, stage: "Interviewing", peakStage: "Interviewing", ats: 91, dateIngested: "2026-11-18",
    url: "https://careers.northgatepayments.example/jobs/sr-implementation-manager",
    jdNotes: "Enterprise merchant onboarding, executive stakeholder management, API integration oversight. Panel interview scheduled with VP Delivery.",
    skills: ["Client Onboarding", "Stakeholder Management", "API Integration", "Executive Reporting", "Jira", "ACH / Wire"],
    gate: gateAll, resumeId: "RES-001", coverId: "CL-001", followUpDue: "2026-12-22",
    timeline: [
      { at: "2026-11-18 09:12", text: "Job ingested" },
      { at: "2026-11-19 16:40", text: "Resume v3.2 compiled — ATS 91" },
      { at: "2026-11-20 10:05", text: "Human approval gate passed (3/3)" },
      { at: "2026-11-20 10:21", text: "Submitted by user" },
      { at: "2026-12-04 14:00", text: "Recruiter screen completed" },
      { at: "2026-12-16 11:30", text: "Hiring manager interview completed" },
    ],
  },
  {
    id: "APP-1042", company: "Meridian Ledger", role: "Technical Project Manager, Core Banking Integrations", mode: "Hybrid", location: "Charlotte, NC", travel: 10,
    salaryMin: 140000, salaryMax: 165000, stage: "Human Review", peakStage: "Human Review", ats: 88, dateIngested: "2026-12-12",
    url: "https://meridianledger.example/careers/tpm-core-banking",
    jdNotes: "FIS/Jack Henry integrations, cutover planning, UAT ownership. Wants proof of conversion weekend experience.",
    skills: ["Core Banking", "API Integration", "Data Migration", "UAT & Testing", "Agile / Scrum", "Vendor Management"],
    gate: { resume: true, cover: false, metrics: false }, resumeId: "RES-002", coverId: "CL-002", followUpDue: null,
    timeline: [
      { at: "2026-12-12 08:47", text: "Job ingested" },
      { at: "2026-12-14 13:20", text: "Resume v2.4 compiled — ATS 88" },
      { at: "2026-12-15 09:02", text: "Cover letter drafted" },
      { at: "2026-12-15 09:30", text: "Moved to Human Review" },
    ],
  },
  {
    id: "APP-1043", company: "Finlytic", role: "Sr. Technical Program Manager, Merchant Onboarding", mode: "Remote", location: "Remote (US)", travel: 5,
    salaryMin: 160000, salaryMax: 190000, stage: "Submitted", peakStage: "Submitted", ats: 86, dateIngested: "2026-12-02",
    url: "https://finlytic.example/jobs/tpm-merchant-onboarding",
    jdNotes: "Program-level ownership of merchant onboarding funnel, KYC handoffs, SQL-literate reporting.",
    skills: ["Client Onboarding", "Risk & Compliance", "SQL", "Stakeholder Management", "Agile / Scrum", "PCI DSS"],
    gate: gateAll, resumeId: "RES-001", coverId: null, followUpDue: "2026-12-23",
    timeline: [
      { at: "2026-12-02 10:15", text: "Job ingested" },
      { at: "2026-12-05 15:48", text: "Human approval gate passed (3/3)" },
      { at: "2026-12-05 16:02", text: "Submitted by user" },
    ],
  },
  {
    id: "APP-1044", company: "Clearhaven Bank", role: "Implementation Project Manager, Treasury Services", mode: "Onsite", location: "Columbus, OH", travel: 20,
    salaryMin: 125000, salaryMax: 145000, stage: "Tailoring", peakStage: "Tailoring", ats: 79, dateIngested: "2026-12-16",
    url: "https://clearhavenbank.example/careers/ipm-treasury",
    jdNotes: "Treasury onboarding for commercial clients; lockbox and cash management products. Relocation not offered.",
    skills: ["Treasury Services", "Client Onboarding", "UAT & Testing", "ACH / Wire", "Risk & Compliance"],
    gate: gateNone, resumeId: null, coverId: null, followUpDue: null,
    timeline: [
      { at: "2026-12-16 11:05", text: "Job ingested" },
      { at: "2026-12-17 09:40", text: "Application packet generation started" },
    ],
  },
  {
    id: "APP-1045", company: "Paylane Systems", role: "Senior Solutions Delivery Manager", mode: "Hybrid", location: "Atlanta, GA", travel: 25,
    salaryMin: 145000, salaryMax: 170000, stage: "Offer", peakStage: "Offer", ats: 93, dateIngested: "2026-10-27",
    url: "https://paylane.example/jobs/sr-solutions-delivery-manager",
    jdNotes: "Verbal offer received Dec 17. Written offer expected; compare against Northgate timeline.",
    skills: ["Client Onboarding", "Stakeholder Management", "Budget Management", "Vendor Management", "Executive Reporting", "Card Processing"],
    gate: gateAll, resumeId: "RES-003", coverId: "CL-003", followUpDue: null,
    timeline: [
      { at: "2026-10-27 08:30", text: "Job ingested" },
      { at: "2026-10-29 17:10", text: "Submitted by user" },
      { at: "2026-11-12 13:00", text: "Panel interview completed" },
      { at: "2026-12-17 15:45", text: "Verbal offer logged" },
    ],
  },
  {
    id: "APP-1046", company: "Quorum Card Services", role: "Technical Project Manager, Issuer Processing", mode: "Remote", location: "Remote (US)", travel: 10,
    salaryMin: 135000, salaryMax: 155000, stage: "Ingested", peakStage: "Ingested", ats: 74, dateIngested: "2026-12-19",
    url: "https://quorumcards.example/careers/tpm-issuer-processing",
    jdNotes: "Issuer processing migrations, PCI scope, card network certification. Card depth is a known gap.",
    skills: ["Card Processing", "PCI DSS", "Data Migration", "UAT & Testing", "Vendor Management"],
    gate: gateNone, resumeId: null, coverId: null, followUpDue: null,
    timeline: [{ at: "2026-12-19 18:22", text: "Job ingested" }],
  },
  {
    id: "APP-1047", company: "Brightwater CU Services", role: "Implementation Lead, Digital Banking", mode: "Hybrid", location: "Denver, CO", travel: 30,
    salaryMin: 115000, salaryMax: 135000, stage: "Archived", peakStage: "Submitted", ats: 68, dateIngested: "2026-10-09",
    url: "https://brightwatercus.example/jobs/implementation-lead",
    jdNotes: "Archived: compensation below floor and travel above preference. Recruiter feedback logged.",
    skills: ["Client Onboarding", "Core Banking", "Real-Time Payments", "Cloud (AWS)"],
    gate: gateAll, resumeId: null, coverId: null, followUpDue: null,
    timeline: [
      { at: "2026-10-09 09:00", text: "Job ingested" },
      { at: "2026-10-13 10:30", text: "Submitted by user" },
      { at: "2026-11-03 12:15", text: "Archived by user — below salary floor" },
    ],
  },
  {
    id: "APP-1048", company: "Tessera Pay", role: "Senior Implementation Manager, ISO 20022 Migration", mode: "Remote", location: "Remote (US)", travel: 10,
    salaryMin: 155000, salaryMax: 180000, stage: "Human Review", peakStage: "Human Review", ats: 90, dateIngested: "2026-12-10",
    url: "https://tesserapay.example/careers/sim-iso20022",
    jdNotes: "Wire migration to ISO 20022 for bank partners. All three audits complete — awaiting final submit review.",
    skills: ["ISO 20022", "ACH / Wire", "Data Migration", "Stakeholder Management", "Client Onboarding", "Executive Reporting"],
    gate: gateAll, resumeId: "RES-004", coverId: "CL-004", followUpDue: null,
    timeline: [
      { at: "2026-12-10 07:55", text: "Job ingested" },
      { at: "2026-12-13 14:12", text: "Resume v1.3 compiled — ATS 90" },
      { at: "2026-12-18 16:05", text: "Recruiter gate and hiring manager gate passed" },
      { at: "2026-12-19 09:10", text: "Metrics verified against evidence ledger" },
    ],
  },
  {
    id: "APP-1049", company: "Arcfield Financial Technologies", role: "Program Manager, Real-Time Payments", mode: "Hybrid", location: "New York, NY", travel: 15,
    salaryMin: 165000, salaryMax: 195000, stage: "Interviewing", peakStage: "Interviewing", ats: 84, dateIngested: "2026-11-24",
    url: "https://arcfield.example/jobs/pm-real-time-payments",
    jdNotes: "RTP and FedNow program delivery. Recruiter flagged thin instant-payments evidence — see feedback log.",
    skills: ["Real-Time Payments", "ACH / Wire", "Stakeholder Management", "Risk & Compliance", "API Integration", "Agile / Scrum"],
    gate: gateAll, resumeId: "RES-001", coverId: null, followUpDue: null,
    timeline: [
      { at: "2026-11-24 12:40", text: "Job ingested" },
      { at: "2026-11-26 09:18", text: "Submitted by user" },
      { at: "2026-12-11 10:00", text: "Recruiter screen completed" },
    ],
  },
];

export const RESUMES: Resume[] = [
  {
    id: "RES-001", version: "v3.2", appId: "APP-1041", role: "Senior Implementation Manager, Enterprise", company: "Northgate Payments", ats: 91, printAudit: "Pass", updatedAt: "2026-11-19 16:40",
    summary: "Senior implementation leader with 12 years in payments and banking delivery. Takes enterprise merchants and bank partners from signed contract to stable go-live across ACH, wire and card rails.",
    skills: ["Client Onboarding", "Stakeholder Management", "API Integration", "ACH / Wire", "Executive Reporting", "Jira"],
    highlights: ["EV-001", "EV-002", "EV-006", "EV-012", "EV-016"],
  },
  {
    id: "RES-002", version: "v2.4", appId: "APP-1042", role: "Technical Project Manager, Core Banking Integrations", company: "Meridian Ledger", ats: 88, printAudit: "Needs Trim", updatedAt: "2026-12-14 13:20",
    summary: "Technical project manager specializing in core banking integrations, conversion cutovers and client UAT for regional bank programs.",
    skills: ["Core Banking", "API Integration", "Data Migration", "UAT & Testing", "Agile / Scrum", "Vendor Management"],
    highlights: ["EV-003", "EV-010", "EV-005", "EV-016", "EV-004", "EV-008", "EV-007"],
  },
  {
    id: "RES-003", version: "v2.0", appId: "APP-1045", role: "Senior Solutions Delivery Manager", company: "Paylane Systems", ats: 93, printAudit: "Pass", updatedAt: "2026-10-28 11:15",
    summary: "Delivery manager who pairs commercial ownership with hands-on implementation governance for enterprise payments clients.",
    skills: ["Client Onboarding", "Budget Management", "Vendor Management", "Executive Reporting", "Stakeholder Management", "Card Processing"],
    highlights: ["EV-007", "EV-001", "EV-014", "EV-017", "EV-011"],
  },
  {
    id: "RES-004", version: "v1.3", appId: "APP-1048", role: "Senior Implementation Manager, ISO 20022 Migration", company: "Tessera Pay", ats: 90, printAudit: "Pass", updatedAt: "2026-12-13 14:12",
    summary: "Implementation manager with wire and ACH migration experience, including ISO 20022 requirements mapping for a bank partner.",
    skills: ["ISO 20022", "ACH / Wire", "Data Migration", "Stakeholder Management", "Client Onboarding", "Executive Reporting"],
    highlights: ["EV-015", "EV-004", "EV-010", "EV-006", "EV-002"],
  },
];

export const COVER_LETTERS: CoverLetter[] = [
  {
    id: "CL-001", appId: "APP-1041", role: "Senior Implementation Manager, Enterprise", company: "Northgate Payments", recruiterGate: 92, managerGate: 88, tones: ["Confident", "Concise"], updatedAt: "2026-11-19 17:05",
    body: "Dear Northgate Payments hiring team,\n\nEnterprise merchants judge a payments partner by the first ninety days. In 2025 I led 14 enterprise merchant implementations to go-live, 13 of them on or ahead of the contracted date, and cut our average cycle time from 97 to 68 days with a gated readiness checklist.\n\nYour posting emphasizes executive stakeholder management alongside API integration oversight. I chair a biweekly steering committee with client CFO and CIO sponsors across three concurrent programs, and I have coordinated certification testing for 11 webhook and REST endpoints with client engineering teams.\n\nI would welcome the chance to discuss how that delivery discipline fits Northgate's enterprise roadmap.\n\nSincerely,\nMorgan Reyes",
  },
  {
    id: "CL-002", appId: "APP-1042", role: "Technical Project Manager, Core Banking Integrations", company: "Meridian Ledger", recruiterGate: 84, managerGate: 71, tones: ["Technical", "Direct"], updatedAt: "2026-12-15 09:02",
    body: "Dear Meridian Ledger team,\n\nCore conversions succeed or fail on the cutover weekend. I planned and executed a weekend core conversion cutover for a $1.8B-asset bank client with a tested rollback plan, and delivered 6 core banking API integrations across FIS and Jack Henry between 2018 and 2021.\n\nFor your integrations practice I would bring the same structure: UAT plans written with client operations leads, certification testing coordinated endpoint by endpoint, and a clear go/no-go checklist.\n\nI am based in Charlotte and comfortable with the hybrid schedule described.\n\nBest regards,\nMorgan Reyes",
  },
  {
    id: "CL-003", appId: "APP-1045", role: "Senior Solutions Delivery Manager", company: "Paylane Systems", recruiterGate: 95, managerGate: 91, tones: ["Commercial", "Warm"], updatedAt: "2026-10-28 11:42",
    body: "Dear Paylane Systems hiring team,\n\nDelivery managers earn trust when the budget and the go-live date both hold. I own a $2.4M annual implementation budget and three vendor statements of work, and closed last year 4% under forecast while leading 14 enterprise implementations.\n\nI also wrote the implementation playbook now used by four delivery pods and two channel partners, which is the kind of repeatable practice your posting describes.\n\nThank you for your consideration.\n\nSincerely,\nMorgan Reyes",
  },
  {
    id: "CL-004", appId: "APP-1048", role: "Senior Implementation Manager, ISO 20022 Migration", company: "Tessera Pay", recruiterGate: 90, managerGate: 87, tones: ["Precise", "Concise"], updatedAt: "2026-12-18 15:50",
    body: "Dear Tessera Pay team,\n\nISO 20022 migrations are requirements problems before they are technology problems. I led requirements mapping for wire message migration from legacy formats to ISO 20022 pacs.008 for one bank partner, and managed the migration of 212 originators to a new ACH origination platform with zero missed settlement windows.\n\nI would bring that migration discipline, and steady executive communication, to your bank partner program.\n\nRegards,\nMorgan Reyes",
  },
];

export const CREDENTIALS: Credential[] = [
  { id: "CRD-01", type: "Certification", title: "Project Management Professional (PMP)", issuer: "Project Management Institute", code: "PMP-2947715", completed: "2019-06-14", hours: 35, status: "Verified" },
  { id: "CRD-02", type: "Certification", title: "Certified ScrumMaster (CSM)", issuer: "Scrum Alliance", code: "CSM-001184302", completed: "2021-03-22", hours: 16, status: "Verified" },
  { id: "CRD-03", type: "Continuing Education", title: "ISO 20022 for Payments Professionals", issuer: "Payments Education Forum", code: "PEF-ISO-204", completed: "2026-09-30", hours: 12, status: "Pending" },
  { id: "CRD-04", type: "Diploma", title: "B.S. Information Systems", issuer: "University of North Carolina at Charlotte", code: "BSIS-2014", completed: "2014-05-10", hours: 0, status: "Verified" },
];

export const RECOMMENDATIONS: Recommendation[] = [
  {
    id: "LOR-01", name: "Danielle Okafor", title: "VP, Treasury Operations", organization: "Lakemont Regional Bank", relationship: "Client executive sponsor (2022–2024)", date: "2025-02-11",
    body: "I worked with Morgan as executive sponsor on our treasury platform onboarding. When the program fell behind, Morgan re-baselined scope with my team in two weeks and we went live without a single missed settlement window. Morgan communicates with executives plainly and never overstated progress.",
  },
  {
    id: "LOR-02", name: "Rafael Mendes", title: "Director of Implementation", organization: "Stonebridge Payment Solutions", relationship: "Direct manager (2021–2025)", date: "2025-08-04",
    body: "Morgan is the implementation manager I assign to our most complex enterprise clients. The readiness checklist Morgan introduced is now standard across our pods. Morgan is equally comfortable in a steering committee and in a cutover war room.",
  },
];

export const SNIPPETS: Snippet[] = [
  { id: "SN-01", recId: "LOR-01", competency: "Client Delivery", text: "Morgan re-baselined scope with my team in two weeks and we went live without a single missed settlement window." },
  { id: "SN-02", recId: "LOR-01", competency: "Executive Presence", text: "Morgan communicates with executives plainly and never overstated progress." },
  { id: "SN-03", recId: "LOR-02", competency: "Technical Migration", text: "Morgan is equally comfortable in a steering committee and in a cutover war room." },
  { id: "SN-04", recId: "LOR-02", competency: "Client Delivery", text: "Morgan is the implementation manager I assign to our most complex enterprise clients." },
];

export const FEEDBACK: Feedback[] = [
  { id: "FB-01", source: "Recruiter", appId: "APP-1049", stage: "Interviewing", sentiment: "Critical", tags: ["Highlight enterprise scale earlier", "Thin instant-payments evidence"], date: "2026-12-11", convertedGoal: false, convertedRule: false, notes: "Recruiter said the first third of the resume reads mid-market. Lead with enterprise client count. Also asked for concrete RTP/FedNow delivery examples." },
  { id: "FB-02", source: "Hiring Manager", appId: "APP-1041", stage: "Interviewing", sentiment: "Positive", tags: ["Strong steering committee stories", "Stronger executive summary"], date: "2026-12-16", convertedGoal: false, convertedRule: false, notes: "Liked the steering committee examples. Suggested the summary state the scale of programs in the first sentence." },
  { id: "FB-03", source: "Mock Interview", appId: null, stage: "Interviewing", sentiment: "Neutral", tags: ["Stronger executive summary", "Highlight enterprise scale earlier"], date: "2026-12-08", convertedGoal: false, convertedRule: false, notes: "Coach noted answers took 40 seconds to reach the result. Open with the outcome, then the context." },
  { id: "FB-04", source: "Recruiter", appId: "APP-1047", stage: "Submitted", sentiment: "Neutral", tags: ["Compensation mismatch"], date: "2026-11-03", convertedGoal: false, convertedRule: false, notes: "Range tops out at $135k and role expects 30% travel. Agreed to withdraw." },
];

export const PROMPTS: Prompt[] = [
  {
    id: "PR-01", name: "Onyx Resume Compiler", category: "Resume Compiler", version: "v2.1", updatedAt: "2026-12-14 13:02",
    rules: [
      { if: "metric not in evidence ledger", then: "omit the claim", this: "flag as gap for human review" },
      { if: "resume exceeds one page", then: "trim lowest-weight bullets", this: "set print audit to Needs Trim" },
    ],
    body: "You compile a single-column Onyx resume for the role described in {{jd_text}}.\nUse only statements found in {{evidence_atoms}} where verified = true.\nNever invent, round up, or extrapolate a metric.\nOrder bullets by requirement weight from {{requirements}}.\nReturn the draft for human review. Do not submit.",
  },
  {
    id: "PR-02", name: "JD Requirement Parser", category: "Resume Compiler", version: "v1.4", updatedAt: "2026-12-02 09:44",
    rules: [{ if: "requirement appears 3+ times", then: "weight = high", this: "surface first in alignment preview" }],
    body: "Extract the requirements from {{jd_text}}.\nFor each requirement return a skill name, a weight from 1 to 3, and the quoted source phrase.\nMatch each requirement against {{evidence_atoms}} and label it verified, unverified or gap.",
  },
  {
    id: "PR-03", name: "Evidence-Led Cover Letter", category: "Cover Letter Writer", version: "v3.0", updatedAt: "2026-12-15 08:51",
    rules: [
      { if: "company value named in JD", then: "mirror it once", this: "tie to a verified atom" },
      { if: "letter exceeds 280 words", then: "cut the weakest paragraph", this: "keep the opening claim" },
    ],
    body: "Write a cover letter for {{role_title}} at {{company}} using {{jd_text}}.\nOpen with one verified result from {{evidence_atoms}}.\nTone: {{tone}}. Maximum 280 words.\nEvery number must match the evidence ledger exactly.",
  },
  {
    id: "PR-04", name: "Recruiter 30-Second Scan", category: "Recruiter Audit Gate", version: "v2.2", updatedAt: "2026-12-18 15:58",
    rules: [{ if: "score < 80", then: "block submit", this: "return top 3 fixes to the user" }],
    body: "Act as a recruiter screening {{document}} against {{jd_text}} in 30 seconds.\nScore 0-100 on keyword match, title alignment and clarity of the top third.\nList anything you could not verify in {{evidence_atoms}}.",
  },
  {
    id: "PR-05", name: "Hiring Manager Depth Review", category: "Hiring Manager Audit Gate", version: "v1.8", updatedAt: "2026-12-18 16:01",
    rules: [{ if: "claim lacks scope or scale", then: "request evidence", this: "hold at Human Review" }],
    body: "Act as the hiring manager for {{role_title}}.\nReview {{document}} for depth, credibility and relevance to {{jd_text}}.\nScore 0-100 and name the one claim you would probe in an interview.",
  },
  {
    id: "PR-06", name: "LinkedIn Section Optimizer", category: "LinkedIn Optimizer", version: "v1.2", updatedAt: "2026-11-30 10:20",
    rules: [{ if: "section over character limit", then: "shorten", this: "keep target keywords" }],
    body: "Rewrite the LinkedIn {{section}} using {{evidence_atoms}}.\nCover the keywords in {{target_keywords}} naturally.\nStay under {{char_limit}} characters. First person, no buzzwords.",
  },
  {
    id: "PR-07", name: "4-Stage Onyx Resume Compiler & Audit", category: "Resume Compiler", version: "v1.0", updatedAt: "2026-12-24 13:35",
    rules: [
      { if: "any metric or claim lacks verified = true in evidence ledger", then: "tag [UNVERIFIED] in Stage 1 and flag Critical in Stage 2", this: "remove or rewrite without inventing numbers in Stage 3" },
      { if: "resume exceeds one page in Onyx print layout", then: "flag Critical in Stage 2", this: "trim lowest-weight bullets and mark Print Audit = Needs Trim" },
      { if: "Stage 4 has any FAIL row", then: "set verdict to FAIL (Requires Iteration)", this: "hold application at Human Review" },
    ],
    body: "Execute a 4-stage synthesis, hostile review, rewrite, and audit pipeline for a single-column Onyx resume. Do NOT skip or merge stages.\nINPUT: {{jd_text}} | Verified atoms: {{evidence_atoms}} | Weights: {{requirements}}\nCONSTRAINTS: {{constraints}}\n\n### Stage 1: Initial Draft & Baseline Map (Lead Researcher)\nDraft bullet points mapped strictly to verified evidence atoms and JD weights. Tag anything lacking hard source evidence with [UNVERIFIED].\n\n### Stage 2: Adversarial Review & Flaw Extraction (Hostile Peer Reviewer)\nAttack Stage 1 relentlessly. Group flaws into: 1. Critical (invented/unsupported metrics, missed must-have skills, >1 page), 2. Moderate (weak verbs, buzzwords, vague scope), 3. Missing (high-value angles or edge cases ignored).\n\n### Stage 3: Revision & Refinement (Senior Editor)\nOutput ONLY the clean, rewritten single-page Onyx resume incorporating every Stage 2 fix. No commentary on what changed.\n\n### Stage 4: Final Audit Gate (QA / Compliance Auditor)\nReturn a Pass/Fail Markdown table covering every Critical flaw from Stage 2, every Non-Negotiable Constraint, and an Overall Verdict: PASS (Ready to Use) or FAIL (Requires Iteration) with a 1-line rationale. Hold for Human Gate approval; do not submit.",
  },
  {
    id: "PR-08", name: "4-Stage Cover Letter & Audit", category: "Cover Letter Writer", version: "v1.0", updatedAt: "2026-12-24 13:35",
    rules: [
      { if: "opening line uses generic filler or unverified numbers", then: "flag Critical in Stage 2", this: "lead with one exact verified outcome from {{evidence_atoms}}" },
      { if: "letter exceeds 280 words", then: "flag Moderate in Stage 2", this: "cut the weakest paragraph while keeping the core proof" },
      { if: "Stage 4 verdict is FAIL", then: "block Human Gate readiness", this: "surface exact failing constraints in Audits" },
    ],
    body: "Execute a 4-stage drafting, hostile review, rewrite, and audit pipeline for a cover letter targeting {{role_title}} at {{company}}. Do NOT skip or merge stages.\nINPUT: {{jd_text}} | Verified atoms: {{evidence_atoms}} | Tone: {{tone}}\nCONSTRAINTS: {{constraints}}\n\n### Stage 1: Initial Draft & Baseline Map (Lead Researcher)\nDraft a concise cover letter anchored in verified evidence atoms and the company's stated priorities. Tag any assumption or unsupported claim with [UNVERIFIED].\n\n### Stage 2: Adversarial Review & Flaw Extraction (Hostile Peer Reviewer)\nAttack Stage 1 relentlessly. Group flaws into: 1. Critical (unsupported metrics, tone mismatch, missed JD requirement), 2. Moderate (generic phrasing, weak opener, bloat >280 words), 3. Missing (missed company context or hiring-manager hook).\n\n### Stage 3: Revision & Refinement (Senior Editor)\nOutput ONLY the crisp rewritten cover letter (max 280 words, zero filler, zero AI clichés) applying every Stage 2 fix.\n\n### Stage 4: Final Audit Gate (QA / Compliance Auditor)\nReturn a Pass/Fail Markdown table verifying every Stage 2 Critical flaw, every Non-Negotiable Constraint, and Overall Verdict: PASS (Ready to Use) or FAIL (Requires Iteration). Hold for Human Gate approval.",
  },
  {
    id: "PR-09", name: "4-Stage Research & Compliance Audit", category: "Hiring Manager Audit Gate", version: "v1.0", updatedAt: "2026-12-24 13:35",
    rules: [
      { if: "claim lacks cited evidence or source artifact", then: "tag [UNVERIFIED] in Stage 1", this: "fail Stage 4 until verified or removed" },
      { if: "tradeoffs or edge cases are omitted", then: "flag under Moderate or Missing in Stage 2", this: "add concise tradeoff notes in Stage 3" },
    ],
    body: "Execute a 4-stage research synthesis, revision, and audit pipeline in a single response. Do NOT skip stages, combine stages, or reference the final result early. Output each stage under its exact heading.\nINPUT / TOPIC: {{topic}}\nTARGET GOAL: {{target_goal}}\nNON-NEGOTIABLE CONSTRAINTS: {{constraints}}\n\n### Stage 1: Initial Draft & Baseline Map (Lead Researcher)\nSynthesize core findings, mechanisms, and recommendations strictly from verified facts and {{evidence_atoms}}. Tag any assumption or gap lacking hard evidence with [UNVERIFIED].\n\n### Stage 2: Adversarial Review & Flaw Extraction (Hostile Peer Reviewer)\nAttack Stage 1 relentlessly. Group flaws into: 1. Critical (factual gaps, logical leaps, violated constraints), 2. Moderate (unclear phrasing, missing tradeoffs, weak justification), 3. Missing (high-value angles or edge cases ignored).\n\n### Stage 3: Revision & Refinement (Senior Editor)\nProduce the completely rewritten deliverable incorporating every Stage 2 fix. Cut filler, sharpen phrasing, and structure for rapid scanning. Do NOT explain what you changed.\n\n### Stage 4: Final Audit Gate (QA / Compliance Auditor)\nRun a strict Pass/Fail check on Stage 3 using a Markdown table covering every Critical flaw from Stage 2, every Non-Negotiable Constraint, and Overall Verdict: PASS (Ready to Use) or FAIL (Requires Iteration) with a 1-line rationale.",
  },
];

export const STUDY: StudyItem[] = [
  {
    id: "ST-01", title: "Accredited ACH Professional (AAP)", issuer: "Nacha", examDate: "2027-03-15",
    milestones: [
      { label: "Nacha Operating Rules — read-through", done: true },
      { label: "Drill deck 1: ODFI/RDFI warranties (120 cards)", done: true },
      { label: "Drill deck 2: Returns & NOCs (90 cards)", done: true },
      { label: "Drill deck 3: Risk management & audit", done: false },
      { label: "Practice exam 1 at 80%+", done: false },
      { label: "Practice exam 2 at 85%+", done: false },
    ],
  },
  {
    id: "ST-02", title: "ISO 20022 for Payments Professionals", issuer: "Payments Education Forum", examDate: null,
    milestones: [
      { label: "Modules 1–4 complete", done: true },
      { label: "pacs.008 / pacs.009 mapping drills", done: true },
      { label: "Final assessment submitted", done: true },
      { label: "Certificate verified in vault", done: false },
    ],
  },
  {
    id: "ST-03", title: "FedNow & RTP Fundamentals", issuer: "Self-study", examDate: null,
    milestones: [
      { label: "FedNow service overview notes", done: true },
      { label: "RTP message flow recall drill", done: false },
      { label: "Write one verified evidence atom from pilot work", done: false },
    ],
  },
];

export const ROADMAP: RoadmapItem[] = [
  { id: "RM-01", quarter: "Q4 2026", title: "Verify three unverified evidence atoms with source documents", status: "In Progress", source: null },
  { id: "RM-02", quarter: "Q4 2026", title: "Complete ISO 20022 continuing education", status: "Done", source: null },
  { id: "RM-03", quarter: "Q1 2027", title: "Sit the AAP exam", status: "Planned", source: null },
  { id: "RM-04", quarter: "Q1 2027", title: "Shadow an instant-payments delivery to build RTP evidence", status: "Planned", source: null },
  { id: "RM-05", quarter: "Q2 2027", title: "Publish a cutover readiness checklist article on LinkedIn", status: "Planned", source: null },
];

export const LinkedIn: Record<LinkedInKey, LinkedInSection> = {
  headline: {
    label: "Headline", limit: 220,
    current: "Project Manager at Stonebridge Payment Solutions",
    draft: "Senior Implementation Manager | Enterprise Payments Onboarding | ACH, Wire & ISO 20022 Migration | PMP",
    keywords: ["Implementation", "Payments", "ACH", "ISO 20022", "PMP", "Onboarding"],
  },
  about: {
    label: "About Section", limit: 2600,
    current: "Experienced project manager with a passion for payments and a proven track record of delivering results in fast-paced environments.",
    draft: "I take enterprise merchants and bank partners from signed contract to stable go-live.\n\nIn 2025 I led 14 enterprise merchant implementations, 13 on or ahead of the contracted date, and cut average implementation cycle time from 97 to 68 days with a gated readiness checklist.\n\nMy work sits across ACH, wire and card rails: migrating 212 originators to a new ACH origination platform with zero missed settlement windows, and mapping wire messages to ISO 20022 for a bank partner.\n\nI chair steering committees with client CFO and CIO sponsors and keep reporting to one honest page.",
    keywords: ["Implementation", "Enterprise", "ACH", "ISO 20022", "Stakeholder", "Go-live", "Core Banking", "API"],
  },
  experience: {
    label: "Experience Bullets", limit: 2000,
    current: "• Managed multiple client projects\n• Worked with stakeholders to deliver on time\n• Responsible for testing and go-live",
    draft: "• Led 14 enterprise merchant implementations to go-live in 2025, 13 on or ahead of the contracted date\n• Cut average implementation cycle time from 97 to 68 days with a gated readiness checklist\n• Owned a $2.4M implementation budget and three vendor statements of work, closing 4% under forecast\n• Chaired a biweekly steering committee with client CFO and CIO sponsors",
    keywords: ["Enterprise", "Implementation", "Budget", "Vendor", "Steering committee", "UAT", "Migration"],
  },
};

export const ACTIVITY: Activity[] = [
  { id: "ACT-12", at: "2026-12-19 18:22", kind: "ingest", text: "Ingested Quorum Card Services — Technical Project Manager, Issuer Processing" },
  { id: "ACT-11", at: "2026-12-19 09:10", kind: "gate", text: "Metrics Verified passed for Tessera Pay (APP-1048)" },
  { id: "ACT-10", at: "2026-12-18 16:05", kind: "gate", text: "Recruiter gate 90 and hiring manager gate 87 on CL-004" },
  { id: "ACT-09", at: "2026-12-17 15:45", kind: "move", text: "Paylane Systems moved to Offer" },
  { id: "ACT-08", at: "2026-12-16 17:20", kind: "feedback", text: "Hiring manager feedback logged for Northgate Payments" },
  { id: "ACT-07", at: "2026-12-15 09:02", kind: "compile", text: "Cover letter CL-002 compiled for Meridian Ledger" },
  { id: "ACT-06", at: "2026-12-14 13:20", kind: "compile", text: "Resume RES-002 v2.4 compiled — print audit: Needs Trim" },
  { id: "ACT-05", at: "2026-12-13 14:12", kind: "compile", text: "Resume RES-004 v1.3 compiled — ATS 90" },
  { id: "ACT-04", at: "2026-12-11 12:30", kind: "feedback", text: "Recruiter feedback logged for Arcfield Financial Technologies" },
];

export const WEEKLY: WeekActivity[] = [
  { week: "Nov 02", applications: 1, documents: 2, feedback: 1 },
  { week: "Nov 09", applications: 0, documents: 1, feedback: 0 },
  { week: "Nov 16", applications: 2, documents: 3, feedback: 0 },
  { week: "Nov 23", applications: 1, documents: 2, feedback: 0 },
  { week: "Nov 30", applications: 1, documents: 1, feedback: 0 },
  { week: "Dec 07", applications: 2, documents: 4, feedback: 2 },
  { week: "Dec 14", applications: 2, documents: 3, feedback: 1 },
  { week: "This week", applications: 0, documents: 0, feedback: 0 },
];

/** The posting that "Load sample posting" fills into the Add Job form. */
export const SAMPLE_POSTING = {
  url: "https://careers.harborlinepay.example/jobs/senior-implementation-manager",
  company: "Harborline Pay",
  role: "Senior Implementation Manager, Bank Partnerships",
  salaryMin: "150000",
  salaryMax: "178000",
  mode: "Remote" as WorkMode,
  location: "Remote (US)",
  travel: "15",
  jd: `Harborline Pay is hiring a Senior Implementation Manager to lead bank partner onboarding from contract signature through go-live.

What you will do
- Own end-to-end implementation plans for enterprise bank partners, including ACH and wire origination.
- Run stakeholder management across client executives, product and engineering; chair the steering committee.
- Coordinate API integration and certification testing, and lead UAT with client operations teams.
- Plan data migration and cutover weekends with a tested rollback plan.
- Support our FedNow and RTP instant payments rollout.
- Report program health to executive leadership and manage vendor statements of work.

What you bring
- 8+ years in payments implementation or technical project management.
- Working knowledge of ISO 20022 and core banking platforms (FIS, Fiserv, Jack Henry).
- Agile delivery experience with Jira. Experience operating in AWS environments is a plus.
- Familiarity with KYC/AML compliance requirements.`,
};



