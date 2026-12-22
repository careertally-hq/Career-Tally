# Handoff: Career Tally prototype → `apps/career-web`

Source: this repository (interactive prototype). Target: existing React 19 + Vite 8 + Tailwind CSS v4 app `apps/career-web`, backed by the separate REST API `career-api`.

The prototype has **no backend, no sign-in and no persistence**. All data is an in-memory Zustand store seeded with invented sample data; it resets on reload. Everything below is what the code actually does today; anything proposed for the port is marked **Proposed**.

Porting notes that apply everywhere:

- The prototype runs on TanStack Start (SSR) with file-based TanStack Router. `apps/career-web` is a Vite SPA, so drop `src/server.ts`, `src/start.ts`, `src/router.tsx`, `src/routeTree.gen.ts`, the `head()` blocks and `@lovable.dev/vite-tanstack-config`. Paths, search params and components carry over unchanged in meaning.
- There is no `index.css` and no `tailwind.config.*`: Tailwind v4 is configured entirely in `src/styles.css` (reproduced in full in section 1).
- Path alias `@/` → `src/`.
- TypeScript is strict with `noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature` and `exactOptionalPropertyTypes`.

## 0. Package Contents

`career-tally-lovable-export.zip` unpacks to one folder, `career-tally-lovable-export/`, holding the complete frontend source. It is self-contained: install, then build or run.

```sh
bun install          # or: npm install (then delete bun.lock)
bun run dev          # local dev server
bun run build        # production build
bun run test         # 11 rule and routing tests
```

Verified before packaging, from a fresh copy of exactly these files with a clean install: production build with zero errors, strict typecheck clean, all tests passing.

Left out on purpose: `node_modules/`, build output (`dist/`, `.output/`), caches, `.git/`, `.env` files (the project has none), editor/agent metadata, and lockfiles for any tool other than Bun. There is no backend, Supabase config, API key or secret anywhere in the project, so there was nothing of that kind to strip.

### 0.1 File tree

```text
.gitignore
.prettierignore
.prettierrc
HANDOFF_TO_CAREER_WEB.md             this document
README.md                            how to install, run and build the package
bun.lock                             lockfile for Bun, the one package manager used
bunfig.toml                          Bun install settings
components.json                      shadcn/ui settings
eslint.config.js                     lint rules
package.json                         only the packages the app uses (section 5)
tsconfig.json                        strict TypeScript, `@/` alias
vite.config.ts                       Vite config (TanStack Start preset; prototype-only)
vitest.config.ts                     test runner config
public/favicon.svg                   logo used as the tab icon
public/robots.txt
src/components/app-shell.tsx         top bar, sub-tabs, mobile menu, search, System Status drawer
src/components/brand-mark.tsx        logo (inline SVG)
src/components/nav.ts                navigation definition
src/components/telemetry.tsx         Pill, StageBadge, ScoreBadge, PageHeader, Panel, StatTile, Meter
src/components/ui/button.tsx
src/components/ui/chart.tsx
src/components/ui/checkbox.tsx
src/components/ui/command.tsx
src/components/ui/dialog.tsx
src/components/ui/dropdown-menu.tsx
src/components/ui/input.tsx
src/components/ui/label.tsx
src/components/ui/select.tsx
src/components/ui/sheet.tsx
src/components/ui/sonner.tsx
src/components/ui/table.tsx
src/components/ui/tabs.tsx
src/components/ui/textarea.tsx
src/components/ui/toggle-group.tsx
src/components/ui/toggle.tsx
src/data/mockData.ts                 THE ONLY sample-data file; swap for API calls
src/lib/career/files.ts              copy / download helpers
src/lib/career/head.ts               page titles (prototype-only)
src/lib/career/logic.ts              pure rules: approval gate, JD alignment, KPIs
src/lib/career/search.ts             URL search-param helpers
src/lib/career/store.ts              in-memory store + actions (replace with API layer)
src/lib/career/types.ts              every entity type
src/lib/error-capture.ts             host plumbing (prototype-only)
src/lib/error-page.ts                host plumbing (prototype-only)
src/lib/lovable-error-reporting.ts   host plumbing (prototype-only)
src/lib/utils.ts                     `cn()`
src/routeTree.gen.ts                 generated route table (prototype-only)
src/router.tsx                       router setup (prototype-only)
src/routes/README.md
src/routes/__root.tsx                HTML shell, font links, theme script, 404 and error screens
src/routes/applications.tsx          Jobs `/applications` (board, table, job drawer)
src/routes/audits.tsx                Audits
src/routes/career-development.tsx    Career Development
src/routes/cover-letters.tsx         Cover Letters (+ editor pop-up)
src/routes/credentials.tsx           Credentials (+ add pop-up)
src/routes/feedback.tsx              Feedback
src/routes/index.tsx                 Home `/`
src/routes/ingest.tsx                Add Job `/ingest`
src/routes/linkedin.tsx              LinkedIn Builder
src/routes/prompts.tsx               Prompt Library (+ inspector pop-up)
src/routes/recommendations.tsx       Recommendations (+ letter pop-up)
src/routes/resumes.tsx               Resumes (+ preview pop-up, print sheet)
src/server.ts                        SSR entry (prototype-only)
src/start.ts                         SSR entry (prototype-only)
src/styles.css                       ALL design tokens: dark + light palette, fonts, radii, print rules
src/test/app-routing.test.tsx        routing smoke test
src/test/career-logic.test.ts        tests for the rules
src/test/setup.ts
```

### 0.2 Where things live

- **Sample data:** `src/data/mockData.ts` only. It is read by `src/lib/career/store.ts` (which loads it into the store), by `src/routes/resumes.tsx` (`PROFILE`, printed on the resume sheet) and by `src/routes/ingest.tsx` (`SAMPLE_POSTING`, the "Load sample posting" button). No other file contains sample content.
- **Theme (dark + light):** `src/styles.css` only.
- **Fonts:** not bundled as files. Inter, Plus Jakarta Sans and JetBrains Mono load from Google Fonts through three `<link>` tags in `src/routes/__root.tsx` (section 1.2). To self-host instead, install `@fontsource-variable/inter`, `@fontsource-variable/plus-jakarta-sans` and `@fontsource-variable/jetbrains-mono` and import them in the entry file; the family names in `styles.css` stay the same.
- **Logo and icons:** the logo is inline SVG in `src/components/brand-mark.tsx` plus `public/favicon.svg`. Every other icon comes from `lucide-react`. There are no image files.
- **Hooks:** there is no `src/hooks/` folder; the only custom hook is the store hook `useCareer`.

---

## 1. Design Tokens & Styling

Look: "Obsidian Telemetry" — dark-first, hairline borders, Plus Jakarta Sans for headings, Inter for UI, JetBrains Mono for metrics, IDs, badges and captions. Colours follow the uploaded brand kit's `theme/theme.css`: emerald = primary/action and passed/approved, amber = accent and needs review, rose = gap/blocked.

### 1.1 Theme switching

- Dark is the default: `<html class="dark">` is rendered by the shell.
- Variant: `@custom-variant dark (&:is(.dark *));`
- Light mode removes the `dark` class. The choice is stored in `localStorage["ct-theme"]` (`"dark"` | `"light"`).
- An inline script in `<head>` applies a saved light preference before first paint:
  `try{if(localStorage.getItem('ct-theme')==='light')document.documentElement.classList.remove('dark')}catch(e){}`
  In a Vite SPA put this in `index.html` before the bundle.
- The toggle lives in the System Status drawer (`ThemeToggle` in `src/components/app-shell.tsx`).

### 1.2 Fonts

Loaded with `<link>` tags (never `@import url()`):

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" />
```

- `--font-sans`: `"Inter", ui-sans-serif, system-ui, sans-serif` (body, `font-feature-settings: "cv11", "ss01"`)
- `--font-heading`: `"Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, sans-serif` (applied to `h1`–`h4` in `@layer base` with `letter-spacing: -0.01em; word-spacing: 0.08em` because the face has narrow spaces, and to the header wordmark via `font-heading`)
- `--font-mono`: `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace`

### 1.3 Color palette

Token values are authored in oklch; hex is the sRGB conversion, rounded. The oklch values are copied from the brand kit's `theme.css`, whose rounding makes the converted hex differ slightly from the kit's nominal hex (for example `--primary` renders `#00BE7D`, nominal `#10B981`).

| Token | Dark (default) | Light | Role |
| --- | --- | --- | --- |
| `--background` | `#080D16` · `oklch(0.16 0.02 260)` | `#FFFFFF` · `oklch(1 0 0)` | Page canvas |
| `--foreground` | `#EDF3F8` · `oklch(0.96 0.01 248)` | `#0F182B` · `oklch(0.21 0.04 265)` | Primary text |
| `--card` | `#131922` · `oklch(0.21 0.02 260)` | `#F6F9FB` · `oklch(0.98 0.004 248)` | Cards, panels, popovers |
| `--card-foreground` | `#EDF3F8` · `oklch(0.96 0.01 248)` | `#0F182B` · `oklch(0.21 0.04 265)` | Text on cards |
| `--primary` | `#00BE7D` · `oklch(0.70 0.17 162)` | `#007C50` · `oklch(0.51 0.13 163)` | Primary buttons, active icons, links, focus ring (brand emerald) |
| `--primary-foreground` | `#080D16` · `oklch(0.16 0.02 260)` | `#FFFFFF` · `oklch(1 0 0)` | Text on primary |
| `--secondary` | `#1B222E` · `oklch(0.25 0.025 260)` | `#EEF2F6` · `oklch(0.96 0.007 248)` | Secondary buttons, hover and active-nav fill, menu highlight |
| `--secondary-foreground` | `#EDF3F8` · `oklch(0.96 0.01 248)` | `#0F182B` · `oklch(0.21 0.04 265)` | Text on secondary |
| `--muted` | `#1B222E` · `oklch(0.25 0.025 260)` | `#EEF2F6` · `oklch(0.96 0.007 248)` | Muted fills, meter track |
| `--muted-foreground` | `#96A3B5` · `oklch(0.71 0.03 257)` | `#47566C` · `oklch(0.45 0.04 257)` | Secondary text, captions |
| `--accent` | `#F89D00` · `oklch(0.77 0.17 70)` | `#AF5500` · `oklch(0.55 0.15 58)` | Brand highlight (amber); not a hover fill |
| `--accent-foreground` | `#080D16` · `oklch(0.16 0.02 260)` | `#FFFFFF` · `oklch(1 0 0)` | Text on accent |
| `--destructive` | `#F04162` · `oklch(0.64 0.21 15)` | `#D60C46` · `oklch(0.56 0.22 16)` | Gaps, blocked, errors |
| `--destructive-foreground` | `#080D16` · `oklch(0.16 0.02 260)` | `#FFFAFB` · `oklch(0.99 0.005 16)` | Text on destructive |
| `--success` | `#00BE7D` · `oklch(0.70 0.17 162)` | `#007F51` · `oklch(0.52 0.13 162)` | Passed, approved, Human Gate |
| `--success-foreground` | `#080D16` · `oklch(0.16 0.02 260)` | `#F9FDFB` · `oklch(0.99 0.005 162)` | Text on success |
| `--warning` | `#F89D00` · `oklch(0.77 0.17 70)` | `#B36300` · `oklch(0.58 0.14 62)` | Needs review |
| `--warning-foreground` | `#080D16` · `oklch(0.16 0.02 260)` | `#FEFBF8` · `oklch(0.99 0.005 70)` | Text on warning |
| `--border` | `#202938` · `oklch(0.28 0.03 260)` | `#E0E5EB` · `oklch(0.92 0.01 255)` | 1px hairlines |
| `--input` | `#202938` · `oklch(0.28 0.03 260)` | `#E0E5EB` · `oklch(0.92 0.01 255)` | Input borders |
| `--ring` | `#00BE7D` · `oklch(0.70 0.17 162)` | `#007C50` · `oklch(0.51 0.13 163)` | Focus ring |
| `--chart-1` | `#10B981` · `oklch(0.696 0.149 162.5)` | `#047857` · `oklch(0.508 0.105 165.6)` | Chart series 1 |
| `--chart-2` | `#38BDF8` · `oklch(0.754 0.139 232.7)` | `#0284C7` · `oklch(0.588 0.139 242.0)` | Chart series 2 |
| `--chart-3` | `#F59E09` · `oklch(0.769 0.165 70.1)` | `#B45307` · `oklch(0.555 0.146 49.0)` | Chart series 3 |
| `--chart-4` | `#94A3B8` · `oklch(0.711 0.035 256.8)` | `#475569` · `oklch(0.446 0.037 257.3)` | Chart series 4 |
| `--chart-5` | `#FB7185` · `oklch(0.719 0.169 13.4)` | `#BE113C` · `oklch(0.514 0.198 16.9)` | Chart series 5 |
| `--paper` | — (same as light) | `#FFFFFF` · `oklch(1 0 0)` | Printable resume sheet |
| `--paper-foreground` | — (same as light) | `#12161F` · `oklch(0.2 0.02 265)` | Resume text |
| `--paper-muted` | — (same as light) | `#505561` · `oklch(0.45 0.02 265)` | Resume secondary text |
| `--paper-border` | — (same as light) | `#CED1D8` · `oklch(0.86 0.01 265)` | Resume rules |

Not themed (same in both modes): `--radius: 0.5rem`. `--popover` / `--popover-foreground` alias `--card` / `--card-foreground`. The `--paper-*` tokens are defined only in `:root` and colour the printable resume sheet, which is always white.

Tinted status surfaces are always built from a token plus opacity, never a separate colour: `border-{token}/30 bg-{token}/10 text-{token}` (see `Pill`, `StatTile`, the Human Gate pill).

### 1.4 Typography scale (as used)

| Use | Classes |
| --- | --- |
| Page title (`h1`) | `text-2xl font-semibold tracking-tight` |
| KPI value | `font-mono text-3xl font-semibold tracking-tight`; unit `text-lg text-muted-foreground` |
| Panel title (`h2`) | `text-sm font-semibold` |
| Table header (`TableHead` in `src/components/ui/table.tsx`) | `font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-muted-foreground whitespace-nowrap` |
| Wordmark | `text-[15px] font-semibold tracking-tight` |
| Body / table / nav | `text-sm` (nav and tabs `font-medium`) |
| Secondary text, captions | `text-xs text-muted-foreground` |
| Telemetry caption (`telemetry-label` utility) | mono, `0.6875rem` (11px), `letter-spacing: 0.08em`, uppercase, muted |
| Badge (`Pill`) | `font-mono text-[11px] font-medium uppercase leading-4 tracking-wide` |
| IDs (`APP-1041`) | `font-mono text-xs` or `text-[11px]` |
| Keyboard hint | `font-mono text-[10px]` |

### 1.5 Radii

`--radius: 0.5rem`, mapped as: `rounded-sm` = 4px (badges), `rounded-md` = 6px (buttons, inputs, nav links, icon chips), `rounded-lg` = 8px (cards, panels, tables), `rounded-xl` = 12px, `rounded-2xl` = 16px, `rounded-3xl` = 20px, `rounded-4xl` = 24px, `rounded-full` (Human Gate pill, meters, dots).

### 1.6 Shadows and depth

No custom shadow tokens; Tailwind v4 defaults only.

- Cards, panels, KPI tiles, table wrappers: `rounded-lg border bg-card shadow-sm`.
- Primary button: `shadow`; outline/secondary buttons: `shadow-sm`.
- Drawers and dialogs: `shadow-lg` (shadcn defaults) over a dimmed overlay.
- Header: no shadow; `border-b bg-background/90 backdrop-blur-sm`.
- Depth in dark mode comes mostly from the surface steps `--background` → `--card` → `--secondary` plus the 1px `--border`.

### 1.7 Spacing rules (same in dark and light)

Tailwind's default 4px scale, no custom spacing tokens.

| Where | Rule |
| --- | --- |
| Page frame (header, sub-tabs, main) | `mx-auto w-full max-w-[1440px]`, side padding `px-4` → `sm:px-6` → `lg:px-10` |
| Main area | `py-6`, `lg:py-8` |
| Header bar | `h-14` (56px), items `gap-2`, `sm:gap-3` |
| Page header block | `mb-6`, title/actions `gap-4` |
| Grids of cards, panels, KPI tiles | `gap-4`; stacked sections `space-y-4` |
| Card / panel body | `p-4`; list panels `p-0` with rows `divide-y`; compact bars (filters) `p-3` |
| Inside a card | groups `gap-3`, inline items `gap-2`, icon + label `gap-1.5`, label over value `space-y-1` |
| Dialogs | `p-6`, `gap-4`, width `max-w-lg` by default; `sm:max-w-xl` (letter), `sm:max-w-2xl` (cover letter editor, prompt inspector), `sm:max-w-3xl` (resume preview); tall ones `max-h-[92vh] overflow-y-auto` |
| Drawers | `p-6`; job drawer `w-full sm:max-w-xl`, System Status `w-[90%] sm:max-w-md`, mobile menu `w-[85%] sm:max-w-xs` with `p-0` |
| Empty state box | `p-10` |
| Meter | `h-1.5`, full width |
| Control heights | buttons `h-9` (`sm` `h-8`), inputs and selects `h-9` |

### 1.8 Full stylesheet (`src/styles.css`)

```css
/*
 * Tailwind v4 entry: config lives here, with no tailwind.config.js or PostCSS plugin.
 * - Keep every @import in this top block, above @theme and the rest of the file. Install an
 *   npm package before @importing its CSS. Never @import a remote URL (web fonts, CDN CSS): the
 *   build resolves @import from the filesystem. Load those with a <link> in the head() of
 *   src/routes/__root.tsx and name the family in a --font-* token in @theme inline below.
 */
@import "tailwindcss" source(none);
@source "../src";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

/*
 * Design system definition.
 *
 * The design lives in this file: oklch color tokens on the shadcn variables
 * (--background, --foreground, --primary, --secondary, --muted, --accent, ...) plus
 * new tokens as needed, font tokens, and custom styles and animations.
 * --popover colours dropdown, select, menu and popover panels and follows --card;
 * --secondary colours their highlighted item; --accent is the brand amber highlight.
 *
 * The @theme inline block maps CSS custom properties to Tailwind utility
 * classes (e.g. --color-primary -> bg-primary, text-primary).
 *
 * The :root and .dark blocks define the actual color values using oklch.
 * All colors MUST use oklch format.
 *
 * To add a new semantic color:
 * 1. Add the variable to :root (light value) and .dark (dark value)
 * 2. Register it in @theme inline as --color-<name>: var(--<name>)
 */

@theme inline {
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --radius-2xl: calc(var(--radius) + 8px);
  --radius-3xl: calc(var(--radius) + 12px);
  --radius-4xl: calc(var(--radius) + 16px);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-ring-offset-background: var(--background);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-paper: var(--paper);
  --color-paper-foreground: var(--paper-foreground);
  --color-paper-muted: var(--paper-muted);
  --color-paper-border: var(--paper-border);
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-heading: "Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
}

:root {
  --radius: 0.5rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.21 0.04 265);
  --card: oklch(0.98 0.004 248);
  --card-foreground: oklch(0.21 0.04 265);
  --popover: var(--card);
  --popover-foreground: var(--card-foreground);
  --primary: oklch(0.51 0.13 163);
  --primary-foreground: oklch(1 0 0);
  --secondary: oklch(0.96 0.007 248);
  --secondary-foreground: oklch(0.21 0.04 265);
  --muted: oklch(0.96 0.007 248);
  --muted-foreground: oklch(0.45 0.04 257);
  --accent: oklch(0.55 0.15 58);
  --accent-foreground: oklch(1 0 0);
  --destructive: oklch(0.56 0.22 16);
  --destructive-foreground: oklch(0.99 0.005 16);
  --success: oklch(0.52 0.13 162);
  --success-foreground: oklch(0.99 0.005 162);
  --warning: oklch(0.58 0.14 62);
  --warning-foreground: oklch(0.99 0.005 70);
  --border: oklch(0.92 0.01 255);
  --input: oklch(0.92 0.01 255);
  --ring: oklch(0.51 0.13 163);
  --chart-1: oklch(0.508 0.105 165.6);
  --chart-2: oklch(0.588 0.139 242.0);
  --chart-3: oklch(0.555 0.146 49.0);
  --chart-4: oklch(0.446 0.037 257.3);
  --chart-5: oklch(0.514 0.198 16.9);
  --paper: oklch(1 0 0);
  --paper-foreground: oklch(0.2 0.02 265);
  --paper-muted: oklch(0.45 0.02 265);
  --paper-border: oklch(0.86 0.01 265);
}

/* Obsidian Telemetry: the default look. */
.dark {
  color-scheme: dark;
  --background: oklch(0.16 0.02 260);
  --foreground: oklch(0.96 0.01 248);
  --card: oklch(0.21 0.02 260);
  --card-foreground: oklch(0.96 0.01 248);
  --popover: var(--card);
  --popover-foreground: var(--card-foreground);
  --primary: oklch(0.70 0.17 162);
  --primary-foreground: oklch(0.16 0.02 260);
  --secondary: oklch(0.25 0.025 260);
  --secondary-foreground: oklch(0.96 0.01 248);
  --muted: oklch(0.25 0.025 260);
  --muted-foreground: oklch(0.71 0.03 257);
  --accent: oklch(0.77 0.17 70);
  --accent-foreground: oklch(0.16 0.02 260);
  --destructive: oklch(0.64 0.21 15);
  --destructive-foreground: oklch(0.16 0.02 260);
  --success: oklch(0.70 0.17 162);
  --success-foreground: oklch(0.16 0.02 260);
  --warning: oklch(0.77 0.17 70);
  --warning-foreground: oklch(0.16 0.02 260);
  --border: oklch(0.28 0.03 260);
  --input: oklch(0.28 0.03 260);
  --ring: oklch(0.70 0.17 162);
  --chart-1: oklch(0.696 0.149 162.5);
  --chart-2: oklch(0.754 0.139 232.7);
  --chart-3: oklch(0.769 0.165 70.1);
  --chart-4: oklch(0.711 0.035 256.8);
  --chart-5: oklch(0.719 0.169 13.4);
}

@layer base {
  * {
    border-color: var(--color-border);
  }

  body {
    background-color: var(--color-background);
    color: var(--color-foreground);
    font-family: var(--font-sans);
    font-feature-settings: "cv11", "ss01";
  }

  h1,
  h2,
  h3,
  h4 {
    font-family: var(--font-heading);
    letter-spacing: -0.01em;
    word-spacing: 0.08em;
  }
}

/* Small uppercase mono label used for telemetry captions. */
@utility telemetry-label {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-muted-foreground);
}

/* Print: only the resume sheet mounted on <body> is printed. */
.print-only {
  display: none;
}

@media print {
  @page {
    size: Letter;
    margin: 14mm;
  }
  html,
  body {
    background: white !important;
  }
  body > *:not(.print-only) {
    display: none !important;
  }
  .print-only {
    display: block;
    print-color-adjust: exact;
  }
}
```

Vite SPA note: `@import "tailwindcss" source(none); @source "../src";` limits class scanning to `src/`; adjust the `@source` path to the target app.

### 1.9 Brand assets

- Logo: `src/components/brand-mark.tsx`, an inline 24×24 SVG of the split monogram from the uploaded brand kit. It is themed with tokens: C arc `stroke-success` (2.6 stroke width), T `fill-foreground`, tick `fill-warning`.
- Favicon: `public/favicon.svg` (the kit's dark squircle variant).
- **Colour decision (settled):** the prototype now uses the brand kit's palette: `--primary`/`--ring` emerald (`#10B981` dark, `#047857` light), `--accent` amber (`#F59E0B` dark, `#B45309` light), kit surfaces, borders and chart series, Plus Jakarta Sans headings. Differences from the kit's `theme.css` to be aware of: (1) hover, active-nav and menu-highlight fills use `--secondary` (`bg-secondary`, `text-secondary-foreground`) in every component including the shadcn primitives, because the kit's `--accent` is a solid amber; (2) the prototype adds `--success` (same value as `--primary` in dark), `--warning` (same value as `--accent` in dark) and the `--paper-*` tokens, which the kit does not define; (3) chart colours are the kit's hex values converted to oklch; (4) the kit's `--sidebar-*` and `--status-*` tokens and `.status-badge-*` classes are not used here, stages are drawn with `StageBadge`.

---

## 2. Layout Shell & Top Navigation

File: `src/components/app-shell.tsx` (`AppShell`), navigation data in `src/components/nav.ts`.

### 2.1 Structure

```text
div.flex.min-h-screen.flex-col.bg-background
├─ header  sticky top-0 z-30 border-b bg-background/90 backdrop-blur-sm
│  └─ div  FRAME + flex h-14 items-center gap-2 sm:gap-3
│     ├─ Menu button            (lg:hidden)  ghost icon, opens MobileMenu
│     ├─ Logo link "/"          BrandMark size-7 + "Career Tally"
│     ├─ nav[aria-label=Primary] (hidden lg:flex, ml-4 gap-1)  Home · Jobs · Documents · Toolkit
│     └─ div  ml-auto flex min-w-0 flex-1 justify-end gap-2
│        ├─ GlobalSearch trigger
│        ├─ Human Gate pill     (hidden sm:inline-flex) → SystemStatus drawer
│        ├─ + Add Job           Button size=sm, Link to /ingest
│        └─ Sign Out            Button outline size=sm (hidden lg:inline-flex)
├─ SubTabs  (only on Documents and Toolkit routes)
│  └─ div.border-b.bg-card/40 > nav  FRAME + flex gap-1 overflow-x-auto
├─ main  FRAME + flex-1 py-6 lg:py-8
├─ MobileMenu   (Sheet side=left)
├─ SystemStatus (Sheet side=right)
└─ Toaster position=bottom-right
```

`FRAME = "mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10"` — header, sub-tabs and content share the same edges. Header height is 56px (`h-14`).

### 2.2 Navigation data (`NAV` in `src/components/nav.ts`)

| Section | Link target | Icon (lucide) | Also active on | Sub-tabs (path, icon) |
| --- | --- | --- | --- | --- |
| Home | `/` | `Home` | — | — |
| Jobs | `/applications` | `BriefcaseBusiness` | `/ingest` | — |
| Documents | `/resumes` | `Files` | — | Resumes `/resumes` `FileText` · Cover Letters `/cover-letters` `Mail` · Audits `/audits` `ClipboardCheck` · Credentials `/credentials` `Award` · Recommendations `/recommendations` `MessageSquareQuote` |
| Toolkit | `/linkedin` | `Wrench` | — | LinkedIn Builder `/linkedin` `Linkedin` · Career Development `/career-development` `TrendingUp` · Prompt Library `/prompts` `ScrollText` · Feedback `/feedback` `BookOpen` |

`sectionFor(pathname)` returns the section owning a path; the header, sub-tab bar, mobile menu and search "Views" group all read `NAV`.

### 2.3 States

| Element | Base | Hover | Active (`aria-current="page"`) |
| --- | --- | --- | --- |
| Top-level link | `h-9 rounded-md px-3 text-sm font-medium text-muted-foreground`, icon `size-4` | `bg-secondary/60 text-foreground` | `bg-secondary text-foreground`, icon `text-primary` |
| Sub-tab | `-mb-px border-b-2 border-transparent px-3 py-3 text-sm font-medium text-muted-foreground`, icon `size-4` | `border-border text-foreground` | `border-primary text-foreground`, icon `text-primary` |
| Search trigger | `h-9 rounded-md border bg-card text-muted-foreground` | `bg-secondary text-foreground` | opens command dialog |
| Human Gate pill | `h-9 rounded-full border border-success/30 bg-success/10 px-3 text-xs font-medium text-success`, dot `size-2 rounded-full bg-success` | `bg-success/20` | — |
| + Add Job | `Button` default variant, `size="sm"` (`bg-primary text-primary-foreground`) | `bg-primary/90` | — |
| Sign Out | `Button variant="outline" size="sm"`, `LogOut` icon | `bg-secondary` | — |
| Mobile menu section | `rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground` | `bg-secondary/60 text-foreground` | `bg-secondary text-foreground`, icon `text-primary` |
| Mobile menu sub-link | `rounded-md px-3 py-2 text-sm text-muted-foreground` | `text-foreground` | `font-medium text-primary` |

Focus: shadcn default `focus-visible:ring-1 ring-ring` on buttons; links use the browser focus ring.

### 2.4 Responsive behaviour

Tailwind default breakpoints: `sm` 640, `md` 768, `lg` 1024, `xl` 1280.

| Width | Header |
| --- | --- |
| < 640 | Menu button · logo + wordmark · search as a 36px icon button · Add Job as icon only. Gate pill and Sign Out are inside the menu. Page padding 16px. |
| 640–1023 | Menu button · logo · search as a text field (flex, max 384px) · gate dot · "+ Add Job" with label. Page padding 24px. |
| 1024–1279 | Menu button hidden; four top-level links shown; gate pill is dot only; Sign Out is icon only. Page padding 40px. |
| ≥ 1280 | Full labels: "Human Gate", "Sign Out", `⌘K` hint in the search field. Content capped at 1440px and centred. |

- Sub-tab bar scrolls horizontally (`overflow-x-auto`, tabs `shrink-0`) on narrow screens; it is not sticky.
- Mobile menu: `Sheet side="left"`, `w-[85%] sm:max-w-xs`, header with logo, the four sections with nested sub-links (left rule `border-l`), footer with "Human Gate: Active" (opens System Status) and "Sign Out". Links close the sheet on click.

### 2.5 Global search

Trigger text and input placeholder: `Search jobs by company or role...`. Opens a `CommandDialog` (cmdk), also on ⌘K / Ctrl+K. Groups: Jobs, Resumes, Cover letters, Prompts, Views. Selecting navigates to the view with a deep-link param (`/applications?app=APP-1041`, `/resumes?open=RES-001`, `/cover-letters?open=CL-001`, `/prompts?open=<id>`). Search is client-side over the store.

### 2.6 System Status drawer

`Sheet side="right"`, `w-[90%] sm:max-w-md`. Sections: Human Gate banner (three required checks as pills), Review queue (count of jobs in Human Review; count with all three checks ticked; "Open review queue" → `/applications?status=Human Review`), Connections (static rows: Workspace data "Sample data", Career API "Not connected", Accounts and sign-in "Not connected"), Appearance (theme toggle). **Proposed:** drive the Career API row from `GET /healthz`.

---

## 3. Complete View / Route Inventory

Shared conventions: every page starts with `PageHeader` (eyebrow, `h1`, description, optional actions). Filters, tabs and the open record live in URL search params read through `pickStrings` and written with `mergeSearch` (`src/lib/career/search.ts`). Section grids use `gap-4`.

| Path | Nav location | File | Search params | Layout | Renders |
| --- | --- | --- | --- | --- | --- |
| `/` | Home | `src/routes/index.tsx` | — | KPI row `grid sm:grid-cols-2 xl:grid-cols-4`; charts row `grid xl:grid-cols-2`; lists row `grid xl:grid-cols-2` | 4 × `StatTile` (Active Jobs, Interview Conversion Rate, Avg. ATS Match Score + `Meter`, Verified Evidence Atoms + `Meter`); `Panel` "Application Pipeline Funnel" (recharts `BarChart` in `ChartContainer`); `Panel` "Weekly Activity Velocity" (recharts `AreaChart`, 3 series, legend); `Panel` "Action Queue" (rows `grid-cols-[minmax(0,1fr)_auto]`, `Pill` + action buttons: Review, Approve & Submit, Mark sent); `Panel` "Recent Telemetry Feed" (activity list with kind icons) |
| `/applications` | Jobs | `src/routes/applications.tsx` | `view` (`table`), `mode`, `status`, `floor`, `since`, `sort` (`<company\|stage\|mode\|salary\|ats\|date>-<asc\|desc>`, default `date-desc`), `app` (open record) | Header action: Board/Table `ToggleGroup`. Filter bar: `grid grid-cols-2 items-end gap-3` on phones, from `sm` `flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3`. Board: horizontal scroll of 7 columns, each `w-64 shrink-0`. Table: `overflow-x-auto rounded-lg border bg-card` | Filters (`Select` Work Mode, `Select` Status, `Select` Salary floor, date `Input`, clear); Board: `DndContext` → `Column` (droppable per stage, lock icon on Submitted) → `Card` (draggable; ID, company, role, `ScoreBadge`, `GatePill` n/3, mode, salary); Table: sortable `SortHead`s, `StageBadge`, `StageSelect` per row; Detail `Sheet` (right): facts `dl grid-cols-2`, stage `Select`, Human Approval Gate with 3 `Checkbox`es, linked resume and cover letter, JD notes, skills pills, timeline |
| `/ingest` | Jobs (via "+ Add Job") | `src/routes/ingest.tsx` | — | `grid xl:grid-cols-2`; form fields `grid sm:grid-cols-2` | `Panel` "Job Posting" (company, role, URL, JD `Textarea`, work mode `Select`, location, travel, salary min/max, "Load sample posting"); `Panel` "Evidence Alignment Preview" (score + `Meter`, per-requirement status rows verified / unverified / gap, "Generate Application Packet" → creates job + resume + cover letter drafts and navigates to `/applications?app=<id>`) |
| `/resumes` | Documents › Resumes | `src/routes/resumes.tsx` | `q`, `audit`, `layout` (`table`), `open` | Header action: Cards/Table `ToggleGroup`. Cards: `grid sm:grid-cols-2 xl:grid-cols-3`. Table: `overflow-x-auto rounded-lg border bg-card` | Search `Input`, print-audit `Select`; resume cards (`ScoreBadge`, `AuditPill`, version, updated); table view; preview `Dialog` with `OnyxSheet` (white printable resume built from `PROFILE` + resume), Duplicate, Print/Download (`window.print()` through `PrintPortal`), link to the job |
| `/cover-letters` | Documents › Cover Letters | `src/routes/cover-letters.tsx` | `q`, `open` | Cards: `grid lg:grid-cols-2`; scores `grid grid-cols-2` | Search `Input` + count; letter cards (two `GateScore` blocks with `Meter`: recruiter, hiring manager; tone pills; word count); editor `Dialog` (`Textarea`, word count, Copy, Download `.txt`, Save) |
| `/audits` | Documents › Audits | `src/routes/audits.tsx` | — | KPI row `grid sm:grid-cols-2 xl:grid-cols-4`; table `min-w-[1040px]` inside `overflow-x-auto` (Jobs table `min-w-[960px]`, Resumes table `min-w-[760px] whitespace-nowrap`, so cells never wrap on phones) | 4 × `StatTile` (Approved Packets, In Review, Not Started, Print Audits to Trim); table per job: Job (link), `StageBadge`, resume `ScoreBadge` + print pill (link), cover letter recruiter/manager `ScoreBadge`s (link), the three human checks, status `Pill`. Read-only; empty-state row when there are no jobs |
| `/credentials` | Documents › Credentials | `src/routes/credentials.tsx` | — | `grid sm:grid-cols-2 xl:grid-cols-3`; card facts `dl grid-cols-2`; form `grid sm:grid-cols-2` | Credential cards (type icon, title, issuer, status `Pill`, code, completed, hours); "Add credential" `Dialog` form (`AddCredential`) |
| `/recommendations` | Documents › Recommendations | `src/routes/recommendations.tsx` | — | `grid xl:grid-cols-2` | `Panel` "Letters on File" (list, facts `dl`, open letter); `Panel` "Reusable Quote Snippets" (competency filter chips, quote cards with Copy); letter `Dialog` |
| `/linkedin` | Toolkit › LinkedIn Builder | `src/routes/linkedin.tsx` | `tab` (`about`, `experience`; default headline) | `Tabs`; inside each `grid xl:grid-cols-2` | Per section: "Current" card and "Evidence-Backed Draft" card (`Textarea`, `CharBar` character meter vs limit, `Coverage` keyword pills), actions "Sync from Evidence Ledger" and "Copy to Clipboard" |
| `/career-development` | Toolkit › Career Development | `src/routes/career-development.tsx` | — | Top `grid xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`; study tracker `grid lg:grid-cols-3` | `Panel` "Skill Gap Matrix" (rows `sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]`; below `sm` two columns with name + status on the first line and the two meters on the second, header row hidden: skill, demand `Meter`, proficiency `Meter`, gap `Pill`); exam countdown; `Panel` "Quarterly Growth Roadmap" (click to cycle status); `Panel` "Certification & Study Tracker" (milestone `Checkbox`es, progress `Meter`) |
| `/prompts` | Toolkit › Prompt Library | `src/routes/prompts.tsx` | `cat`, `open` | Category chips; cards `grid lg:grid-cols-2` | Prompt cards (category `Pill`, version, `RuleTag` IF/THEN/THIS rows); inspector `Dialog` with `Tabs` Inspect (rules, detected `{{variables}}`) / Edit (`Textarea`, Save bumps version), Copy |
| `/feedback` | Toolkit › Feedback | `src/routes/feedback.tsx` | — | `grid xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]`; form `grid sm:grid-cols-2` | `Panel` "Log Feedback" (source, job, stage, sentiment `Select`s, tags, date, notes); `Panel` "Insights Panel" (recurring themes with `Meter`); `Panel` "Feedback Stream" (entries with sentiment `Pill`, link to job, "Convert to goal", "Convert to prompt rule" `DropdownMenu`) |

Root-level screens in `src/routes/__root.tsx`: `NotFoundComponent` (404 with "Go home") and `ErrorComponent` ("This page didn't load", Try again / Go home).

---

## 4. Component Map

### 4.1 App components (`src/components/`)

| Path | Export | Props | Notes |
| --- | --- | --- | --- |
| `app-shell.tsx` | `AppShell` | `children: ReactNode` | The whole shell (section 2). Internal, not exported: `GlobalSearch`, `SubTabs({ section, pathname })`, `MobileMenu({ open, onOpenChange, pathname, onOpenStatus })`, `SystemStatus({ open, onOpenChange })`, `StatusRow({ label, children })`, `ThemeToggle` |
| `nav.ts` | `NAV`, `sectionFor(pathname)`, types `NavPath`, `NavTab`, `NavSection` | — | Single source of navigation |
| `brand-mark.tsx` | `BrandMark` | `className?: string` | Inline SVG logo, default `size-8` |
| `telemetry.tsx` | `Pill` | `tone?: Tone = "muted"`, `className?`, `children` | Mono uppercase badge |
| | `StageBadge` | `stage: Stage` | `Pill` coloured by `STAGE_TONE` |
| | `ScoreBadge` | `score: number`, `label?: string = "ATS"` | ≥85 success, ≥75 warning, else danger; `0` renders "—" muted |
| | `scoreTone(score)` | — | Returns the `Tone` above |
| | `PageHeader` | `eyebrow: string`, `title: string`, `description: string`, `actions?: ReactNode` | Page title block |
| | `Panel` | `title: string`, `meta?: ReactNode`, `action?: ReactNode`, `className?`, `bodyClassName?`, `children` | Card with header row; body `p-4` unless overridden (lists use `p-0`) |
| | `StatTile` | `label`, `value: string`, `unit?: string`, `caption: string`, `icon: LucideIcon`, `tone?: Tone = "primary"`, `children?` | KPI block with icon chip; `children` is a footer such as a `Meter` |
| | `Meter` | `value: number`, `max: number`, `tone?: Tone = "primary"`, `className?` | 6px progress bar |
| | `Tone` type, `STAGE_TONE` | — | `"primary" \| "success" \| "warning" \| "danger" \| "muted"` |

### 4.2 Route-local components (not exported; lift them into `src/components/` when porting)

| File | Component | Props |
| --- | --- | --- |
| `routes/applications.tsx` | `Column` (Kanban column, droppable) | `stage: Stage`, `apps: Application[]`, `onOpen(id)` |
| | `Card` (Kanban card, draggable) | `app: Application`, `onOpen(id)` |
| | `Detail` (drawer body) | `app: Application`, `onMove(id, to: Stage)` |
| | `StageSelect` | `app`, `onMove(id, to)` |
| | `GatePill` (n/3 checks) | `app` |
| | `SortHead` (sortable table header) | `label`, `k: SortKey`, `active: SortKey`, `dir`, `onSort(k)` |
| `routes/resumes.tsx` | `OnyxSheet` (printable resume) | `resume: Resume` |
| | `SheetSection`, `PrintPortal`, `AuditPill` | `title, children` / `children` / `audit` |
| `routes/cover-letters.tsx` | `Editor`, `GateScore` | `letter: CoverLetter` / `label, score` |
| `routes/credentials.tsx` | `AddCredential` | — |
| `routes/linkedin.tsx` | `CharBar`, `Coverage` | `count, limit` / `text, keywords` |
| `routes/prompts.tsx` | `Inspector`, `RuleTag` | `prompt: Prompt` / `rule: PromptRule` |

Empty states are inline, not a shared component: dashed boxes (`rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground`) on Resumes and Cover Letters, "Drop here" in an empty Kanban column, a centred row in the Jobs and Audits tables.

### 4.3 shadcn/ui primitives actually used (`src/components/ui/`)

`button` (variants `default | destructive | outline | secondary | ghost | link`; sizes `default h-9`, `sm h-8`, `xs h-6`, `lg h-10`, `icon 36px`, `icon-xs`), `chart` (`ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`, `ChartConfig`), `checkbox`, `command` (`CommandDialog` …), `dialog` (modals), `dropdown-menu`, `input`, `label`, `select`, `sheet` (drawers), `sonner` (`Toaster`), `table`, `tabs`, `textarea`, `toggle-group` + `toggle` (Board/Table and Cards/Table switches).

These 16 files are the whole of `src/components/ui/`; unused stock components were removed for this package.

### 4.4 Non-UI modules the views depend on (`src/lib/career/`, `src/data/`)

- `types.ts` — every entity type (section 6).
- `src/data/mockData.ts` — all sample data: the store's starting rows, `PROFILE` and `SAMPLE_POSTING`.
- `store.ts` — `useCareer` Zustand store: the slices and actions listed in 6.3.
- `logic.ts` — pure rules: `canMove`, `missingGates`, `gateComplete`, `requiresGate`, `auditStatus`, `analyzeJD`, `funnel`, `kpis`, `skillDemand`, `feedbackThemes`, `bumpVersion`, `extractVariables`, `wordCount`, `daysUntil`, `nextId`, formatters `fmtDate`, `fmtK`, `stamp`. Tests: `src/test/career-logic.test.ts`.
- `search.ts` — `pickStrings`, `mergeSearch` for URL state. `files.ts` — `copyText`, `downloadText`. `head.ts` — page titles (SSR only; drop or replace).

---

## 5. Dependencies

### 5.1 Required for the UI as built

| Package | Version here | Used for |
| --- | --- | --- |
| `tailwindcss`, `@tailwindcss/vite` | ^4.3.5 | Styling |
| `tw-animate-css` | ^1.3.4 | Enter/exit animations of drawers, dialogs, menus (imported in `styles.css`) |
| `lucide-react` | ^0.575.0 | All icons |
| `class-variance-authority`, `clsx`, `tailwind-merge` | ^0.7.1 / ^2.1.1 / ^3.5.0 | `cn()` and shadcn variants |
| `@radix-ui/react-slot` | ^1.2.4 | `Button asChild` |
| `@radix-ui/react-dialog` | ^1.1.15 | Dialogs, Sheets (drawers), command dialog |
| `@radix-ui/react-select`, `-checkbox`, `-label`, `-tabs`, `-dropdown-menu`, `-toggle`, `-toggle-group` | see `package.json` | Form controls and switches |
| `cmdk` | ^1.1.1 | Global search palette |
| `sonner` | ^2.0.7 | Toasts |
| `recharts` | ^2.15.4 | Dashboard funnel bar chart and weekly area chart |
| `@dnd-kit/core` | ^6.3.1 | Kanban drag and drop (`PointerSensor`, 6px activation distance) |
| `zustand` | ^5.1.0 | Prototype data store only; replace with the app's data layer |
| `react`, `react-dom` | ^19.2.0 | — |

Strictly required visually: Tailwind + `tw-animate-css`, `lucide-react`, the cva/clsx/tailwind-merge trio, the Radix packages above, `recharts` (charts) and `@dnd-kit/core` (board). `cmdk` and `sonner` can be swapped for equivalents already in `career-web`.

### 5.2 Prototype-only (do not port)

`@tanstack/react-start`, `@tanstack/router-plugin`, `nitro`, `@lovable.dev/vite-tanstack-config`, `vite-tsconfig-paths`, `@vitejs/plugin-react` (the last three are required by the build preset, so they stay in `package.json` so the package builds as shipped). `@tanstack/react-router` is the router here; `Link`, `useNavigate`, `useRouterState`, `createFileRoute`, `Route.useSearch()` calls must be mapped to whatever router `career-web` uses. `@tanstack/react-query` is installed and provided at the root but no view queries with it yet.

### 5.3 Removed for this package

Nothing unused is left in `package.json`. Removed because no file imported them: `react-hook-form`, `@hookform/resolvers`, `zod`, `date-fns`, `react-day-picker`, `embla-carousel-react`, `input-otp`, `react-resizable-panels`, `vaul`, and 17 Radix packages behind deleted stock components. Dev-only packages that remain: TypeScript, Vite, Vitest + Testing Library + jsdom, ESLint + Prettier.

---

## 6. Mock Data Interfaces

### 6.1 Entity types (`src/lib/career/types.ts`, verbatim)

```ts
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
```

Types defined outside `types.ts`:

```ts
// src/lib/career/logic.ts
export type RequirementStatus = "verified" | "unverified" | "gap";
export type Requirement = { skill: string; mentions: number; weight: number; status: RequirementStatus; atom: EvidenceAtom | null };
export type Alignment = { requirements: Requirement[]; score: number }; // score 0–100, verified evidence only
export type AuditStatus = "Approved" | "In review" | "Not started";     // derived from Application.gate

// src/lib/career/store.ts
export type IngestInput = {
  company: string; role: string; url: string; jd: string;
  mode: WorkMode; location: string; travel: number; salaryMin: number; salaryMax: number;
};

// src/data/mockData.ts — the candidate profile printed on resumes
PROFILE: {
  name: string; title: string; location: string; email: string; phone: string; linkedin: string;
  experience: { company: string; role: string; dates: string; bullets: string[] }[];
  education: string;
}

// src/data/mockData.ts — fills the Add Job form (form fields are strings)
SAMPLE_POSTING: {
  url: string; company: string; role: string; salaryMin: string; salaryMax: string;
  mode: WorkMode; location: string; travel: string; jd: string;
}
```

### 6.2 Conventions in the sample data

- IDs are prefixed strings: `APP-1041`, `RES-001`, `CL-001`, `ACT-..`. Dates are `YYYY-MM-DD`; timestamps `YYYY-MM-DD HH:mm`. Salaries are whole USD per year. Scores are 0–100; `ats: 0` means "not scored yet".
- "Audits" is not a stored entity. One audit row = `Application` + its `Resume` (`ats`, `printAudit`) + its `CoverLetter` (`recruiterGate`, `managerGate`) + `Application.gate` (three booleans) + `auditStatus(gate)`.
- "LinkedIn drafts" = `Record<LinkedInKey, LinkedInSection>` (`headline`, `about`, `experience`).
- "Activity feed" = `Activity[]`; the weekly chart = `WeekActivity[]` (8 rows).
- Sample size: 9 applications, 4 resumes, 4 cover letters, 4 credentials, 2 recommendations, 4 snippets, 4 feedback entries, 6 prompts, 20 skills, 24 evidence atoms, 3 study items, 5 roadmap items, 9 activity entries.

### 6.3 Store slices and actions (`useCareer`)

Slices: `applications`, `resumes`, `coverLetters`, `credentials`, `recommendations`, `snippets`, `feedback`, `prompts`, `atoms`, `skills`, `study`, `roadmap`, `linkedin`, `activity`, `weekly`.

| Action | Signature | Effect |
| --- | --- | --- |
| `ingest` | `(input: IngestInput, alignment: Alignment) => string` | Creates an `Application` in `Tailoring` plus a draft `Resume` and `CoverLetter` built from verified evidence only; returns the new job id |
| `move` | `(id, to: Stage) => { ok: boolean; missing: GateKey[] }` | The only way a stage changes. Refuses `Submitted`, `Interviewing`, `Offer` unless all three gate checks are true |
| `setGate` | `(id, key: GateKey, value: boolean) => void` | Ticks a human check |
| `markFollowUpSent` | `(id) => void` | Clears `followUpDue` |
| `duplicateResume` | `(id) => string \| null` | New resume version |
| `saveCoverLetter` | `(id, body) => void` | Saves the body; scores are not recomputed |
| `addCredential` | `(c: Omit<Credential, "id">) => void` | |
| `addFeedback` | `(f: Omit<Feedback, "id" \| "convertedGoal" \| "convertedRule">) => void` | |
| `feedbackToGoal` | `(id) => void` | Adds a roadmap item, sets `convertedGoal` |
| `feedbackToRule` | `(id, promptId) => void` | Appends a rule to a prompt, sets `convertedRule` |
| `savePrompt` | `(id, body) => void` | Saves and bumps `version` |
| `toggleMilestone` | `(studyId, index) => void` | |
| `cycleRoadmap` | `(id) => void` | Planned → In Progress → Done |
| `setLinkedInDraft` / `syncLinkedIn` | `(key, draft)` / `(key)` | Edit the draft / rebuild the draft from verified evidence atoms using fixed local templates |

### 6.4 Mapping to `career-api` (Proposed — the API's payloads were not available, confirm each row)

| Endpoint | Replaces in the prototype | Fields the UI needs |
| --- | --- | --- |
| `GET /v1/queue` | `applications` slice (Jobs board/table, Home KPIs and funnel, Audits, search) | Every `Application` field; `gate` and `peakStage` are needed for the gate UI and the funnel |
| `POST /v1/queue/import` | `ingest(input, alignment)` (Add Job) | Request: `IngestInput`. Response: the created job id, plus the `Alignment` if scoring moves server-side (today `analyzeJD` runs in the browser for the live preview) |
| `POST /v1/queue/:id/transition` | `move(id, to)` | Request `{ to: Stage }`. Response should carry `{ ok, missing: GateKey[] }` or an error the UI can turn into the "Human approval gate" toast. **The server must enforce the three-check gate itself**; the client check is only for immediate feedback |
| (no endpoint listed) | `setGate`, `markFollowUpSent` | Needed to tick the three human checks — either extend transition, or have `POST /v1/artifacts/approve` set `gate.resume` / `gate.cover` |
| `GET /v1/dispatches` | Likely `activity` (Recent Telemetry Feed) and/or `Application.timeline` | `Activity { id, at, kind, text }`; confirm what a dispatch is |
| `POST /v1/artifacts/draft` | Draft creation inside `ingest`, `duplicateResume`, `saveCoverLetter`, LinkedIn drafts | `Resume` / `CoverLetter` shapes |
| `POST /v1/artifacts/approve` | Human checks `resume`, `cover` (and `metrics`) on a job | `{ applicationId, key: GateKey, value }` equivalent |
| `GET/POST /v1/feedback` | `feedback` slice, `addFeedback` | `Feedback`; `convertedGoal` / `convertedRule` need a write path too |
| `GET /healthz` | Static "Career API" row in System Status | up/down |

No listed endpoint covers: `resumes` and `coverLetters` lists, `credentials`, `recommendations` + `snippets`, `prompts`, `skills`, `atoms`, `study`, `roadmap`, `linkedin`, `weekly`, `PROFILE`. They stay local until endpoints exist.

Stage vocabulary: the prototype uses seven stages; the `career-web` kit uploaded with this request (`status-badge.tsx`) uses five `PipelineStatus` values. **Proposed** mapping: `Ingested`, `Tailoring`, `Human Review` → `queued` (keep the precise stage in `status_label`); `Submitted` → `applied`; `Interviewing` → `interview`; `Offer` → `offer`; `Archived` → `archived`. Field name differences against that kit's `Opportunity`: `ats` ↔ `matchScore`, `salaryMin`/`salaryMax` ↔ `salaryRange` (string), `url` ↔ `jobUrl`, `jdNotes` ↔ `notes`, `id` (`APP-…`) ↔ `reqId`; the kit's `scoreBreakdown` has no counterpart here, and `mode`, `location`, `travel`, `skills`, `gate`, `peakStage`, `followUpDue`, `timeline` have no counterpart there. That kit's hook calls `/api/v1/opportunities`, not `/v1/queue` — reconcile before wiring.

### 6.5 Data each view, drawer and pop-up expects

Slices and actions are those of `useCareer` (6.3); types are in 6.1.

| View / overlay | Reads | Writes (actions) |
| --- | --- | --- |
| Top bar search (`CommandDialog`) | `Application[]`, `Resume[]`, `CoverLetter[]`, `Prompt[]` | — (navigates) |
| System Status drawer | `Application[]` (review-queue counts) | — |
| Home `/` | `Application[]`, `Resume[]`, `EvidenceAtom[]`, `Activity[]`, `WeekActivity[]` | `move`, `markFollowUpSent` |
| Jobs `/applications` (board + table) | `Application[]` | `move` |
| Job drawer (`?app=<id>`) | one `Application` (incl. `gate`, `timeline`, `skills`, `jdNotes`), its `Resume` and `CoverLetter` via `resumeId` / `coverId` | `move`, `setGate` |
| Add Job `/ingest` | `EvidenceAtom[]`, `Skill[]`, `SAMPLE_POSTING`; computes `Alignment` with `analyzeJD` | `ingest(IngestInput, Alignment)` |
| Resumes `/resumes` | `Resume[]` | `duplicateResume` |
| Resume preview pop-up (`?open=<id>`) | one `Resume`, `PROFILE`, `EvidenceAtom[]`, `Credential[]` | `duplicateResume`; print |
| Cover Letters `/cover-letters` | `CoverLetter[]` | — |
| Cover letter editor pop-up (`?open=<id>`) | one `CoverLetter` | `saveCoverLetter(id, body)` |
| Audits `/audits` | `Application[]`, `Resume[]`, `CoverLetter[]`; `AuditStatus` from `auditStatus(gate)` | — |
| Credentials `/credentials` | `Credential[]` | — |
| Add Credential pop-up | — | `addCredential(Omit<Credential, "id">)` |
| Recommendations `/recommendations` | `Recommendation[]`, `Snippet[]` | — |
| Letter pop-up | one `Recommendation` | — (copy) |
| LinkedIn Builder `/linkedin` | `Record<LinkedInKey, LinkedInSection>` | `setLinkedInDraft`, `syncLinkedIn` |
| Career Development `/career-development` | `Application[]` (skill demand), `Skill[]`, `StudyItem[]`, `RoadmapItem[]` | `toggleMilestone`, `cycleRoadmap` |
| Prompt Library `/prompts` | `Prompt[]` | — |
| Prompt inspector pop-up (`?open=<id>`) | one `Prompt` (incl. `PromptRule[]`) | `savePrompt(id, body)` |
| Feedback `/feedback` | `Feedback[]`, `Application[]`, `Prompt[]` | `addFeedback`, `feedbackToGoal`, `feedbackToRule(id, promptId)` |

---

## 7. Known Incomplete / Placeholder Views

Everything renders and is interactive, but all of it runs on sample data. Specifically:

| Area | What is real | What is a placeholder |
| --- | --- | --- |
| Whole app | UI, navigation, URL state, the approval-gate rule | All data is invented (persona "Morgan Reyes", companies, scores, letters, prompts) and resets on reload. No API calls anywhere |
| Sign Out | Button in the header and mobile menu | Shows a toast only; there are no accounts |
| System Status drawer | Review-queue counts come from the store | Connection rows are hard-coded text; `/healthz` is not called |
| Home | KPIs and funnel computed from jobs; action queue works | Weekly Activity Velocity uses seeded weekly numbers (the last week increments on local actions) |
| Jobs | Board, table, filters, sort, drag and drop, detail drawer, gate enforcement | No server persistence; external job URLs are `.example` links |
| Add Job | JD keyword matching against verified evidence, live score | "Generate Application Packet" builds template text locally; no AI drafting, no URL scraping, no file import |
| Resumes | Search, filter, card/table, preview, duplicate | ATS score and print audit are stored sample values, not computed. "Download" is the browser print dialog (Save as PDF); no PDF/DOCX generation |
| Cover Letters | Edit, save, copy, `.txt` download | Recruiter and hiring-manager scores are stored values and do not change when the letter is edited |
| Audits | Live view derived from jobs, resumes and cover letters | Read-only, no stored audit records, no audit history or reviewer notes; the checks are ticked in the job drawer |
| Credentials | List and add form | No file/certificate upload; verification status is a manual field |
| Recommendations | List, letter dialog, snippet filter and copy | Read-only; no add/edit, snippets are hand-seeded rather than extracted |
| LinkedIn Builder | Draft editing, character limits, keyword coverage | No LinkedIn connection: "Current" text is seeded and never updated. "Sync from Evidence Ledger" rebuilds the draft from fixed local templates (the headline is a hard-coded string), not from a model |
| Career Development | Skill demand computed from jobs; milestones and roadmap toggle | Proficiency values, exam dates and study plans are seeded |
| Prompt Library | Inspect, edit, version bump, copy | Prompts are not executed by anything |
| Feedback | Log form, themes, convert to goal / prompt rule | Local only; themes are tag counts, not analysis |
| Global search | Works across jobs, resumes, cover letters, prompts, views | Client-side over the in-memory store |
| Small screens | Header, menu, sub-tabs, Home and Audits checked at 384px | The other views were not re-checked on a phone after this change; the Kanban board and wide tables scroll sideways by design |

### 7.1 Review coverage of overlays

Checked in dark and light at 1280px and 384px, each fitting the screen with no sideways scroll: job drawer, resume preview, cover letter editor, prompt inspector (Inspect and Edit tabs), Add Credential form, recommendation letter, System Status drawer, mobile menu, search palette.

Not checked: the print output of the resume sheet (`window.print()`), the "Convert to prompt rule" menu on a phone, select and date-picker dropdowns inside the pop-ups, and any width between 384px and 1024px other than spot checks. There are no confirmation dialogs anywhere; destructive actions do not exist in the prototype.
