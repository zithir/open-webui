# Plan: notes-ui — alternative UI for Open WebUI (chat + Obsidian vault)

A separate SvelteKit app living alongside the original Open WebUI frontend. Provides a chat
experience combined with local `.md` notes access (exploring + lightweight editing), primarily
for working inside an Obsidian vault.

Goals:

- Run **alongside** the original UI, not replace it
- **User-mode only**: no admin UI. Admin sees the same interface as a regular user; admin
  changes (models, providers, instance settings) are done in the official app and shared
  through the backend database
- **Distinct visuals** (own design system, still Tailwind)
- Reuse the original codebase (`src/lib`) where useful
- Keep all new code in `notes-ui/` to avoid conflicts when syncing with upstream

## Architecture

```
Browser
 ├── :8080  → FastAPI backend (untouched) serving original UI
 └── :5174  → notes-ui server (vite dev, later vite preview)
                └── proxies /api /ollama /openai /oauth /ws → :8080
                    (same-origin, so auth tokens, cookies, socket.io all work unchanged)
```

No backend changes. No changes to `src/` or any root config. Upstream syncs see only the new
top-level `notes-ui/` directory.

## Directory layout

```
notes-ui/
├── package.json          # own deps: svelte 5, kit 2, tailwind 4, bits-ui, idb...
├── svelte.config.js      # adapter-static (fallback: index.html)
├── vite.config.ts        # proxy block copied from root; $lib override alias
├── tsconfig.json
├── tailwind.css          # own design tokens (@theme), distinct from original
└── src/
    ├── routes/           # new routes
    └── lib/
        ├── vault/        # File System Access API layer (open vault, tree, read/write .md)
        ├── chat/         # new chat components
        └── ...           # new components (distinct visual identity)
```

## Import strategy for original code

- Alias `$owui/*` → `../src/lib/*` in `vite.config.ts` + `tsconfig.json` for APIs, stores,
  utils, types.
- **Critical spike first:** files under `../src/lib` import each other via `$lib/...`, which
  SvelteKit resolves to *notes-ui's* `src/lib`.
  - Plan A: `resolve.alias` mapping `$lib` → `../src/lib` (user aliases usually take
    precedence over SvelteKit's injected one).
  - Plan B if that fails: a thin re-export shim in `notes-ui/src/lib`, or selectively
    vendoring `$lib`-free modules.
- Deps used by imported original code resolve from root `node_modules` naturally (module
  resolution walks up from `../src/lib`) — no npm workspaces or duplicated installs needed.

## Vault access (Obsidian)

- Pure web, File System Access API (`showDirectoryPicker()`), Chromium browsers.
- Persist directory handle in IndexedDB (`idb`) for session-persistent vault reopen.
- Vault module: recursive `.md` tree (filter `.obsidian/`, `node_modules/`), markdown
  preview, lightweight editing with save-back to disk.
- Chat integration: attach note content as message context; optionally upload to
  `/api/v1/files` when RAG features are wanted.
- A future Tauri wrapper is additive — abstract fs calls behind a small interface so a
  native adapter can drop in later without rework.

## Run modes

| Mode     | Command                                        | Notes                                  |
| -------- | ---------------------------------------------- | -------------------------------------- |
| Dev      | `uvicorn` :8080 + `vite dev` :5174             | HMR, proxy to backend                  |
| Daily use | `vite preview` :5174 (`preview.proxy` + ws)   | Serves `notes-ui/build`                |

Known limitation: OAuth SSO callbacks redirect to the main UI's origin. Simple credential
login works on the alt origin; OAuth users can sign in once via the main UI if needed
(localStorage is per-origin). Revisit only if it matters.

## Phases

1. **Spike (gate)** — DONE
   - `$owui` + `$lib` resolution solved via `kit.files.lib = '../src/lib'` and `kit.alias`
     (`$lib` cannot be overridden by a vite alias — SvelteKit's own aliases are merged first)
   - cross-app component compilation verified (`Spinner.svelte` imported from original code)
   - shared code needs `define: { APP_VERSION, APP_BUILD_HASH }` in vite config (globals it
     expects)
   - dev + preview proxy round-trip verified, SPA fallback verified
   - `svelte-check` gates only notes-ui's own files (original codebase has thousands of
     pre-existing check errors under its own config)
2. **Foundation** — DONE
   - palette tokens in `src/lib/design/palette.css` (single edit point for colors/fonts)
   - fonts: Instrument Sans Variable (UI) + JetBrains Mono (labels/numerals)
   - auth guard via `redirect()` in `+layout.ts` (NOT `goto()` in layout `onMount` — that
     stalls the first render)
   - sign in / sign up (feature-flagged via `/api/config`) / sign out, session store
     reusing `$owui/apis/auths` + shared `user` store
   - dashboard shell: topbar, sidebar, vault + chat placeholders
3. **Vault explorer** — DONE
   - Generic "vault"/folder terminology (no Obsidian branding); opens any folder, indexes
     text files (.md .txt .json .yaml .log ...), skips dot-directories + node_modules
   - `vault/state.svelte.ts`: Svelte 5 runes class (single instance — writable-store module
     graphs fragment under HMR; runes state is deterministic). FS layer in `vault/fs.ts`
     with two adapters: File System Access API (disk, Chromium) and OPFS (fallback for any
     browser + the automated-test vehicle, seeded via `window.__notesSeed` in dev)
   - Explorer: lazy tree, context menus — create file/folder, rename, duplicate, delete,
     copy to…, move to… (folder-picker modal); confirm dialogs for destructive ops
   - Editor: CodeMirror 6, language via `@codemirror/language-data`, one-dark + custom
     theme, Cmd+S + save button, single opened file, unsaved-changes indicator
   - Split view: chat left / notes right, pointer-drag divider (280–760px, persisted),
     fully collapsible with floating re-open tab
   - Context delivery: inline live injection (option B, default; 50k-char truncation,
     editor buffer wins over disk when dirty) + optional upload-to-files mode (A) per
     attachment; agent-side filesystem exploration deferred (needs admin tool registration
     or client-side tool protocol)
   - `@` mention in composer: currently-open note pinned first, filtered as-you-type,
     5 results per page with page indicator, ArrowUp/Down/Enter/Escape keyboard support,
     removable attachment chips above the composer; "attach" from editor header and
     explorer context menu
4. **Chat** — DONE
   - User-mode client only; server-side state (models, providers, chats) is shared with
     the official app — configured there, consumed here
   - Socket.io (`/ws/socket.io`, auth via token, `user-join` on connect) + POST
     `/api/chat/completions` with `session_id`; stream comes back via socket `events`
     (`chat:completion`, `chat:title`, `chat:list`); backend persists chats server-side
   - SSE fallback path: when no socket session is available, the HTTP response itself is
     parsed as `text/event-stream` (same event shapes)
   - Scope delivered: conversations sidebar (search, delete, `chat:list`/`chat:title`
     socket-driven refresh), new-chat flow with server-assigned chat id (URL adopted via
     `history.replaceState`), streaming with auto-scroll, multi-turn context, stop
     (`/api/tasks/chat/{id}/stop`), markdown rendering (marked + DOMPurify)
   - Gotchas: mutate only the proxied message objects after assignment (raw refs don't
     trigger UI updates); `loadSession()` must run on full page loads (guard only checks
     token); `chatId` prop is captured in `onMount` (routes remount per chat, so that is
     sufficient)
5. **Polish** — pending (user-level only; no admin surfaces)

Design direction (phase 2): editor-adjacent aesthetic — denser layout, own type scale and
accent palette, dark-first — as a differentiator from Open WebUI's rounded card style.

## Risks

- `$lib` aliasing (mitigated by spike + fallbacks)
- Backend API changes from upstream may occasionally break `$owui` imports — `svelte-check`
  in notes-ui surfaces these at sync time
- File System Access API is Chromium-only; acceptable initially, revisit via Tauri if
  Safari/Firefox support or deep vault features (backlinks, watch-mode sync) become needed
