import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  ClipboardCheck,
  FileText,
  Files,
  Home,
  IdCard,
  Mail,
  MessageSquareQuote,
  ScrollText,
  SlidersHorizontal,
  TrendingUp,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type NavPath =
  | "/"
  | "/applications"
  | "/ingest"
  | "/resumes"
  | "/cover-letters"
  | "/audits"
  | "/credentials"
  | "/recommendations"
  | "/linkedin"
  | "/career-development"
  | "/prompts"
  | "/search-preferences"
  | "/feedback";

export type NavTab = { to: NavPath; title: string; icon: LucideIcon };
export type NavSection = {
  key: "home" | "jobs" | "documents" | "toolkit";
  title: string;
  /** Where the top-level link goes. */
  to: NavPath;
  icon: LucideIcon;
  /** Paths without a sub-tab that still belong to this section. */
  also: NavPath[];
  tabs: NavTab[];
};

/** The whole navigation: four top-level sections, two of them with sub-tabs. */
export const NAV: NavSection[] = [
  { key: "home", title: "Home", to: "/", icon: Home, also: [], tabs: [] },
  { key: "jobs", title: "Jobs", to: "/applications", icon: BriefcaseBusiness, also: ["/ingest"], tabs: [] },
  {
    key: "documents",
    title: "Documents",
    to: "/resumes",
    icon: Files,
    also: [],
    tabs: [
      { to: "/resumes", title: "Resumes", icon: FileText },
      { to: "/cover-letters", title: "Cover Letters", icon: Mail },
      { to: "/audits", title: "Audits", icon: ClipboardCheck },
      { to: "/credentials", title: "Credentials", icon: Award },
      { to: "/recommendations", title: "Recommendations", icon: MessageSquareQuote },
    ],
  },
  {
    key: "toolkit",
    title: "Toolkit",
    to: "/linkedin",
    icon: Wrench,
    also: [],
    tabs: [
      { to: "/linkedin", title: "LinkedIn Builder", icon: IdCard },
      { to: "/career-development", title: "Career Development", icon: TrendingUp },
      { to: "/prompts", title: "Prompt Library", icon: ScrollText },
      { to: "/search-preferences", title: "Search Preferences", icon: SlidersHorizontal },
      { to: "/feedback", title: "Feedback", icon: BookOpen },
    ],
  },
];

export function sectionFor(pathname: string): NavSection | undefined {
  return NAV.find((s) => s.to === pathname || s.also.some((p) => p === pathname) || s.tabs.some((t) => t.to === pathname));
}



