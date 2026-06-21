# Design System: 养火 (Yanghuo)

> Single source of truth for all visual decisions.
> Based on taste-skill methodology (Leonxlnx/taste-skill).
> Every component references tokens defined here — never raw hex or arbitrary spacing.

---

## 1. Visual Theme & Atmosphere

- **Density:** Gallery Airy (3/10) — Eastern minimalism, generous whitespace
- **Variance:** Offset Asymmetric (7/10) — knowledge nodes do not live in equal boxes
- **Motion:** Fluid Spring (7/10) — fire growth feel, organic transitions

**Design Read:** *A warm knowledge companion with Eastern minimal aesthetics. The interface feels like tending a fire — calm, nurturing, alive. Not cold productivity, not flashy AI. Breathing room between elements invites slow thinking.*

**Fire metaphor across the product:**
- 微火 (Ember): A single captured thought, fragile, needs tending
- 小火 (Small Fire): An idea growing, gathering fuel (references, discussions)
- 篝火 (Bonfire): A mature knowledge system, burning bright

---

## 2. Color Palette & Roles

### Neutral Base (Warm Gray — never cold gray)

| Token | CSS Variable | Tailwind | Hex | Role |
|-------|-------------|----------|-----|------|
| `bg-page` | `--color-bg-page` | `bg-warm-50` | `#faf7f5` | Page background (warm paper) |
| `bg-surface` | `--color-bg-surface` | `bg-warm-0` | `#ffffff` | Card, panel fill |
| `text-primary` | `--color-text-primary` | `text-warm-900` | `#1c1917` | Body text |
| `text-muted` | `--color-text-muted` | `text-warm-500` | `#78716c` | Secondary text, captions |
| `border-default` | `--color-border` | `border-warm-200` | `#e7e5e4` | Dividers, input borders |
| `border-hover` | `--color-border-hover` | `border-warm-300` | `#d6d3d1` | Hover state borders |

### Fire Accent (Single accent — orange flame)

| Token | CSS Variable | Tailwind | Hex | Role |
|-------|-------------|----------|-----|------|
| `accent` | `--color-accent` | `orange-500` | `#f97316` | Primary CTAs, focus rings, active states |
| `accent-hover` | `--color-accent-hover` | `orange-600` | `#ea580c` | Button hover, pressed |
| `accent-subtle` | `--color-accent-subtle` | `orange-50` | `#fff7ed` | Selected background, highlight |

### Fire Status Colors (Spark lifecycle)

| Status | Tailwind | Hex | Meaning |
|--------|----------|-----|---------|
| `ember` | `amber-400` | `#fbbf24` | 微火 — new spark, fragile |
| `small_fire` | `orange-500` | `#f97316` | 小火 — growing |
| `bonfire` | `red-500` | `#ef4444` | 篝火 — mature |

### Type Colors (Spark type labels)

| Type | Tailwind | Hex | Meaning |
|------|----------|-----|---------|
| `knowledge` | `blue-500` | `#3b82f6` | 知识型 |
| `creative` | `purple-500` | `#a855f7` | 创意型 |

### Chat Bubbles

| Role | Background | Text |
|------|-----------|------|
| User | `warm-900` `#1c1917` | `white` |
| Assistant | `warm-100` `#f5f5f4` | `warm-900` `#1c1917` |

### Constraints
- Max 1 accent color (orange-500). Status/type colors are informational, not accent competition.
- Saturation < 80% for all colors except status badges.
- Never pure black `#000000` or pure white `#ffffff`.

---

## 3. Typography Rules

### Font Stack

```css
--font-sans: 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;
--font-mono: 'JetBrains Mono', 'Noto Sans SC Mono', 'Consolas', monospace;
```

### Scale (hierarchy through weight, not size)

| Level | Classes | Use |
|-------|---------|-----|
| Display | `font-bold text-xl tracking-tight` | Page title, spark header |
| Heading | `font-semibold text-base` | Section labels, card titles |
| Body | `font-normal text-sm leading-relaxed` | Content, chat messages |
| Caption | `text-xs text-muted` | Timestamps, meta, helper text |
| Mono | `font-mono text-sm` | Code, technical content, depth labels |

### Constraints
- Body max-width: `max-w-[65ch]` for readability.
- Display leading: `leading-[1.1]` with `pb-1` descender reserve on CJK.
- **Inter is banned** — no Chinese support, LLM default tell.

---

## 4. Component Stylings

### Sidebar

- Fixed width `w-80` (320px) on desktop.
- Background: `bg-warm-50`, border-right: `border-r border-warm-200`.
- Header: `p-4 border-b border-warm-200`.
- Scroll area: `flex-1 overflow-y-auto`.

### SparkCard

- **No shadow.** Use `border-b border-warm-200` for separation.
- Background: `bg-white` (surface).
- Padding: `p-4`.
- Hover: left border accent `border-l-2 border-accent`, slight bg shift `hover:bg-warm-50`.
- Title: `font-semibold text-base text-warm-900 truncate`.
- Meta row: `mt-2 flex gap-2 text-xs text-muted`.

### SparkStatusBadge

- Pill shape: `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium`.
- Background: `bg-warm-100`.
- Text color matches status level: `text-amber-500` (ember) / `text-orange-500` (small_fire) / `text-red-500` (bonfire).
- No emoji in badge — use colored dot only.

### SparkTypeBadge

- Same pill structure as StatusBadge.
- Knowledge: `text-blue-500`.
- Creative: `text-purple-500`.

### QuickInput

- Type toggle: pill buttons, active fill `bg-accent text-white`, inactive `bg-warm-100 text-muted`.
- Text input: `border border-warm-300 rounded-lg px-4 py-2 text-sm`.
- Focus: `ring-2 ring-accent/30 border-accent outline-none`.
- Submit: `bg-accent text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-accent-hover`.

### DiscussionView — Chat Area

- Header: `px-6 py-4 border-b border-warm-200 bg-white`.
- Message area: `flex-1 overflow-y-auto px-6 py-4`.
- User bubble: `bg-warm-900 text-white rounded-2xl max-w-[80%] px-4 py-3 text-sm` right-aligned.
- Assistant bubble: `bg-warm-100 text-warm-900 rounded-2xl max-w-[80%] px-4 py-3 text-sm` left-aligned.
- Source links: nested inside assistant bubble, `mt-2 pt-2 border-t border-warm-200`, blue links.

### Depth Selector

- Horizontal pill group: `flex gap-2`.
- Active pill: `bg-accent text-white`.
- Inactive pill: `bg-warm-100 text-muted hover:bg-warm-200`.
- Shape: `px-3 py-1.5 rounded-full text-sm font-medium`.

### Settings Page

- Max width: `max-w-2xl mx-auto p-6`.
- Sections: `space-y-8`.
- Section header: `text-sm font-semibold text-warm-700 uppercase tracking-wide`.
- Input: `border border-warm-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-accent/30 focus:border-accent`.
- Active toggle: `bg-accent text-white`.
- Inactive toggle: `bg-warm-100 text-muted hover:bg-warm-200`.

### Empty States

- Centered composition: `text-center text-muted py-12`.
- Large muted icon/element first, then headline, then hint text.
- Example: spark list empty → "🔥" emoji as brand element → "记录你的第一个想法吧".

### Loading / Init States

- Skeleton shimmer matching card shape: `bg-warm-200 animate-pulse rounded-lg`.
- Initialization screen: centered brand mark + muted text "正在初始化...".
- Error screen: red-tinted summary, gray detail.

---

## 5. Layout Principles

### Grid & Containment
- CSS Grid over Flexbox percentage math. Never `w-[calc(33%-1rem)]`.
- Page container: `max-w-7xl mx-auto` (1400px).
- Sidebar + Main flex layout: `flex h-screen`.

### Viewport Stability
- Never `h-screen` for full-height sections.
- Use `min-h-[100dvh]` to prevent iOS Safari address bar layout jump.
- Sidebar uses `h-screen` (acceptable — it's a structural chrome element).

### Responsive Breakpoints (Tailwind default)
- `< sm (640px)`: Mobile — sidebar collapses, single column.
- `sm-md (640-768px)`: Tablet — sidebar collapses.
- `md-lg (768-1024px)`: Small desktop — sidebar visible.
- `lg+ (1024px+)`: Desktop — full layout.

### Mobile Collapse Rules
- Sidebar: overlay/drawer on `< 768px`, fixed on `>= 768px`.
- Chat bubbles: `max-w-[80%]` stays but font size may scale.
- Settings: single column, no max-width squeeze.
- SparkCard: full width, no multi-column.
- QuickInput: type toggle + input stack vertically if needed.

### Section Repetition
- No 3 equal-card columns ever — knowledge sparks vary by status, not equal.
- No centered-everything — sidebar already breaks symmetry.
- No zigzag alternation — sidebar+main is a fixed master-detail layout.

---

## 6. Motion & Interaction

### Spring Physics (default for all interactive elements)
```
stiffness: 100
damping: 20
mass: 1
```

### Transition Timing
| Action | Duration | Easing |
|--------|----------|--------|
| Hover color shift | `150ms` | `ease-out` |
| Spark create | `300ms` | spring |
| Status change | `300ms` | `ease-out` |
| Chat message appear | `400ms` | `ease-out` |
| Focus ring | `150ms` | `ease-out` |

### Specific Animations
- **Spark create:** card scales from `0.95 → 1` with opacity fade-in.
- **Status change:** badge color transitions `300ms ease-out`.
- **Chat messages:** fade-in (`opacity 0→1`) + slide-up (`translateY(8px)→0`).
- **Streaming text:** cursor pulse (`animate-pulse` on tail element).
- **Settings toggle:** instant color swap (no animation — feels responsive).

### Performance
- Animate exclusively `transform` and `opacity`.
- Never animate `top`, `left`, `width`, `height`.
- No `window.addEventListener('scroll', ...)` — use IntersectionObserver or CSS.
- No `requestAnimationFrame` touching React state.

### Reduced Motion
- Honor `prefers-reduced-motion: reduce`.
- All animations collapse to instant/static under reduced motion.
- Spring → instant transition.
- Fade-in → static visible.

---

## 7. Anti-Patterns (Banned)

### Typography
1. 🚫 **Inter font** — No CJK support, LLM default tell.
2. 🚫 **Serif fonts** — Not for knowledge tools (editorial exception: none here).
3. 🚫 **Mixed-family emphasis** — italic/bold of same font only.

### Color
4. 🚫 **Pure black `#000000`** — Use warm-900 `#1c1917`.
5. 🚫 **Pure white `#ffffff`** — Page bg is warm-50 `#faf7f5`.
6. 🚫 **Cold gray `gray-*`** — Use `warm-*` throughout. No gray/zinc/slate/stone mixing.
7. 🚫 **AI purple/blue neon gradient** — Banned entirely. Accent is orange.
8. 🚫 **Multi accent colors** — Max 1 accent (orange-500). Status/type colors are not accents.

### Layout
9. 🚫 **3 equal card columns** — Knowledge varies, grids must be asymmetric.
10. 🚫 **Centered everything** — Sidebar already defines asymmetry.
11. 🚫 **Shadow-heavy cards** — Use borders for hierarchy, not shadow elevation.
12. 🚫 **Eyebrow spam** — No `text-[11px] uppercase tracking-[0.18em]` labels above every header.

### Content
13. 🚫 **Emoji as UI** — No emoji in buttons, labels, badges. Brand mark 🔥 acceptable in logo area.
14. 🚫 **Fake precise numbers** — No `92%`, `4.1x` unless from real data.
15. 🚫 **AI copy clichés** — "Elevate", "Seamless", "Unleash", "Next-Gen" banned.
16. 🚫 **Generic placeholder names** — "John Doe", "Acme", "Nexus" banned.

### Button & CTA
17. 🚫 **White button + white text** — WCAG AA contrast mandatory.
18. 🚫 **Wrapped button text at desktop** — CTAs fit one line.

### Implementation
19. 🚫 **`h-screen` for content sections** — Use `min-h-[100dvh]`.
20. 🚫 **`calc()` percentage math** — Use CSS Grid.
21. 🚫 **`window.addEventListener('scroll')`** — Use IntersectionObserver.
