# atalaya-web

Atalaya frontend: personal dashboard for finances, tech radar, and second-brain chat. A static app (Vite, React and TypeScript) that talks to the API of [`atalaya-core`](https://github.com/beto-mn/atalaya-core).

## Architecture

Atalaya runs locally, on the owner's machine. At a high level, `atalaya-web` is one part of a two-repo system:

- **UI:** a static app built with Vite. The build output is plain files, with no server code.
- **Serving:** a `web` service in the Docker Compose file of `atalaya-core/deploy/` will build the image from this repo's `Dockerfile`. Its web server will serve the static files, forward `/api/*` to the `api` service and return `index.html` for any other path, and only `127.0.0.1:9000` will be published. That deployment configuration, including the proxy, belongs to `atalaya-core/deploy/`, not to this repo, and it does not exist in core yet: it is a contract that core adds later.
- **Data:** the app consumes the API exposed by `atalaya-core`. The browser only calls its own origin (`/api/...`), so there is no CORS.
- **Types:** the API types in `src/api/schema.d.ts` are generated from the OpenAPI schema of core and committed, so the build does not need core running.

The app opens on Inicio, the summary of the modules, or on the content radar when the URL carries any parameter of the radar (see [The URL](#the-url)). A floating sidebar opens Inicio and the radar; the other modules are marked "Pronto" and cannot be opened. Below 768 px the shell is the mobile one: a floating tab bar at the bottom (Radar, Tech Radar, Inicio, Finanzas and Más) replaces the sidebar, with the same rules for what can be opened. 768 px and up is unchanged.

- `src/App.tsx`: the shell. The sidebar (or, below 768 px, the tab bar) and the content area, which paints the page background (the glass bar takes its tone from the first ancestor that does). It picks the first view from the URL and, with no router, goes to Inicio by clearing the radar's parameters from the URL.
- `src/home/`: Inicio. `HomePage` asks for `GET /api/radar/summary` once and shows its states (loading, error with "Reintentar", empty with no captures, and with data). With data it draws the cards Por revisar, Pegaron · 7 días and Ideas (`SummaryCards`), the list "Lo que más pegó · 7 días" (`TopHits`, each row opens the original in another tab) and, only when a source failed or the sources file cannot be read, the red strip (`SourceAlert`). Each card and the strip open the radar with its filters, from the filters of `src/radar/`. Every figure is a field of the summary: the app adds nothing up from lists.
- `src/radar/RadarPage.tsx`: the radar view. The glass bar has Nuevos, Ideas, Descartados and Todos, each with the number of items that meet the filters (one `GET /api/radar/items` per section, read from its `total`), and Fuentes. `ItemsView` has the filters, the list with its states (loading, error, empty with no captures, empty under the filters, with data and the end of the list) and the pagination: pages of 50 by cursor with "Cargar 50 más". `SourcesView` is the status of every source, and `SourceStrip` the warning over the list when a source failed.
- **Order and priority.** Nuevos opens ordered by priority (`sort=priority`): core orders the list from the highest score down and leaves the items still waiting for a judgment at the end, and the view does not sort again. The "Orden" menu of Nuevos offers Puntaje, Recientes and Más pegaron; the other sections open by Recientes and offer only Recientes and Más pegaron. Only Nuevos draws the priority of its rows: a score ring (the rounded score in the middle, an arc of `score / 100` of the turn, and the state under it: "prioridad", "sin datos de desempeño" or "pendiente de juicio"), a line with the pillar, the reason and an info button that opens the help ("Es una guía, no una predicción"; Escape or a click outside closes it). An item without a judgment has no score: its ring shows "—" with no arc. A judged item whose pillar or reason is `null` leaves that part out. The score is a heuristic to rank the list, not a probability: its weights are calibrated later with the owner's own metrics.
- `src/api/radar.ts`: the client of `GET /api/radar/items`, `GET /api/radar/items/{id}`, `POST /api/radar/items` (the manual capture), `PATCH /api/radar/items/{id}`, `GET /api/radar/sources` and `GET /api/radar/summary`. It checks the shape of every response at runtime and reports core's `{"error_code": ...}` as an `ApiError` with its HTTP status. A `409` of the capture whose body says which item has the link is a `DuplicateItemError`.
- `src/radar/`: TanStack Query hooks (items by cursor, counts, sources, and an optimistic update of an item's state and note), the filters and order of the view, and the actions on an item: open the original in another tab, save as an idea (with an optional note, editable later from the item), discard and undo. A change shows at once and goes back, with a toast and "Reintentar", if core refuses.
- `src/radar/capture/`: the manual capture of a link ("Capturar link", the primary button of the glass bar). The form asks for the URL, the platform (the five that have no API: Instagram, TikTok, LinkedIn, X and Creative Center) and an optional note of up to 2000 characters. The client only checks that the URL is `https` and that a platform is chosen; core decides the rest: any answer of core other than the `201` and the duplicate `409` (a `422`, a refused origin, a server error) is shown as a notice that the link was rejected. A `409` says the link is already in the radar and offers "Ver elemento": it goes to Todos with every filter and the date off, scrolls to the item and highlights it, asking for it by its id (`GET /api/radar/items/{id}`) when the loaded page does not have it. A capture that ends puts the new item first in the cached lists that would show it, raises their counts by one and does not ask for them again, so the item stays at the top until the next load. The form is a dialog from 768 px up and a bottom sheet below that (`useNarrowViewport`, `BottomSheet`), and only a failure to get any answer from core is shown as a network failure, with "Reintentar".

### The URL

The view lives in the URL query string, read and written with the browser's history API and no router, so a view can be shared or reloaded. A parameter that is missing or not valid gives its default. A URL with any of the parameters below opens the radar; one with none opens Inicio, and going to Inicio clears them.

| Parameter   | Values                                                                                       | Default                              |
| ----------- | -------------------------------------------------------------------------------------------- | ------------------------------------ |
| `seccion`   | `ideas`, `descartados`, `todos`, `fuentes`                                                   | Nuevos (no value)                    |
| `fecha`     | `24h`, `30d`, `todo`                                                                         | 7 days (no value)                    |
| `market`    | `us`, `cn`, `mx`                                                                             | all                                  |
| `platform`  | `youtube`, `web`, `google_trends`, `instagram`, `tiktok`, `linkedin`, `x`, `creative_center` | all                                  |
| `account`   | an account of the sources                                                                    | all                                  |
| `format`    | `long_video`, `short`, `article`, `podcast`, `post`, `carousel`, `trend`                     | all                                  |
| `hits_only` | `true`                                                                                       | off                                  |
| `sort`      | `priority` (Nuevos only), `recent`, `hits`; the default of the section is not written        | Nuevos `priority`, the rest `recent` |

When the section changes, an order the user picked stays if the new section offers it; any other falls to the default of the new section (Nuevos by priority, the rest by recent). A `sort` that the section does not offer (`priority` outside Nuevos) gives its default.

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

Writes do not work from there: core checks the `Origin` of every write (`PATCH` and `POST`) and only accepts the one the Compose deployment serves (<http://127.0.0.1:9000>), so saving an idea, discarding, editing a note or capturing a link from the Vite server on :5173 gets a 403, and the view shows the change going back with its error toast (the capture form shows its failure notice). To try the writes, open the app served by the Compose file of `atalaya-core/deploy/` (the `web` service, on port 9000).

## API types

After the API of core changes, start core locally and regenerate the types:

```sh
npm run gen:api
```

Commit the updated `src/api/schema.d.ts`. It is generated from `http://127.0.0.1:8000/api/openapi.json`; do not edit it by hand.

The lists of allowed values that the code needs at runtime (for example the markets and platforms of the radar) are declared against these types, so the type check fails when a regenerated type and its list differ.

## UI

The visual system, the shell and the radar components.

- **Tokens.** `src/theme/tokens.css` defines every color as a custom property: the dark values on `:root` and the light ones under `[data-mode="light"]`. Set `data-mode="light"` on `<html>` (or on any element, to change only its subtree) to switch; without it the dark values apply. `signal-transparent` is the transparent version of `signal` in each theme: gradients that fade to it keep the hue (a plain `transparent` fades through gray). `src/index.css` exposes them to Tailwind (`bg-surface`, `text-text-muted`, `border-border`, `text-nav-active-icon`, `shadow-glass`...), together with the radius scale (`rounded-sm|md|lg|xl|full`), the font families (`font-sans`, `font-mono`, `font-display`) and the text scale (`text-xs` 11 px to `text-3xl` 32 px). The fonts (IBM Plex Sans and Mono, Michroma) are bundled with the app through `@fontsource` packages.
- **Components.** `src/shell/` has the sidebar (`SidebarLed`), the tab bar of the mobile shell (`TabBarLed`, with `MoreSheet` and the geometry in `tabBarGeometry.ts`), the mobile header (`MobileHeader`, with a place at the right for controls), the bottom sheet (`BottomSheet`), the glass bar (`GlassBar` and `BarItem`), the list of modules (`modules.ts`) and the detection of WebGL2 and reduced motion (`capabilities.ts`). `src/radar/` has the radar row (`RadarItem`), `PlatformMark`, `OutlierBox` and the priority parts that Nuevos adds to the row (`ScoreRing`, `PriorityLine` and `ScoreHelp`, each reusable on its own); the row takes the fields of core's radar item as they come, including the `null` ones a manual capture leaves. The filter chips (`FilterSelect`) and the menu they share with the platform field of the capture form (`SelectMenu`), the note editor, the toast, the empty state and the skeletons are in `src/radar/` too, in plain CSS: only the glass bar can use WebGL.
- **Theme.** `src/theme/useTheme.ts` picks the theme: the one saved in the browser (`localStorage`, key `atalaya-theme`, value `dark` or `light`; nothing else is stored) or, if there is none or it is not one of those two, the system's (`prefers-color-scheme`, dark when it has no preference). `main.tsx` applies it before the first render. It sets `data-mode` (the tokens) and `data-theme` on `<html>` together: the glass engine only reads its colors again when `class`, `data-theme` or `style` of `<html>` change. `ThemeToggle` (moon and sun) changes and saves it.
- **API status.** `ApiStatus` shows the state of `GET /api/health`, from `useHealth` (every 30 s and when the tab comes back into view, with a 5 s limit and no retries): `API · ok`, `API · sin base de datos` (core is up, its database is not), `API · sin conexión` (the request failed, core answered with an error or a body that is not its health body, or it did not answer in 5 s) and `API · comprobando`, only until the first answer. A later check keeps the last state on screen until it has its own answer.
- **Page header.** `PageHeader` (`src/shell/`) is the header of a module view: the eyebrow and the title, and at the right `ApiStatus` and `ThemeToggle`. The radar and Inicio use it. Below 768 px it draws `MobileHeader` instead (the brand, the eyebrow and the title), with the same `ApiStatus` and `ThemeToggle` in its place at the right.
- **Liquid Glass.** `src/components/liquid-glass/` is the `card` piece of [Liquid Glass](https://liquidglass.onemorethink.dev) (MIT), copied verbatim with `npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/card.json` and kept with its MIT notice. It is third-party code: do not edit it. The CLI strips the header comment (which carries the MIT notice) from three of the four files, so after running it again restore each file from the registry's JSON. It is excluded from ESLint and Prettier, and `tsconfig.vendor.json` type-checks it without `noUncheckedIndexedAccess`, which the copied code does not satisfy (hence `npm run typecheck` runs `tsc -b`, so that project can emit its declarations).
- **Recharts and EvilCharts.** Charts use [Recharts](https://recharts.github.io) 3.11.3 through [EvilCharts](https://evilcharts.com) (MIT). `src/components/evilcharts/` holds the radial chart and the pieces it needs (`ui/recharts-chart.tsx`, `ui/recharts-tooltip.tsx`, `ui/recharts-legend.tsx`, `ui/recharts-background.tsx`), copied verbatim from the registry at `https://evilcharts.com/r/` and identical to commit `4c2dd7c9bae780703244265c9a4b509d40c055ad` of [`legions-developer/evilcharts`](https://github.com/legions-developer/evilcharts), with only the import alias rewritten from `@/registry/ui/` to `@/components/evilcharts/ui/`, as the shadcn CLI does. It is third-party code: do not edit it. Its `LICENSE` is in the folder (the copied files carry no notice in their header). It is excluded from ESLint and Prettier, and `tsconfig.vendor.json` type-checks it without `noUncheckedIndexedAccess` and `verbatimModuleSyntax`, which the copied code does not satisfy. The chart needs `cn` from `src/lib/utils.ts` (`clsx` and `tailwind-merge`) and `react-is`, a peer dependency of Recharts; all four packages are pinned. The score ring (`ScoreRing`) is its radial chart.
- **Glass bar.** `GlassBar` (a tab list, plus an optional `action` button after a divider that is not one of the tabs) draws the WebGL glass (clear glass, a 3 px frost and the `glass-fill` tint: white at 12 % in light mode, none in dark mode) only when WebGL2 is available and the user has not asked for reduced motion. The glass removes the fill, border, shadow and backdrop filter of its host, so the design's edge (`glass-edge`, with the inner `highlight`) and shadow are child elements of the bar. Otherwise the bar is drawn in plain CSS (`glass-fill`, a 3 px backdrop blur and the same edge and shadow), which is also what jsdom and the tests get. The design's refraction and depth are not mapped: the glass keeps its defaults, so check the look by eye. Lists never use WebGL: the radar rows are flat. The one glass in a row is the card of the score help, which opens on demand and makes the same choice (WebGL, or the CSS look).
- **Compact glass bar.** Below 768 px `SectionBar` uses `GlassBar` with `compact`: the whole width, the active tab with its name (its count is in its accessible name, as in "Nuevos · 138"), the others an icon with their count ("Fuentes" shows its name), and a round "+" (named "Capturar link") that opens the same capture.
- **Bottom sheet.** `BottomSheet` is the sheet of the capture form and of "Más": a scrim, a grabber, a modal dialog that keeps the focus inside and closes with Escape, and a body that scrolls when the screen is short (at most `100dvh` less 3 rem). The `glass` and `cover` variants (translucent and opaque, both with 28 px corners) cover the tab bar with their scrim; the `solid` one rests on it, with its scrim under the bar. `cover` is the sheet of the filters, the note and the help on the score.
- **Mobile shell.** Below 768 px the content area has 16 px of padding and, at the bottom, the 104 px of the tab bar plus the safe area of the screen (`viewport-fit=cover`); the toast floats 14 px above that. The layout is plain Tailwind (`max-md:`), and `useNarrowViewport` only decides what is mounted (sidebar or tab bar, mobile or desktop header and bar).
- **Radar below 768 px.** `ItemsView` mounts `RadarCard` (a column: source and outlier box, title, excerpt, meta, priority, note, metrics, and "TU DECISIÓN" with the icon buttons) instead of the desktop row; both share their parts (`itemParts.tsx`). Nuevos draws the priority with `PriorityLine` in its `mobile` variant and the compact `ScoreRing` (`variant="compact"`, a pill with the ring and its word, reusable by other screens); the help on the score is `ScoreHelpSheet`. `MobileFilterRow` replaces the filter bar with "Filtros · N" (N counts the filters that are on as `hasActiveFilters` does, so the default date does not count), the order and "Pegaron ≥ 3×", with the count of elements under it. `FilterSheet` edits a draft of the filters; "Ver N resultados" asks core for the total of the draft (`useRadarItems`) and applies it to the URL, and "Limpiar" resets the draft. `NoteSheet` is the note editor of the narrow screens. `SourceStrip`, `EmptyState`, `SkeletonList` and `SourcesView` (`MobileSources`) have their narrow looks. The controls that are less than 44 px high keep their look and get an invisible touch area of 44 px (`touchArea.ts`).
- **Motion.** The change of item of the sidebar and of the tab bar lasts 240 ms in four steps (the phases live in `useLedMotion`) and cuts straight to the new item under `prefers-reduced-motion`.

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
