# Design System: 养火 (Yanghuo)

> Single source of truth for all visual decisions.
> Based on taste-skill methodology (Leonxlnx/taste-skill).
> Every component references tokens defined here — never raw hex or arbitrary spacing.

---

## 0. 初版条件（Hard Constraints）

初版必须遵守的硬性设计约束，不可妥协：

1. **深色主题**：页面底色使用黑色/深灰/深棕，营造"夜晚篝火"氛围。火焰在黑暗中才显眼。
2. **输入框统一**：所有输入框（QuickInput、SearchBar、聊天输入、设置输入）使用同一套样式——深色底 + 细边框 + focus 橙色 ring。
3. **条目用深色**：火花卡片、对话气泡、设置面板等条目使用深灰/深棕底色，不用白色。
4. **橙色火焰为唯一亮色**：强调色只用 orange-500，在深色背景上形成"火光"效果。
5. **无白色块**：整个页面不允许出现纯白或浅色大面积色块。白色仅用于文字。

---

## 1. Visual Theme & Atmosphere

- **Density:** Gallery Airy (3/10) — Eastern minimalism, generous whitespace
- **Variance:** Offset Asymmetric (7/10) — knowledge nodes do not live in equal boxes
- **Motion:** Fluid Spring (7/10) — fire growth feel, organic transitions

**Design Read:** *A warm knowledge companion in dark mode. The interface feels like sitting by a campfire at night — the fire (orange accent) is the only bright element against deep darkness. Calm, focused, intimate. Not cold productivity, not flashy AI.*

**Fire metaphor across the product:**
- 微火 (Ember): A single captured thought, fragile, needs tending
- 小火 (Small Fire): An idea growing, gathering fuel (references, discussions)
- 篝火 (Bonfire): A mature knowledge system, burning bright

---

## 2. Color Palette & Roles

### Page & Surface (Dark theme — black/gray/brown)

| Token | Tailwind | Hex | Role |
|-------|----------|-----|------|
| `bg-page` | `zinc-950` | `#09090b` | Page background (deepest) |
| `bg-sidebar` | `zinc-900` | `#18181b` | Sidebar background |
| `bg-surface` | `zinc-800` | `#27272a` | Card, panel, input background |
| `bg-surface-hover` | `zinc-700` | `#3f3f46` | Hover state for surfaces |
| `bg-input` | `zinc-800` | `#27272a` | Input field background |
| `text-primary` | `zinc-100` | `#f4f4f5` | Body text |
| `text-secondary` | `zinc-400` | `#a1a1aa` | Secondary text |
| `text-muted` | `zinc-500` | `#71717a` | Captions, placeholders |
| `border-default` | `zinc-700` | `#3f3f46` | Dividers, input borders |
| `border-subtle` | `zinc-800` | `#27272a` | Subtle separators |

### Fire Accent (Single accent — orange flame, the only bright element)

| Token | Tailwind | Hex | Role |
|-------|----------|-----|------|
| `accent` | `orange-500` | `#f97316` | Primary CTAs, focus rings, active states |
| `accent-hover` | `orange-400` | `#fb923c` | Button hover (lighter on dark bg) |
| `accent-subtle` | `orange-500/15` | — | Selected background (translucent) |

### Fire Status Colors (Spark lifecycle)

| Status | Tailwind | Hex | Meaning |
|--------|----------|-----|---------|
| `ember` | `amber-500` | `#f59e0b` | 微火 — new spark, fragile |
| `small_fire` | `orange-500` | `#f97316` | 小火 — growing |
| `bonfire` | `red-500` | `#ef4444` | 篝火 — mature |

### Type Colors (Spark type labels)

| Type | Tailwind | Hex | Meaning |
|------|----------|-----|---------|
| `knowledge` | `blue-400` | `#60a5fa` | 知识型 |
| `creative` | `purple-400` | `#c084fc` | 创意型 |

### Chat Bubbles

| Role | Background | Text | Border |
|------|-----------|------|--------|
| User | `orange-500/20` | `orange-100` | `orange-500/30` |
| Assistant | `zinc-800` | `zinc-100` | `zinc-700` |

### Constraints
- Max 1 accent color (orange-500). Status/type colors are informational, not accent competition.
- Saturation < 80% for all colors except status badges.
- No pure white `#ffffff` blocks. White only for text on dark backgrounds.
- No pure black `#000000` — use zinc-950 `#09090b`.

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

### 输入框统一规范（所有输入框必须遵守）

参照 QuickInput 和 SearchBar 的样式，所有输入框使用统一规范：

```
bg-zinc-800 text-zinc-100 placeholder-zinc-500
border border-zinc-700 rounded-lg
focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none
```

适用：QuickInput 输入框、SearchBar、聊天 textarea、设置页所有 input。

### Sidebar

- Fixed width `w-80` (320px) on desktop.
- Background: `bg-zinc-900`, border-right: `border-r border-zinc-800`.
- Header: `p-4 border-b border-zinc-800`.
- Scroll area: `flex-1 overflow-y-auto`.

### SparkCard

- **No shadow.** Use `border-b border-zinc-800` for separation.
- Background: `bg-zinc-900` (matches sidebar).
- Padding: `p-4`.
- Hover: left border accent `border-l-2 border-l-orange-500`, bg shift `hover:bg-zinc-800`.
- Title: `font-semibold text-base text-zinc-100 truncate`.
- Meta row: `mt-2 flex gap-2 text-xs text-zinc-500`.

### SparkStatusBadge

- Pill shape: `inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium`.
- Background: `bg-zinc-800`.
- Text color matches status level: `text-amber-500` (ember) / `text-orange-500` (small_fire) / `text-red-500` (bonfire).
- No emoji in badge.

### SparkTypeBadge

- Same pill structure as StatusBadge.
- Knowledge: `text-blue-400`.
- Creative: `text-purple-400`.

### QuickInput

- Layout: 输入框独占一行，类型按钮+创建按钮在第二行。
- Text input: `bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none w-full`.
- Type toggle: pill buttons, active fill `bg-blue-500 text-white` (知识) / `bg-purple-500 text-white` (创意), inactive `bg-zinc-800 text-zinc-400 hover:bg-zinc-700`.
- Submit: `bg-orange-500 text-white rounded-lg px-4 py-1.5 text-xs font-medium hover:bg-orange-400`.

### SearchBar

- Container: `bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-1.5 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20`.
- Input: `bg-transparent text-sm text-zinc-100 placeholder-zinc-500 outline-none flex-1`.
- Icon: `text-zinc-500`.

### DiscussionView — Chat Area

- Header: `px-6 py-4 border-b border-zinc-800`（继承 zinc-950 背景）。
- Message area: `flex-1 overflow-y-auto px-6 py-4`（继承 zinc-950 背景）。
- User bubble: `bg-orange-500/20 text-orange-100 border border-orange-500/30 rounded-2xl max-w-[80%] px-4 py-3 text-sm` right-aligned。
- Assistant bubble: `bg-zinc-800 text-zinc-100 border border-zinc-700 rounded-2xl max-w-[80%] px-4 py-3 text-sm` left-aligned。
- Source links: nested inside bubble, `mt-2 pt-2 border-t border-zinc-700`, blue-400 links。
- Input area: `border-t border-zinc-800 px-6 py-4`（继承 zinc-950 背景）。
- Textarea: `bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-xl resize-none text-sm focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none`。

### Depth Selector

- Horizontal pill group: `flex gap-2`.
- Active pill: `bg-orange-500 text-white`.
- Inactive pill: `bg-zinc-800 text-zinc-400 hover:bg-zinc-700`.
- Shape: `px-3 py-1.5 rounded-full text-sm font-medium`.

### Settings Page

- Max width: `max-w-2xl mx-auto p-6`.
- Sections: `space-y-8`.
- Section header: `text-sm font-semibold text-zinc-300 uppercase tracking-wide`.
- Input: `bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none`.
- Active toggle: `bg-orange-500 text-white`.
- Inactive toggle: `bg-zinc-800 text-zinc-400 hover:bg-zinc-700`.

### Empty States

- Centered composition: `text-center text-zinc-500 py-12`.
- Large muted element first, then headline, then hint text.
- Example: spark list empty → "🔥" emoji as brand element → "记录你的第一个想法吧".

### Loading / Init States

- Skeleton shimmer: `bg-zinc-800 animate-pulse rounded-lg`.
- Initialization screen: centered brand mark + muted text "正在初始化...".
- Error screen: red-tinted summary, gray detail.

### RelateModal

- Overlay: `bg-black/50`.
- Panel: `bg-zinc-900 border border-zinc-700 rounded-xl`.
- Search input: 同输入框统一规范。
- Spark item: `hover:bg-zinc-800`, selected: `bg-orange-500/10 border border-orange-500/30`.
- Relation type: `hover:bg-zinc-800`, selected: `bg-orange-500/10 border border-orange-500/30`.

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
2. 🚫 **Serif fonts** — Not for knowledge tools.
3. 🚫 **Mixed-family emphasis** — italic/bold of same font only.

### Color
4. 🚫 **Pure white blocks** — No `bg-white` anywhere. White only for text.
5. 🚫 **Light backgrounds** — No warm-50, gray-50, etc. Dark theme only.
6. 🚫 **Cold gray `gray-*`** — Use `zinc-*` throughout.
7. 🚫 **AI purple/blue neon gradient** — Banned entirely. Accent is orange.
8. 🚫 **Multi accent colors** — Max 1 accent (orange-500).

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
