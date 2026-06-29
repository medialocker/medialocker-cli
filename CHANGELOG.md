# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-06-29

Initial public release.

### Added

- `login` / `logout` / `whoami` — API-key (Bearer secret) auth, verified against `/me`, stored per-profile with `0600` perms.
- `config set|get|list` with profiles and flag/env/profile/default resolution.
- `buckets` — list, create, info, rm.
- `media` — list (filterable/paginated), upload (presigned single-shot + automatic multipart, direct to storage), download, info, rm, metadata, url, thumbnail.
- `search` — full-text + facet search across media.
- `tags` and `categories` — list/create/rm plus per-object assignment.
- `sets` — list, create, info, add-item, rm-item, generate, rm.
- `storyboards` — list, create, info, add-clip, reorder, update-clip, rm-clip, rm.
- `usage` — show, history, events. `billing` — subscription, portal, invoices, plans.
- `apikeys` — list, create (secret shown once), revoke, rotate.
- `mcp serve` (stdio MCP server) and `mcp install` (Claude/Cursor config).
- Global `--json`, `--profile`, `--url`, `--api-key`, `--no-color`, `--verbose` (usable in any position) and script-friendly exit codes.

[0.1.0]: https://github.com/medialocker/medialocker-cli/releases/tag/v0.1.0
