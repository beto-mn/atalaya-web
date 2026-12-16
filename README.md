# atalaya-web

Atalaya frontend: personal dashboard for finances, tech radar, and second-brain chat. A static app (Vite, React and TypeScript) that talks to the API of [`atalaya-core`](https://github.com/beto-mn/atalaya-core).

## Architecture

Atalaya runs locally, on the owner's machine. At a high level, `atalaya-web` is one part of a two-repo system:

- **UI:** a static app built with Vite. The build output is plain files, with no server code.
- **Serving:** a `web` service in the Docker Compose file of `atalaya-core/deploy/` will build the image from this repo's `Dockerfile`. Its web server will serve the static files, forward `/api/*` to the `api` service and return `index.html` for any other path, and only `127.0.0.1:9000` will be published. That deployment configuration, including the proxy, belongs to `atalaya-core/deploy/`, not to this repo, and it does not exist in core yet: it is a contract that core adds later.
- **Data:** the app consumes the API exposed by `atalaya-core`. The browser only calls its own origin (`/api/...`), so there is no CORS.
- **Types:** the API types in `src/api/schema.d.ts` are generated from the OpenAPI schema of core and committed, so the build does not need core running.

The only page for now calls `GET /api/health` and shows whether core is loading, ok (with its version) or failing.

## Requirements

- Node.js 26.15.0 or later, with npm

## Setup

```sh
npm ci
```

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

## Docker

```sh
docker build -t atalaya-web .
```

The image holds the built static files in a minimal nginx image. It has no proxy configuration of its own. The Compose file and proxy configuration that will run it are meant to come from `atalaya-core/deploy/`, which core does not provide yet, so today the image only serves the static files.

## Contributing

- **Branch:** create it from `master` as `<type>/ata-<n>-<word>`, where `<type>` is the kind of change (`feat`, `fix`, `chore`...), `<n>` is the Linear issue number and `<word>` is a single word (`a-z0-9`). Example: `feat/ata-12-expenses`.
- **Pull request title:** `<gitmoji> <type>(<scope>): <description> (ATA-<n>)`, following Conventional Commits with a gitmoji prefix. The scope is optional (lowercase letters, digits and hyphens) and the gitmoji must match the type. For a breaking change, add `!` before the colon; the gitmoji can then be 💥. The number must match the branch. Example: `✨ feat(api): add monthly expenses endpoint (ATA-12)`.
- **Merge:** use _Create a merge commit_ (no squash, no rebase).
- **Rules:** the project rules (engineering and review) are in [`AGENTS.md`](AGENTS.md).
