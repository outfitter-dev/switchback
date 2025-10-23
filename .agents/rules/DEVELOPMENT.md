# DEVELOPMENT FLOW

- Review the relevant rule docs before coding: [CORE](./CORE.md), [TYPESCRIPT](./TYPESCRIPT.md), [TESTING](./TESTING.md), [CI](./CI.md), [GRAPHITE](./GRAPHITE.md), and [LINEAR](./LINEAR.md).
- Bootstrap tooling with `bun install` followed by `bunx lefthook install` so hooks enforce lint/typecheck/test during git operations.
- Start new work by confirming the Linear issue (`SB-###`) captures scope and acceptance criteria; add clarifying notes before writing code.
- Use feature flags or mode toggles when behavior isn’t ready for default use—ship disabled paths behind config until validated.
- Keep diffs small and sequential; if changes exceed ~300 LOC, slice them into stacked branches with `gt create --insert`.
- Update documentation alongside features: adjust `README.md` or `.agents/docs/*` when commands, intents, or schemas change.
