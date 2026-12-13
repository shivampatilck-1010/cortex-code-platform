# Cortex IDE & Classroom — Uniform Color System

Canonical color specification extracted directly from the active codebase (`tailwind.config.ts`, `src/app/globals.css`, IDE Shell, Monaco themes, Benchmark Split Workspace, Classroom Portal, and Live Classroom components). Share this document with UI/UX, frontend, and design contributors to keep every surface consistent.

---

## 1. Quick-Reference Core Palette (Team Summary)

| Token / Role | Hex Code | CSS / Tailwind Key | Primary Usage |
| :--- | :--- | :--- | :--- |
| **Obsidian Canvas** | `#0B0C0E` | `bg-main` / `cortex-bg` | Global app canvas, device settings inputs, SQL navbar |
| **Void Bar Chrome** | `#070708` | `ClassroomHeader` / `MeetingBottomBar` | Live Class top bar, bottom Meet dock, Pre-Join shell |
| **Elevated Surface** | `#111216` | `bg-surface` / `.surface-glass` | Primary cards, Benchmark top bar, Pre-Join preview card |
| **Secondary Card / Banner** | `#15161C` | `bg-secondary` | Nested cards, Follow-Teacher banner, dropdown controls |
| **Tertiary Panel / Pill** | `#181920` / `#18191F` | Component surface | Benchmark buttons (`#181920`), Meet dock pill cluster (`#18191F`) |
| **Muted Structural Border** | `#282A36` / `#20222A` | `border-subtle` / `.surface-glass` | Live Class modals & dividers (`#282A36`), card hairlines (`#20222A`) |
| **Brand Orange (Primary CTA)** | `#FF9100` | `accent-primary` / `cortex` | Primary buttons, focus ring, Teacher mode indicator, Classroom accents |
| **IDE Chrome Amber** | `#F59E0B` | `accent-warning` | Activity Rail active icon/bar, active IDE tab bar, dark editor cursor |
| **Whiteboard / Sync Cyan** | `#06B6D4` | `accent-whiteboard` | Whiteboard primary pen, Student independent mode, Peer #1 caret |
| **Workspace Purple** | `#A855F7` | `accent-workspace` | Whiteboard purple ink, Peer #4 caret, collaboration indicators |
| **Success / Live Emerald** | `#10B981` | `accent-success` | Healthy connection/live status, Peer #3 caret, emerald action buttons |
| **Danger / Breakpoint Rose** | `#F43F5E` / `#EF4444` | `accent-danger` | Debugger breakpoints (`#F43F5E`), mute/disconnect/delete (`#EF4444`) |
| **Primary Ink** | `#F5F5F5` / `#FFFFFF` | `text-main` | Primary dark-mode copy (`#F5F5F5`) and high-contrast Classroom ink (`#FFFFFF`) |
| **Secondary Ink** | `#A1A1AA` | `text-secondary` | Muted labels, metadata, inactive tab text, active line numbers |
| **Tertiary / Disabled Ink** | `#71717A` | `text-muted` | Helper captions, timestamps, inactive line numbers / placeholders |

---

## 2. Brand & Semantic Accents

### Brand Orange / Amber Scale
- **Primary Brand Orange:** `#FF9100` (`accent.primary`, `cortex.DEFAULT`, `.focus-ring`)
  - Hover: `#E68200` (`cortex.hover`) or `#E08000` (Benchmark primary CTA hover)
  - Light Tint: `#FFA726` (`cortex.light`)
  - Dark Shade: `#CC7400` (`cortex.dark`)
- **IDE Chrome Amber:** `#F59E0B` (`accent.warning`) — active Activity Rail indicator bar & icon (`GlobalSidebar.tsx`), active editor tab indicator (`CortexIdeShell.tsx`), dark-theme editor cursor (`cortex-dark`, `practice-dark`).
- **Secondary Warm Amber (Light Mode Cursors / SQL):** `#D97706` — `cortex-light` / `practice-light` cursor, SQL `Navbar` secondary highlight.
- **Learn / Course Lab Orange (`cs.accent`):** `#F3912E` (`--course-accent-rgb: 243 145 46`)
  - Strong / Hover: `#E07D19` (`cs.accentHover`, `--course-strong-rgb: 224 125 25`)
  - Light-mode High-Contrast Text Ink: `rgb(194, 65, 12)` (`#C2410C`, `--course-ink-rgb: 194 65 12`)

### Functional & Telemetry Accents
- **Cyan (Sync / Whiteboard / Independent Student View):** `#06B6D4` (`accent.whiteboard`)
- **Purple (Shared Workspace / Peer #4):** `#A855F7` (`accent.workspace`)
- **Emerald (Live / Verified / Pass):** `#10B981` (`accent.success`), hover text `#34D399` and dark fill `#0C1A14` (`.cyber-btn-emerald`)
- **Rose / Red (Error / Danger / Mute / Breakpoint):**
  - Rose `#F43F5E` (`accent.danger`, `.breakpoint-glyph::after`, `.danger-motion-ring`)
  - Red `#EF4444` (Whiteboard red swatch, disconnect/recording dots, destructive icons)
  - Muted Mic/Cam Pill Fill `#3B181C`, hover `#4D1F25` / `#4C1E24` (`PreJoinLobby.tsx`, `MeetingBottomBar.tsx`)

---

## 3. IDE Shell & Navigation Chrome

### IDE Workspace (`src/components/layout/CortexIdeShell.tsx` & `GlobalSidebar.tsx`)

| UI Element | Dark Mode Hex | Light Mode Hex | Notes |
| :--- | :--- | :--- | :--- |
| **Root Frame & Activity Rail** | `#0A0A0C` | `#F4F4F6` | 58px left icon rail (`GlobalSidebar`) |
| **Explorer Sidebar** | `#0F0F12` | `#F8F8FA` | Resizable file tree & panel drawer |
| **Open File Tab Strip** | `#0F0F12` | `#F4F4F6` | Container behind editor tabs |
| **Active Tab & Editor Canvas** | `#0C0C0E` | `#FFFFFF` | Matches `cortex-dark` / `cortex-light` editor surface |
| **Active Tab / Rail Accent** | `#F59E0B` | `#F59E0B` | 2px top/left active bar and active icon tint |
| **Split Run Button** | `#222227` | `—` | Menu dropdown (`CortexIdeShell`) & rail tooltips (`GlobalSidebar`) use `#18181C` / `#222227` |
| **Hairline Borders** | `rgba(255, 255, 255, 0.07)` | `rgba(0, 0, 0, 0.08)` | Consistent crisp dividers across all shell panes |

### SQL / Dialect Navbar (`src/components/layout/Navbar.tsx`)
- Bar Background: `#0B0C0E`
- Bottom Hairline Border: `#1F2024`
- Dialect Pill Surface: `#15161B` (Border: `#2B2D35`)
- Text: `#E6EDF3`
- Highlights: `#FF9100` (primary), `#D97706` (secondary)

### Legacy Editor Tailwind Config (`tailwind.config.ts` -> `editor.*`)
- `editor.bg`: `#0B0C0E`
- `editor.sidebar`: `#3D3C3B` (`cortex.sidebar`: `#3D3C3B`)
- `editor.active`: `#4A4948`
- `editor.border`: `#2B2A29`
- `editor.gutter`: `#858585`

---

## 4. Monaco Code Editor & Syntax Tokens

Defined in `src/components/editor/MonacoCodeEditor.tsx`.

### UI Chrome Tokens

| Theme ID | Background | Foreground | Line Highlight | Cursor | Line Numbers (Idle / Active) | Indent Guides (Idle / Active) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`cortex-dark`** | `#0C0C0E` | `#F4F4F5` | `#18181C` | `#F59E0B` | `#52525B` / `#A1A1AA` | `#1C1C22` / `#3F3F46` |
| **`practice-dark`** | `#1C1C1E` | `#F4F4F5` | `#262629` | `#F59E0B` | `—` | `—` |
| **`cs-dark`** | `#12141A` | `#F4F4F5` | `#1A1D25` | `#F3912E` | `—` | `#21242B` / `—` |
| **`cortex-light`** | `#FFFFFF` | `#18181B` | `#F4F4F6` | `#D97706` | `#A1A1AA` / `#52525B` | `—` |
| **`practice-light`** | `#FFFFFF` | `#18181B` | `#F7F7F8` | `#D97706` | `—` | `—` |

*(Whitespace dot subtle tint in `cortex-dark`: `#27272A`.)*

### Observed Syntax Highlighting Tokens

| Token Type | `cortex-dark` | `practice-dark` | `cortex-light` | `practice-light` |
| :--- | :--- | :--- | :--- | :--- |
| **Comments** | `#6B7280` | `—` | `#6B7280` | `—` |
| **Keywords** | `#C084FC` | `—` | `#7C3AED` | `#D97706` |
| **Operators** | `#93C5FD` | `—` | `—` | `—` |
| **Functions** | `#7DD3FC` | `—` | `—` | `—` |
| **Types** | `#93C5FD` | `#7DD3FC` | `#0369A1` | `#0284C7` |
| **Strings** | `#86EFAC` | `—` | `#15803D` | `#B45309` |
| **Numbers** | `#FDBA74` | `—` | `#C2410C` | `#047857` |

---

## 5. Benchmark Split Workspace & Collaborative Carets

Defined in `src/components/benchmark/BenchmarkWorkspace.tsx`.

### Split Workspace Surfaces
- Top Toolbar: `#111216`
- Individual Language Pane Canvas: `#0D0E12`
- Pane Header Strip: `#13141A`
- Pane & Card Structural Borders: `#1F2028`
- Toolbar / Pane Buttons: `#181920` (hover `#22242D`, border `#2B2D38`)
- Complexity Banner: `#101218`
- Execution Metrics Bar: `#0B0C10`
- Output Terminal Box: `#07080A` (border `#1E2028`)
- Collaborate Join / Room Modal Input: `#0A0B0E`
- Run & Compare Primary CTA: `#FF9100` (hover `#E08000`)

### Remote Participant Caret Palette (`PARTICIPANT_COLORS`)
1. Peer 1 (Cyan): `#06B6D4`
2. Peer 2 (Amber): `#F59E0B`
3. Peer 3 (Emerald): `#10B981`
4. Peer 4 (Purple): `#A855F7`
5. Fallback Caret (Sky): `#38BDF8`

---

## 6. Learn / Course Lab Palette (`cs.*`)

Defined in `tailwind.config.ts` under `colors.cs` and CSS custom properties in `src/app/globals.css`:

| Key | Dark Mode Hex | Usage |
| :--- | :--- | :--- |
| `cs.bg` | `#15181E` | Course layout page canvas |
| `cs.nav` | `#21242B` | Course top bar & secondary nav |
| `cs.card` | `#22252C` | Problem / module card surface (`cs.cardHover`: `#282C34`) |
| `cs.chip` | `#252830` | Difficulty tags & category pills |
| `cs.input` | `#1A1D24` | Search & filter inputs |
| `cs.code` | `#12141A` | Embedded code preview (`cs.codeHeader`: `#1A1D25`) |
| `cs.accent` | `#F3912E` | Primary course accent (`cs.accentHover`: `#E07D19`) |
| `cs.lightBg` | `#F4F6F9` | Light-theme course page canvas |
| `cs.lightCard` | `#FFFFFF` | Light-theme course cards |

---

## 7. Classroom Portal (Monochrome Matrix Theme)

Defined in `src/app/classroom/page.tsx` and `src/app/globals.css`. The main Classroom hub uses a pure-black architectural monochrome scheme accented with `#FF9100` for primary actions and status tabs.

| Element / CSS Utility | Hex / Value | Role |
| :--- | :--- | :--- |
| **Root Canvas & Glass Cards** | `#000000` | Fullscreen background & `.monochrome-neon-box` card surface |
| **Elevated Card / Form Fields** | `#0A0A0A` | Inputs, search wells, dark list rows |
| **Cyber-Grid Left Sidebar** | `#161616` | `.bg-cyber-grid` 32px grid lines; `.silver-motion-inner` base -> `#212121` hover |
| **Dotted Matrix & Subtle Borders** | `#525252` | `.bg-monochrome-dotted` 20px dots, default borders, `.cyber-btn-silver` border |
| **Silver Button Surface** | `#121212` -> `#1E1E1E` | `.cyber-btn-silver` idle (`#121212`) to hover (`#1E1E1E`) |
| **Silver Motion Ring Stops** | `#737373` -> `#FFFFFF` | `.silver-motion-ring` animated border sweep |
| **Focus / Active Borders** | `#A3A3A3` | Input focus and `.monochrome-neon-box:hover` |
| **Secondary Ink & Labels** | `#E5E5E5` | `.cyber-btn-silver` text, secondary headings |
| **Primary High-Contrast Ink** | `#FFFFFF` | Headings, active labels, hero titles |
| **Classroom Action Accent** | `#FF9100` | Active navigation underline, spinner, key teacher CTAs |

---

## 8. Live Classroom (Meet Stage, Device Setup & Whiteboard)

Defined across `src/components/live-class/**`.

### Live Session Surface Scale
- **Top Header, Bottom Meet Dock & Pre-Join Backdrop:** `#070708` (`border-white/[0.08]`)
- **Tab Strip Backdrop (`DeviceSettingsModal`):** `#0E0F12`
- **Settings Fields & Sub-wells:** `#0B0C0E` (with `#282A36` borders)
- **Camera Preview & Info Cards:** `#111216`
- **Menu Popovers (`Mic` / `More`):** `#141519` (`border-white/[0.12]`)
- **Elevated List Tiles & Follow Banner:** `#15161C` (hover `#1D1F27`)
- **Bottom Control Pill Bar (`MeetingBottomBar`):** `#18191F` (buttons `#252730` -> hover `#313440`, active panel hover `#22242D`)
- **Muted Mic / Camera Danger State:** `#3B181C` (hover `#4D1F25` / `#4C1E24`)
- **Live Class Role Indicators:**
  - Teacher Broadcasting / Host Mode: `#FF9100`
  - Student Independent Mode (`Eye` toggle / nav highlight): `#06B6D4`
  - Active Sync / Good Telemetry: `#10B981`
  - Join Now CTA & Active Surface Tab: Tailwind `amber-400` (`hover:amber-300`)

### Whiteboard Ink & Sticky Note Swatches (`WhiteboardContextBar.tsx`)

| Palette Group | Swatches |
| :--- | :--- |
| **Pen / Shape Strokes (`PALETTE`)** | White `#F5F5F5`, Cyan `#06B6D4`, Amber `#FF9100`, Emerald `#10B981`, Purple `#A855F7`, Red `#EF4444` |
| **Sticky Notes (`STICKY_COLORS`)** | Yellow `#FEF08A`, Cyan `#BAE6FD`, Emerald `#A7F3D0`, Rose `#FECDD3`, Purple `#E9D5FF` |

---

## 9. CSS Custom Properties (`src/app/globals.css`)

```css
/* Course accent RGB triplets */
:root {
  --course-accent-rgb: 243 145 46; /* #F3912E */
  --course-strong-rgb: 224 125 25; /* #E07D19 */
  --course-ink-rgb: 194 65 12;     /* #C2410C */
  --course-fg-rgb: 255 255 255;    /* #FFFFFF */

  /* Base Light Theme HSL */
  --background: 0 0% 100%;         /* #FFFFFF */
  --foreground: 240 10% 3.9%;      /* #09090B */
  --border: 240 6% 90%;
}

html.dark {
  /* Base Dark Theme HSL */
  --background: 220 18% 5%;        /* #0B0C0E */
  --foreground: 210 20% 98%;       /* #E6EDF3 */
  --border: 220 13% 18%;
}
```
