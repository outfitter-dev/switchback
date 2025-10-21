# Repository Guidelines

## Essential References

- `.agents/docs/PRD.md` — canonical product plan; review intent definitions and safety requirements before coding.
- `.agents/rules/IMPORTANT.md` — quick-start checklist for sessions in this repo.
- `.agents/rules/CORE.md` — guiding principles for building and extending Switchback.
- `.agents/rules/LINEAR.md` — Linear workflow (`SB-###` issues, branch syntax, PR expectations).
- `.agents/rules/GRAPHITE.md` — required Graphite stack workflow; never substitute raw git on tracked branches.
- `.agents/rules/TYPESCRIPT.md`, `TESTING.md`, `CI.md`, `STYLEGUIDE.md`, `DEVELOPMENT.md` — language, validation, documentation, and delivery rules.
- Install git hooks after dependencies with `bunx lefthook install`; hooks enforce lint/typecheck on commit and tests on push.

## Project Structure & Module Organization

- `index.ts` is the current Bun entry point; graduate shared logic into `src/` modules as the CLI expands and mirror tests in `tests/`.
- Keep experiments in scratch files outside `src/` and delete them before review; fixtures belong in `tests/fixtures`.
- Documentation beyond this file lives under `.agents/`—add design notes in `.agents/docs/` so they stay agent-visible.

## Build, Test, and Development Commands

- `bun install` — install or refresh dependencies after updating `package.json`/`bun.lock` (rehydrate hooks with `bunx lefthook install`).
- `bun run dev` — execute `index.ts` via `tsx` in watch mode for rapid iteration.
- `bun run build` — bundle the CLI to `dist/` using `bun build`.
- `bun run lint` / `bun run format` — run Prettier in check/write modes over TypeScript/JavaScript/JSON files.
- `bun run lint:md` — enforce Markdown consistency via `markdownlint-cli2`.
- `bun run typecheck` — invoke `tsc --noEmit` under Bun.
- `bun run test` — run Vitest in CI mode; use `bun run test:watch` while developing and `bun run test:coverage` before releases.

## Coding Style & Naming Conventions

- TypeScript operates with `strict` options—prefer explicit return types, narrow unions, and avoid opting out locally; validate runtime data with shared Zod schemas.
- Use camelCase for variables/functions, PascalCase for types/classes, kebab-case for filenames (`adapter-registry.ts`).
- Format with Prettier (two spaces, trailing commas, single quotes) and keep import groups ordered by module path.

## Testing Guidelines

- Place Vitest specs in `tests/<feature>.test.ts` or `tests/<area>/<feature>.test.ts`; describe behaviors, not implementation details.
- Favour integration-style assertions for adapters/intents; reset any SQLite or filesystem fixtures between tests.
- Run `bun run test` (or `bun run test:coverage` when touching core flows) before requesting review and capture validation notes—commands, datasets, manual QA—in the PR description.

## Source Control & Branch Workflow

- Start every session with `gt sync` followed by `gt log short` to confirm stack parentage.
- Pull branch names from the Linear MCP server; canonical form is `sb-<num>-<slug>` (e.g., `sb-142-adapter-scan`). If you truly have no issue, open one first.
- Create new work with `gt create -am "feat(cli): scaffold reducer"`; Graphite stages files, commits, and derives the branch name.
- While iterating on the same branch use `gt modify -acm "fix: guard null adapters"`; insert additional layers via `gt create --insert -am "chore: split reducer"` and repair ancestry with `gt move` when stacks drift.
- Publish with `gt submit --stack`; avoid raw `git push` on Graphite-tracked branches.

## Pull Request Checklist

- Title format: `<type>: <summary> [SB-###]`; include the Linear issue in the body with `Fixes: SB-###` or `Refs: SB-###`.
- Summarize scope, list validation commands (`bun test`, manual QA), and note any follow-up tasks or feature flags.
- Attach screenshots or terminal captures when CLI output or UX flows change.
- Keep stacks short-lived (≤3 days) and squash-merge via Graphite once checks pass.
