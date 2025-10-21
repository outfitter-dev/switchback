# GRAPHITE.md

Switchback relies on Graphite (`gt`) for stack-aware source control. Use Graphite commands instead of raw `git` whenever branches are tracked.

## Daily Workflow

- Start each session with `gt sync` to pull `main`, prune merged branches, and restack.
- Inspect ancestry with `gt log short`; Switchback favors single, linear stacks. Use `gt move` to repair parentage before continuing.
- Create new work with staged changes via `gt create -am "<type(scope)): summary>"`. Graphite will derive the branch name from the commit message (e.g., `fix(cli): review intent` → `fix/cli-review-intent`).
- When continuing work on the same branch, capture follow-up commits with `gt modify -acm "feat: tighten reducer"`; this stages changes, creates a new commit, and keeps history aligned.
- Insert intermediate branches with `gt create --insert -am "feat: carve reducer"` when a stack needs a new layer between existing branches.

## Publishing & Maintenance

- Submit work via `gt submit --stack`; avoid `git push` on tracked branches. If a push fails, re-run `gt submit --stack` after resolving issues.
- Restack descendants after trunk updates: `gt restack --upstack`. Combine with `gt sync` for a clean base before reviews.
- Use `gt absorb -a` to redistribute hunks to the correct commits when changes span multiple layers.
- If conflicts arise, resolve them, run `gt status` to confirm cleanliness, then `gt continue`.

## Guardrails

- Never rename or delete Graphite-tracked branches with raw git commands; prefer `gt rename` and `gt delete`.
- Keep stacks short-lived (goal: ≤3 days) and squash-merge via Graphite once reviews pass.
- Review validation results in PR bodies; include `bun test`, formatting checks, or manual QA commands you executed.
- When in doubt about state, run `gt log --stack && git status` and document findings in the Linear issue before proceeding.
