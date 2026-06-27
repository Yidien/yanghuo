# CLAUDE.md

This file provides guidance to kscc (claude.ai/code) when working with code in this repository.

## Project Overview

**养火 (Yanghuo)** is a cross-platform knowledge management app built around the metaphor of tending a campfire: capture fragile sparks (念头), gather fuel (references, discussions), grow them into bonfires (mature knowledge). Built with React 19 + TypeScript + Vite, packaged for Android/iOS via Capacitor, with a web fallback using jeep-sqlite.

All UI is in Chinese. Single-developer project.

## Commands

All commands run from `yanghuo/`:

```bash
npm run dev        # Vite dev server (web)
npm run build      # tsc -b && vite build → outputs dist/
npm run lint       # ESLint
npm run preview    # Vite preview of production build
```

No test runner is configured. Type errors surface only via `tsc -b` during `npm run build`.

### Native (Capacitor) workflow

```bash
npm run build              # Build web assets to dist/
npx cap sync               # Sync dist/ to native platforms
npx cap open android       # Open Android Studio
```

`capacitor.config.ts` sets `appId: com.yanghuo.app`, `webDir: dist`.

## Architecture

### Platform abstraction (web vs. native)

The app runs on both web and Capacitor-native (Android/iOS). Every service that touches platform APIs must branch on `Capacitor.isNativePlatform()`:

- **DB**: native uses `@capacitor-community/sqlite`; web uses `jeep-sqlite` custom element + IndexedDB-backed store (initialized in `src/main.tsx` before React mounts).
- **HTTP/files**: `services/httpClient.ts` and `services/fileSystem.ts` provide native (CapacitorHttp / Filesystem) vs. web (fetch / localStorage) paths. Native HTTP bypasses CORS.
- **LLM streaming**: `services/llm.ts` uses `fetch` on both platforms — Capacitor handles CORS natively, no streaming via CapacitorHttp.

When adding a new service that calls native APIs, follow this branching pattern.

### Database (dual source of truth — critical)

`src/db/schema.ts` defines the Drizzle ORM schema, but the runtime creates tables via **raw SQL DDL strings** in `src/db/client.ts` (`CREATE_TABLES` array, called inside `initDb()`). Drizzle is used in `sqlite-proxy` mode for query building only — **no migrations run**.

**When changing the schema, edit BOTH files**: update `schema.ts` (Drizzle types for queries) AND the matching `CREATE TABLE` string in `client.ts` (actual DDL). They can silently drift. The `drizzle.config.ts` pointing at `./data/yanghuo.db` is not used at runtime — the database name `'yanghuo'` is hardcoded in `client.ts`.

FTS5 full-text search uses a separate `sparks_fts` virtual table that must be manually synced via `syncSparkFTS()` on every spark insert/update/delete (see `sparkStore.ts`). FTS5 failures are caught and logged — search falls back to in-memory title/tag filtering.

### State (Zustand stores)

Three stores in `src/stores/`, all using `create()` with async DB operations:

- `sparkStore.ts` — Sparks CRUD, spark relations, FTS search. Soft-delete via `deletedAt` timestamp; purges records older than 30 days on `loadSparks()`.
- `discussionStore.ts` — Discussions per spark, streaming chat orchestration, archive trigger. Holds `streaming`/`streamingContent` state during SSE.
- `settingsStore.ts` — API keys (encrypted), provider selection, default depth. `getActiveApiKey()` resolves the active provider's key.

Stores import each other via `useXxxStore.getState()` to avoid React hook rules in async contexts.

### LLM + context pipeline (`sendMessage` flow)

When the user sends a message in a discussion, `discussionStore.sendMessage()` orchestrates:

1. **Multi-source search** (`services/search/orchestrator.ts`) — fires N search providers in parallel, each with a 3s timeout, gated by `depthLevel`:
   - `eli5` (小白): Wikipedia, Baidu Baike, StackExchange, Tavily/Brave (if keys)
   - `textbook` (教科书): adds SemanticScholar, alphaXiv, GitHub
   - `research` (研究): adds arXiv, OpenAlex, CORE, HackerNews, Reddit, WolframAlpha

2. **Local knowledge context** (`services/localContext.ts`) — `buildFullLocalContext()` runs in parallel with search, combining:
   - **Related sparks** (1-hop via `spark_relations`) — always included
   - **FTS-matched sparks** from the user's local library + their `content_cards`

3. Both are concatenated into a system prompt prefix, then `services/llm.ts` streams the response. The assistant message records `sources` (external) and `localSparkIds` (internal) so the UI can render citations.

### Archive flow (knowledge extraction)

`ArchiveButton` triggers `archiveDiscussion()` → `services/archive.ts` calls the LLM with a strict JSON-output prompt, parses with multiple fallback strategies (direct parse → code-block extraction → JSON-object regex → raw-text fallback), and stores the result as a `ContentCard` with `sourceType: 'discussion_archive'`. Archived ContentCards then become local context for future discussions — closing the loop.

### API key encryption

`services/crypto.ts` uses AES-GCM via Web Crypto API, deriving a key from a browser fingerprint (`navigator.language` + `hardwareConcurrency`) + fixed salt. **Not production-grade** — the file's own comment says so. `settingsStore` always routes API keys through `encryptKey`/`decryptKey`. Decryption falls back to base64 then plaintext for backward compat with pre-encryption data.

### Design system (enforced)

`docs/DESIGN.md` is the single source of truth for visual decisions. Critical rules:

- **Dark theme only.** Page = `zinc-950`, surfaces = `zinc-900`/`zinc-800`. No `bg-white` anywhere. White is text-only.
- **Single accent: `orange-500`.** No AI purple/blue gradients. Status colors (ember=amber, small_fire=orange, bonfire=red) and type colors (knowledge=blue-400, creative=purple-400) are informational, not accent competition.
- **Use `zinc-*` not `gray-*`** throughout.
- **Unified input style** (all inputs — search, chat, settings): `bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-lg focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none`.
- **Fonts**: Noto Sans SC + JetBrains Mono. Inter is banned.
- **Layout**: `min-h-[100dvh]` not `h-screen` for content (iOS Safari address bar). Sidebar uses `h-screen` (structural chrome, acceptable exception).
- **No 3-equal-card columns** — sparks vary by status, grids must be asymmetric.
- **Animations**: only `transform`/`opacity`. Animations defined as Tailwind v4 `@theme` tokens in `src/index.css` (`--animate-spark-enter`, `--animate-message-enter`, `--animate-page-enter`, `--animate-fade-in`).

## Conventions

### Adding a new search provider

1. Create `src/services/search/<name>.ts` exporting `searchX(query: string, apiKey?: string): Promise<SearchResult[]>`. Always return `[]` on failure (never throw — orchestrator treats failure as empty results).
2. Register in `orchestrator.ts` `add(...)` call, gated by `depth` if appropriate.
3. Tag results with the right `source` enum: `'web' | 'paper' | 'knowledge' | 'community' | 'code' | 'compute'` — this drives the colored badge in the UI.

### Adding a new LLM provider

1. Add endpoint to `PROVIDER_ENDPOINTS` in `services/llm.ts` (and the duplicate in `services/archive.ts` `getEndpoint()`).
2. Add field to `Settings` interface in `src/types/index.ts`.
3. Add key to `ENCRYPTED_FIELDS` set + `DEFAULT_SETTINGS` + `getActiveApiKey()` switch in `settingsStore.ts`.
4. Add UI button in `SettingsPage.tsx` `PROVIDERS` array.

### Soft-delete pattern

Sparks use `deletedAt: string | null`. `deleteSpark()` sets the timestamp and removes from local state; `loadSparks()` purges records older than 30 days on next load. Relations are cascaded in the schema but cleaned from local state immediately.

### Error handling philosophy

Most async store operations catch errors internally, log to console, and continue — DB failures don't crash the UI, they just degrade. The discussion `sendMessage` flow specifically maps HTTP/network errors to user-facing Chinese messages ("API Key 无效", "网络连接已断开", etc.).

## Docs

- `yanghuo/docs/DESIGN.md` — design system (visual decisions, anti-patterns, component specs)
- `docs/superpowers/specs/` — original product specs (competitive research, knowledge-fire design, tech-stack strategy)
- `docs/superpowers/plans/` — phased MVP execution plans
