# CI RULES

- CI pipeline (to be added) will run formatting, type checks, and tests via Bun. Keep local workflows mirrorable so agents and humans get identical results.
- Hooks: run `bunx lefthook install` after `bun install` so pre-commit (`bun run lint`, `bun run typecheck`) and pre-push (`bun run test`) match CI checks.
- Local pre-flight checklist before `gt submit --stack`:
  1. `bun run lint`
  2. `bun run lint:md`
  3. `bun run typecheck`
  4. `bun run test` (upgrade to `bun run test:coverage` when core flows change)
  5. `bun run build` or `bun run dev` for a manual smoke if the CLI surface changed
- Record which commands you ran in the PR body under a **Validation** section.
- When adding new scripts, update `package.json` and document them in `README.md` alongside the corresponding CI job.
- Prefer deterministic outputs in CI—write artifacts as JSON/NDJSON and avoid logging secrets. Capture additional debug info behind a `--verbose` flag.
- If CI introduces new env vars, define them in `.env.example` and note provisioning steps in Linear.
