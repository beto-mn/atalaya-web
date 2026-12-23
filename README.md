# atalaya-web

Atalaya frontend: personal dashboard for finances, tech radar, and second-brain chat. A static app (Vite, React and TypeScript) that talks to the API of [`atalaya-core`](https://github.com/beto-mn/atalaya-core).

## Architecture

Atalaya runs locally, on the owner's machine. At a high level, `atalaya-web` is one part of a two-repo system:

- **UI:** a static app built with Vite. The build output is plain files, with no server code.
- **Serving:** a `web` service in the Docker Compose file of `atalaya-core/deploy/` will build the image from this repo's `Dockerfile`. Its web server will serve the static files, forward `/api/*` to the `api` service and return `index.html` for any other path, and only `127.0.0.1:9000` will be published. That deployment configuration, including the proxy, belongs to `atalaya-core/deploy/`, not to this repo, and it does not exist in core yet: it is a contract that core adds later.
- **Data:** the app consumes the API exposed by `atalaya-core`. The browser only calls its own origin (`/api/...`), so there is no CORS.
- **Types:** the API types in `src/api/schema.d.ts` are generated from the OpenAPI schema of core and committed, so the build does not need core running.

The app opens on Inicio, the summary of the modules, or on the content radar when the URL carries any parameter of the radar (see [The URL](#the-url)). A floating sidebar opens Inicio and the radar; the other modules are marked "Pronto" and cannot be opened.

- `src/App.tsx`: the shell. The sidebar and the content area, which paints the page background (the glass bar takes its tone from the first ancestor that does). It picks the first view from the URL and, with no router, goes to Inicio by clearing the radar's parameters from the URL.
- `src/home/`: Inicio. `HomePage` asks for `GET /api/radar/summary` once and shows its states (loading, error with "Reintentar", empty with no captures, and with data). With data it draws the cards Por revisar, Pegaron · 7 días and Ideas (`SummaryCards`), the list "Lo que más pegó · 7 días" (`TopHits`, each row opens the original in another tab) and, only when a source failed or the sources file cannot be read, the red strip (`SourceAlert`). Each card and the strip open the radar with its filters, from the filters of `src/radar/`. Every figure is a field of the summary: the app adds nothing up from lists.
- `src/radar/RadarPage.tsx`: the radar view. The glass bar has Nuevos, Ideas, Descartados and Todos, each with the number of items that meet the filters (one `GET /api/radar/items` per section, read from its `total`), and Fuentes. `ItemsView` has the filters, the list with its states (loading, error, empty with no captures, empty under the filters, with data and the end of the list) and the pagination: pages of 50 by cursor with "Cargar 50 más". `SourcesView` is the status of every source, and `SourceStrip` the warning over the list when a source failed.
- `src/api/radar.ts`: the client of `GET /api/radar/items`, `PATCH /api/radar/items/{id}`, `GET /api/radar/sources` and `GET /api/radar/summary`. It checks the shape of every response at runtime and reports core's `{"error_code": ...}` as an `ApiError`.
- `src/radar/`: TanStack Query hooks (items by cursor, counts, sources, and an optimistic update of an item's state and note), the filters and order of the view, and the actions on an item: open the original in another tab, save as an idea (with an optional note, editable later from the item), discard and undo. A change shows at once and goes back, with a toast and "Reintentar", if core refuses.

### The URL

The view lives in the URL query string, read and written with the browser's history API and no router, so a view can be shared or reloaded. A parameter that is missing or not valid gives its default. A URL with any of the parameters below opens the radar; one with none opens Inicio, and going to Inicio clears them.

| Parameter   | Values                                                                                       | Default           |
| ----------- | -------------------------------------------------------------------------------------------- | ----------------- |
| `seccion`   | `ideas`, `descartados`, `todos`, `fuentes`                                                   | Nuevos (no value) |
| `fecha`     | `24h`, `30d`, `todo`                                                                         | 7 days (no value) |
| `market`    | `us`, `cn`, `mx`                                                                             | all               |
| `platform`  | `youtube`, `web`, `google_trends`, `instagram`, `tiktok`, `linkedin`, `x`, `creative_center` | all               |
| `account`   | an account of the sources                                                                    | all               |
| `format`    | `long_video`, `short`, `article`, `podcast`, `post`, `carousel`, `trend`                     | all               |
| `hits_only` | `true`                                                                                       | off               |
| `sort`      | `hits` (the default, recent, is not written)                                                 | `recent`          |

The date is a preset, not a date: the `since` that core takes is computed from the clock when each request is made, so a shared URL keeps meaning "the last 7 days". The section is translated to core's `state` (`unreviewed`, `idea`, `discarded`, or none for Todos); Fuentes does not list items, but the bar still asks for the counts of the other sections.

## Requirements

- Node.js 26.15.0 or later, with npm
- [gitleaks](https://github.com/gitleaks/gitleaks), to scan for secrets (needed by the git hooks)

## Setup

```sh
npm ci
```

This also installs the git hooks (see [Git hooks](#git-hooks)).

## Development

Start core locally (see its README) so it listens on `127.0.0.1:8000`, then run:

```sh
npm run dev
```

Vite serves the app on <http://localhost:5173> and forwards every `/api` request to core at `http://127.0.0.1:8000`. The browser never calls core on a different origin.

Writes do not work from there: core checks the `Origin` of every `PATCH` and only accepts the one the Compose deployment serves (<http://127.0.0.1:9000>), so saving an idea, discarding or editing a note from the Vite server on :5173 gets a 403, and the view shows the change going back with its error toast. To try the writes, open the app served by the Compose file of `atalaya-core/deploy/` (the `web` service, on port 9000).

## API types

After the API of core changes, start core locally and regenerate the types:

```sh
npm run gen:api
```

Commit the updated `src/api/schema.d.ts`. It is generated from `http://127.0.0.1:8000/api/openapi.json`; do not edit it by hand.

The lists of allowed values that the code needs at runtime (for example the markets and platforms of the radar) are declared against these types, so the type check fails when a regenerated type and its list differ.

## UI

The visual system, the shell and the radar components.

- **Tokens.** `src/theme/tokens.css` defines every color as a custom property: the dark values on `:root` and the light ones under `[data-mode="light"]`. Set `data-mode="light"` on `<html>` (or on any element, to change only its subtree) to switch; without it the dark values apply. `src/index.css` exposes them to Tailwind (`bg-surface`, `text-text-muted`, `border-border`, `text-nav-active-icon`, `shadow-glass`...), together with the radius scale (`rounded-sm|md|lg|xl|full`), the font families (`font-sans`, `font-mono`, `font-display`) and the text scale (`text-xs` 11 px to `text-3xl` 32 px). The fonts (IBM Plex Sans and Mono, Michroma) are bundled with the app through `@fontsource` packages.
- **Components.** `src/shell/` has the sidebar (`SidebarLed`), the glass bar (`GlassBar` and `BarItem`) and the detection of WebGL2 and reduced motion (`capabilities.ts`). `src/radar/` has the radar row (`RadarItem`), `PlatformMark` and `OutlierBox`; the row takes the fields of core's radar item as they come, including the `null` ones a manual capture leaves. The filter chips (`FilterSelect`, with its menu), the note editor, the toast, the empty state and the skeletons are in `src/radar/` too, in plain CSS: only the glass bar can use WebGL.
- **Liquid Glass.** `src/components/liquid-glass/` is the `card` piece of [Liquid Glass](https://liquidglass.onemorethink.dev) (MIT), copied verbatim with `npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/card.json` and kept with its MIT notice. It is third-party code: do not edit it. The CLI strips the header comment (which carries the MIT notice) from three of the four files, so after running it again restore each file from the registry's JSON. It is excluded from ESLint and Prettier, and `tsconfig.vendor.json` type-checks it without `noUncheckedIndexedAccess`, which the copied code does not satisfy (hence `npm run typecheck` runs `tsc -b`, so that project can emit its declarations).
- **Glass bar.** `GlassBar` draws the WebGL glass (clear glass, a 3 px frost and the `glass-fill` tint: white at 12 % in light mode, none in dark mode) only when WebGL2 is available and the user has not asked for reduced motion. The glass removes the fill, border, shadow and backdrop filter of its host, so the design's edge (`glass-edge`, with the inner `highlight`) and shadow are child elements of the bar. Otherwise the bar is drawn in plain CSS (`glass-fill`, a 3 px backdrop blur and the same edge and shadow), which is also what jsdom and the tests get. The design's refraction and depth are not mapped: the glass keeps its defaults, so check the look by eye. Lists never use WebGL: the radar rows are flat.
- **Motion.** The sidebar's change of item lasts 240 ms in four steps and cuts straight to the new item under `prefers-reduced-motion`.

## Quality gates

Run each gate from the repo root. CI runs the same commands (plus the build) and a gitleaks scan on every pull request.

| Gate           | Command                                  |
| -------------- | ---------------------------------------- |
| Lint           | `npm run lint`                           |
| Format         | `npm run format` (`format:write` to fix) |
| Types (strict) | `npm run typecheck`                      |
| Tests          | `npm test`                               |
| Build          | `npm run build`                          |
| Secrets        | `gitleaks dir . --no-banner --redact`    |

## Git hooks

The hooks check branch names, commit messages and the quality gates before code leaves your machine. They use [Husky](https://typicode.github.io/husky/), a dev dependency that `npm ci` and `npm install` set up through the `prepare` script. There is nothing else to install per clone. The hooks call `npm` and `gitleaks`, so both must be on your `PATH` when git runs.

| Hook                 | What it runs                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| `pre-commit`         | Branch name, `npm run lint`, `npm run format`, `npm run typecheck` and gitleaks on the staged changes. |
| `commit-msg`         | Commit message format and gitmoji.                                                                     |
| `prepare-commit-msg` | Rewrites the message of a local merge as `🔀 merge(<origin>): into <destination>`.                     |
| `pre-push`           | `npm run lint`, `npm run format`, `npm run typecheck`, `npm test` and gitleaks on the history.         |

Hooks do not run on `hotfix/` branches. The hook scripts live in [`scripts/hooks/`](scripts/hooks) and the hooks themselves in [`.husky/`](.husky).

### Branch names

`<type>/ata-<n>-<word>`: one of the types `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `ci`, `build`, `perf`, `style` or `hotfix`, the issue number, and a single word of up to 15 characters in `[a-z0-9]`. For example, `feat/ata-12-expenses`. `main` and `master` are not validated.

### Commit messages

`<gitmoji> <type>(<scope>): <subject>`

- The scope is optional and free text. There is no `!` breaking-change marker, and the subject can start with any letter case.
- The gitmoji is optional in commits. If present, it must match the type.
- Types and gitmojis: ✨ `feat`, 🐛 `fix`, 🔧 `chore`, 📝 `docs`, ♻️ `refactor`, ✅ `test`, 👷 `ci`, 🏗️ `build`, ⚡️ `perf`, 🎨 `style`, ⏪ `revert`, 🔀 `merge`. Each gitmoji is also accepted without its variation selector.

For example: `✨ feat(api): add monthly expenses endpoint`.

### Pull request titles

The `PR title` workflow applies the same rules to the title, with two additions: the gitmoji is required, and the title ends with the issue ID, `(ATA-<n>)`, equal to the ID in the branch name. For example: `✨ feat(api): add monthly expenses endpoint (ATA-12)`.

## Docker

```sh
docker build -t atalaya-web .
```

The image holds the built static files in a minimal nginx image. It has no proxy configuration of its own. The Compose file and proxy configuration that will run it are meant to come from `atalaya-core/deploy/`, which core does not provide yet, so today the image only serves the static files.

## Contributing

- **Branch, commits and pull request title:** follow the standard in [Git hooks](#git-hooks).
- **Merge:** use _Create a merge commit_ (no squash, no rebase).
- **Rules:** the project rules (engineering and review) are in [`AGENTS.md`](AGENTS.md).
