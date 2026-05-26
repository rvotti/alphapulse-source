# Contributing to AlphaPulse

Thanks for your interest in contributing! AlphaPulse is open source and welcomes pull requests, issues, and discussion.

## Ground Rules

1. Be respectful and constructive
2. One PR = one focused change
3. Discuss large changes in an issue **before** opening a PR
4. Keep the build green (`bun run build` must succeed)

## Development Setup

See [README.md → Quick Start](../README.md#quick-start).

```bash
git clone https://github.com/<you>/alphapulse.git
cd alphapulse
bun install
cp .env.example .env    # fill in Supabase URL + anon key
bun dev
```

## Branching

```bash
git checkout -b feat/short-description
git checkout -b fix/issue-123
git checkout -b docs/update-readme
```

## Commit Style

Conventional Commits preferred:
- `feat: add insider trades panel`
- `fix: handle yahoo finance 429 rate limit`
- `docs: clarify edge function deploy steps`
- `refactor: extract sparkline component`

## Pull Request Checklist

- [ ] Build passes locally (`bun run build`)
- [ ] No new ESLint errors (`bun lint`)
- [ ] Screenshots / GIFs for UI changes
- [ ] Updated relevant docs in `docs/`
- [ ] Migration files added for any DB schema changes
- [ ] No secrets, API keys, or PII in the diff

## Code Style

- **TypeScript strict** mode — no `any` unless justified with a comment
- Use semantic design tokens from `src/styles.css` — never hard-code colors like `text-white`
- Prefer **TanStack Query** loaders over `useEffect + fetch`
- Keep components <300 lines; extract sub-components into `src/components/`
- File-based routes live in `src/routes/` — do not edit `routeTree.gen.ts`

## Adding a New Edge Function

1. Create `supabase/functions/my-function/index.ts`
2. Use Deno + standard `fetch` — no Node-only packages
3. Always set CORS headers for browser invocation
4. Add a typed wrapper in `src/lib/` (e.g. `stock-api.ts`)
5. Deploy: `supabase functions deploy my-function`

## Adding a New Database Table

1. Write the migration in `supabase/migrations/<timestamp>_description.sql`
2. **Always** enable RLS and add user-scoped policies — no exceptions
3. Regenerate TypeScript types (auto-handled by Supabase CLI)
4. Document the table in `docs/LOW_LEVEL_DESIGN.md`

## Running Tests (when added)

```bash
bun test               # unit (vitest)
bun test:e2e           # Playwright
```

## Reporting Bugs

Open an issue with:
- Steps to reproduce
- Expected vs actual behavior
- Browser + OS
- Screenshot of console errors (if any)

## Feature Requests

Open an issue tagged `enhancement` with:
- Use case
- Proposed UI / API
- Why existing features don't cover it

## License

By contributing, you agree your contributions will be licensed under the [MIT License](../LICENSE).
