# CORE PRINCIPLES

- **Single interface mindset:** Switchback exists to translate universal intents (`review`, `refactor`, `question`, `analyze`, `fix`) into tool-specific executions. Preserve abstraction layers so adapters stay thin and schemas remain reusable.
- **Safety over speed:** Favor patch previews, ephemeral worktrees, and reversible changes. Any feature that can mutate the repo must surface dry-run modes and guardrails first.
- **Deterministic outputs:** Every command should emit structured events (JSON/NDJSON) that downstream reducers can consume. Avoid ad-hoc logging; route data through the event pipeline.
- **Extensibility first:** New adapters, reducers, or modes must register capabilities declaratively. Do not hard-code tool-specific logic in the orchestration core.
- **Minimal surface area:** Grow the CLI in small, linear stacks. Decompose larger efforts into feature flags or incremental intents so `main` stays releasable.
