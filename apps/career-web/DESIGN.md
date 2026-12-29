# Career Tally — Obsidian Telemetry Design Vocabulary (`DESIGN.md`)

Distilled reference for `apps/career-web` to turn vague UI feedback into precise, buildable specs while avoiding trigger overlap with `omh-frontend`, `omh-design-orchestration`, and `omh-visual-qa`.

## Core Terms Mapped to Career Tally

| Layer | Term | Career Tally Usage |
| --- | --- | --- |
| **Layout** | Container | Centered max-width content wrapper with `16px` mobile side padding. |
| **Layout** | Sticky header | Obsidian Telemetry top-nav with solid surface + `1px` hairline bottom border once scrolled. |
| **Components** | Segmented control | Switching views of the same data (e.g., Queue `Kanban` / `Table`, period filters). |
| **Components** | Tabs | Switching distinct sections (`Dashboard`, `Queue`, `Search Preferences`, `Artifacts`). |
| **Components** | Chip *(clickable)* | Interactive filter pills (removable/toggleable tags like `Remote`, `Hybrid`, `Synthetic`). |
| **Components** | Badge *(non-clickable)* | Read-only status/count labels (`GR-04 Active`, `(+51 legacy)`, `1 synthetic`). |
| **Components** | Command palette | `Ctrl/Cmd+K` quick jump across views and actions. |
| **Overlays** | Drawer | Right-side slide-over panel for `SystemStatus` or item details without losing table context. |
| **Overlays** | Bottom sheet | Mobile filter/detail overlay dismissed by swipe-down. |
| **Overlays** | Toast vs. Banner | Transient save confirmation (**toast**) vs. persistent warning like `GR-04` / auth required (**banner**). |
| **Surfaces** | Hairline | `1px` subtle borders first; avoid heavy drop shadows on cards. |
| **Surfaces** | Elevation | Signal hierarchy only (`card < dropdown < modal`). |
| **States** | Skeleton | Layout-matched loading placeholders instead of centered spinners. |
| **States** | Empty state | Short title + one clear sentence + primary action (never a blank panel). |
| **States** | Focus ring | Visible `2px` ring with `2px` offset on every interactive control. |
| **Motion** | Ease-out / Crossfade | `150–200ms` transitions; gate scroll reveals/staggers behind `prefers-reduced-motion`. |

## Non-Negotiable UI Guardrails
1. **One surface treatment and one motion motif per section** — no decorative shadow stacking.
2. **Hairline first, shadow last** — preserve flat, high-contrast Obsidian Telemetry clarity.
3. **No eyebrows by default** — omit tiny uppercase labels above every heading.
4. **Never confuse `chip` (clickable) with `badge` (static status)** or `tabs` (sections) with `segmented control` (view switch).
5. **Name the exact overlay** (`drawer`, `bottom sheet`, `popover`, `tooltip`, `toast`, `banner`) — never "popup".
6. **Every interactive control ships with a visible keyboard focus ring** and respects `prefers-reduced-motion`.
7. **Always design loading (skeleton), empty, and error states** before shipping a view.
