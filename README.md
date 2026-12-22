# atalaya-web

Atalaya frontend: personal dashboard for finances, tech radar, and second-brain chat. A static app (Vite, React and TypeScript) that talks to the API of [`atalaya-core`](https://github.com/beto-mn/atalaya-core).

## Architecture

Atalaya runs locally, on the owner's machine. At a high level, `atalaya-web` is one part of a two-repo system:

- **UI:** a static app built with Vite. The build output is plain files, with no server code.
- **Serving:** a `web` service in the Docker Compose file of `atalaya-core/deploy/` will build the image from this repo's `Dockerfile`. Its web server will serve the static files, forward `/api/*` to the `api` service and return `index.html` for any other path, and only `127.0.0.1:9000` will be published. That deployment configuration, including the proxy, belongs to `atalaya-core/deploy/`, not to this repo, and it does not exist in core yet: it is a contract that core adds later.
- **Data:** the app consumes the API exposed by `atalaya-core`. The browser only calls its own origin (`/api/...`), so there is no CORS.
- **Types:** the API types in `src/api/schema.d.ts` are generated from the OpenAPI schema of core and committed, so the build does not need core running.

The only page for now calls `GET /api/health` and shows whether core is loading, ok (with its version) or failing.

The data layer of the content radar is in place but not mounted in the app yet, so nothing in the page changes:

- `src/api/radar.ts`: the client of `GET /api/radar/items`, `PATCH /api/radar/items/{id}` and `GET /api/radar/sources`. It checks the shape of every response at runtime and reports core's `{"error_code": ...}` as an `ApiError`.
- `src/radar/`: TanStack Query hooks (items by cursor, sources, and an optimistic update of an item's state and note) and the filters and order of the view. The filters live in the URL query string (`market`, `platform`, `account`, `format`, `state`, `since`, `hits_only`, `sort`), read and written with the browser's history API and no router.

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

## API types

After the API of core changes, start core locally and regenerate the types:

```sh
npm run gen:api
```

Commit the updated `src/api/schema.d.ts`. It is generated from `http://127.0.0.1:8000/api/openapi.json`; do not edit it by hand.

The lists of allowed values that the code needs at runtime (for example the markets and platforms of the radar) are declared against these types, so the type check fails when a regenerated type and its list differ.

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
