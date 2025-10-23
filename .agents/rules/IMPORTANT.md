# IMPORTANT

- Read `AGENTS.md`, `.agents/docs/PRD.md`, and the active Linear issue (`SB-###`) before touching code—these define scope, dependencies, and safety requirements.
- Keep `.agents/` artifacts up to date: log work-in-progress thoughts in `SCRATCHPAD.md` if you need a temporary workspace and link durable notes back into Linear.
- After `bun install`, run `bunx lefthook install` so git hooks stay in sync with the repo.
- Start every session with `gt sync && gt log short` to confirm stack shape, then open the relevant issue in Linear to align on acceptance criteria.
- Prefer patch-based edits and Bun worktrees when running external agents; Switchback’s safety story depends on reproducible diffs and clean exits.
- Never commit secrets or API keys; reference them via environment variables and document expected names in README or `.env.example` files.
