# TESTING RULES

## Philosophy

- Test observable behavior: intents produce normalized events, adapters map inputs to tool commands, reducers consolidate outputs deterministically.
- Keep tests fast (`bun run test` should complete <30s today). Prefer unit-level coverage now, introduce integration suites as adapters land.
- Every bug fix ships with a regression test or documented reason in Linear.

## Tooling

- Primary runner: `bun run test` (Vitest). Use `bun run test:watch` for local feedback loops and `bun run test:coverage` before release milestones; track gaps in Linear follow-ups.
- For manual verification, document CLI transcripts in the PR description.

## Structure & Naming

- Co-locate unit tests under `tests/<area>/<feature>.test.ts`; mirror source paths so lookups are predictable.
- Name tests after behavior (`it('normalizes claude findings into review schema')`). Avoid referencing implementation details in test titles.
- Store fixtures under `tests/fixtures/<topic>/`. Prefer JSON or `.ts` factories that generate data via helper functions.

## Testing Categories

- **Unit:** focused on schema validation, adapter parameter mapping, reducer selection logic.
- **Integration (future):** will cover scatter/gather execution across multiple adapters once more than one adapter ships. Gate these behind a `integration` vitest project.
- **Smoke:** quick CLI checks (`bun run dev` for watch mode or `bun run build` followed by `bun run index.ts`) recorded in PR validation steps when flags change.

## Workflow

- Run `bun run test` before `gt submit --stack`; escalate to `bun run test:coverage` when touching orchestration or schema changes. If tests are missing, add `TODO(SB-###)` annotations and track them in Linear.
- Document manual steps (e.g., `sb detect` run output) in PRs so reviewers can replay the scenario.
- Keep test data deterministic—clear temporary directories and reset SQLite fixtures in `afterEach` hooks.
