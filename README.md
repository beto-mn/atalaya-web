# atalaya-web

Atalaya frontend: personal dashboard for finances, tech radar, and second-brain chat. Static app deployed on Cloudflare Pages.

## Architecture

At a high level, `atalaya-web` is one part of a three-repo system:

- **UI:** a static app served from Cloudflare Pages.
- **Data:** it consumes the API exposed by [`atalaya-core`](https://github.com/beto-mn/atalaya-core).
- **Infrastructure:** hosting and the rest of the infrastructure are defined in [`atalaya-foundation`](https://github.com/beto-mn/atalaya-foundation).

## Contributing

- **Branch:** create it from `master` as `ata-<n>-<word>`, where `<n>` is the Linear issue number and `<word>` is a single word (`a-z0-9`). Example: `ata-12-expenses`.
- **Pull request title:** `<gitmoji> <type>(<scope>): <description> (ATA-<n>)`, following Conventional Commits with a gitmoji prefix. The scope is optional (lowercase letters, digits and hyphens) and the gitmoji must match the type. For a breaking change, add `!` before the colon; the gitmoji can then be 💥. The number must match the branch. Example: `✨ feat(api): add monthly expenses endpoint (ATA-12)`.
- **Merge:** use *Create a merge commit* (no squash, no rebase).
- **Rules:** the project rules (engineering and review) are in [`AGENTS.md`](AGENTS.md).

## Status

Early stage. The stack, the build and run commands, and the tests are not defined yet. They will be documented here once the repo is set up.
