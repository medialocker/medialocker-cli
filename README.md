<div align="center">

# 📦 medialocker CLI

**Cloud object storage for media creators, from your terminal.**

Upload, organize, search, and share media on [MediaLocker](https://medialocker.io) — presigned uploads/downloads, buckets, tags, categories, sets, storyboards, usage, and API keys. Plus a built-in [MCP](#-ai-agents-mcp) server so AI agents can drive your library.

[![npm](https://img.shields.io/npm/v/medialocker.svg)](https://www.npmjs.com/package/medialocker)
[![CI](https://github.com/medialocker/medialocker-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/medialocker/medialocker-cli/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](./LICENSE)

</div>

---

## Install

```bash
npm install -g medialocker
# or run without installing
npx medialocker --help
```

Requires Node.js ≥ 22.

## Quickstart

```bash
# 1. Point at your MediaLocker (defaults to https://api.medialocker.io)
medialocker config set url https://api.medialocker.io

# 2. Authenticate with an API key secret (mint one in the dashboard → API Keys,
#    or with `medialocker apikeys create`). Verifies against /me and saves it.
medialocker login

# 3. Use it
medialocker buckets list
medialocker media upload ./hero.mp4 --bucket marketing --tag launch
medialocker media list --bucket marketing --kind video
medialocker search "drone shot" --kind video
```

Uploads and downloads stream **directly to/from object storage** over presigned URLs — the API never touches your bytes. Large files automatically switch to multipart.

## Connecting

Every setting resolves with this precedence (highest wins):

1. **Flags** — `--url`, `--api-key` (work in any position)
2. **Environment** — `MEDIALOCKER_API_URL`, `MEDIALOCKER_API_KEY`
3. **Profile** — the active profile in `~/.config/medialocker/config.json`
4. **Default** — `https://api.medialocker.io`

Authentication uses an API-key **secret** sent as `Authorization: Bearer <secret>`. The config file is written with `0600` permissions. Use `--profile <name>` (or `config set default-profile <name>`) to switch between, say, production and a self-hosted instance:

```bash
medialocker --profile local --url http://localhost:3002 login
medialocker --profile local buckets list
```

Inspect what's in effect:

```bash
medialocker config list
```

## Commands

| Group | Highlights |
| --- | --- |
| `login` / `logout` / `whoami` | Store/clear an API key; show the principal behind it |
| `config` | `set` / `get` / `list` — URL, API key, default profile |
| `buckets` | `list`, `create`, `info`, `rm` |
| `media` | `list`, `upload`, `download`, `info`, `rm`, `metadata`, `url`, `thumbnail` |
| `search` | full-text + facet search across media |
| `tags` | `list`, `create`, `rm`, `set <objectId> --tags …` |
| `categories` | `list` (tree), `create [--parent]`, `rm`, `set …` |
| `sets` | `list`, `create`, `info`, `add-item`, `rm-item`, `generate`, `rm` |
| `storyboards` | `list`, `create`, `info`, `add-clip`, `reorder`, `update-clip`, `rm-clip`, `rm` |
| `usage` | `show`, `history`, `events` |
| `billing` | `subscription`, `portal`, `invoices`, `plans` |
| `apikeys` | `list`, `create`, `revoke`, `rotate` |
| `mcp` | `serve` (stdio MCP server), `install` (client config) |

Run `medialocker <group> --help` for the full option list of any command.

## JSON output

Add `--json` to any command for clean, pipeable output (banner, spinners, and notes go to stderr, so stdout stays pure):

```bash
medialocker --json media list --bucket marketing | jq -r '.items[].key'
medialocker --json buckets list | jq '.[].name'
```

Exit codes are script-friendly: `0` ok, `2` usage, `3` auth, `4` network, `5` not-found, `1` generic.

## 🤖 AI agents (MCP)

The CLI doubles as a [Model Context Protocol](https://modelcontextprotocol.io) server, exposing your library to AI agents (Claude Desktop, Cursor, …):

```bash
# Print a config block (or --write to merge into Claude Desktop)
medialocker mcp install --client claude
medialocker mcp install --client claude --write
```

This wires up a `medialocker` MCP server that runs `medialocker mcp serve` with tools for `list_buckets`, `create_bucket`, `list_media`, `search_media`, `get_object`, `get_object_url`, `upload_object`, and `get_usage` — all scoped to the API key in your config.

## Development

```bash
pnpm install
pnpm dev          # tsup --watch
pnpm test         # node:test via tsx
pnpm lint
pnpm typecheck
pnpm build        # bundle to dist/index.js

node bin/medialocker.js --help
```

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[AGPL-3.0-only](./LICENSE) © MediaLocker. If you run a modified version as a network service, you must offer your users its source.
