# Contributing to medialocker-cli

Thanks for your interest in improving the MediaLocker CLI!

## Setup

```bash
pnpm install
pnpm build
node bin/medialocker.js --help
```

Node.js ≥ 22 and pnpm are required.

## Project layout

```
src/
  index.ts           # commander program + global flag handling
  core/              # client (REST), config, credentials, context, errors, transfer
  ui/                # theme, output gate, banner, spinner, table, formatters
  commands/          # one folder/file per command group
  __tests__/         # node:test suites
bin/medialocker.js   # published binary shim → dist/index.js
```

Architecture notes:

- **Output gate** — never `console.log` directly. Use `ctx.out.data(payload, render)` so `--json` mode emits clean JSON to stdout and everything human goes to stderr.
- **REST client** — all API calls go through `core/client.ts`, which maps the `{ error: { code, message } }` envelope and HTTP status codes to typed errors.
- **Credentials** — resolution precedence (flags > env > profile > default) lives in `core/credentials.ts`; don't read env vars elsewhere.
- **Transfers** — presigned upload/download orchestration lives in `core/transfer.ts`. The API never sees object bytes.

## Before opening a PR

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

All four must pass. Add or update tests for behavior changes. Keep commands thin — business logic belongs in `core/`.

## Commit style

Conventional, imperative subject lines (e.g. `feat(media): add --content-type override`). Keep PRs focused.

## License

By contributing you agree your contributions are licensed under [AGPL-3.0-only](./LICENSE).
