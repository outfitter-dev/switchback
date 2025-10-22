# Implement Linear Issue

Instructions tailored for the SWITCHBACK repository.

## Context

- Linear Team ID: `63d73a39-487f-4402-a152-a96bc09728fd`
- Linear Team Name: `Switchback`
- Repo: `outfitter-dev/switchback`
- Default work branch: `main`
- Issue prefix: `SB-`

## Overview

Orchestrate a complete implementation workflow for the requested Linear issue using specialized subagents. Follow Switchback practices for investigation, implementation, testing, and QA.

## Important

- Use `gt` / Graphite commands exclusively for branch and commit management.
- Keep all work on top of `main` unless the user states otherwise.
- Pause and check in with the user if you hit unexpected behavior or blocking issues.

## Preparation

1. **Gather issue context**
   - Call `mcp__linear__get_issue` with the `$ARGUMENTS` issue key (e.g., `SB-123`).
   - Capture `gitBranchName`, acceptance criteria, dependencies, and linked issues (`dependsOn`, `blockedBy`).
   - Update the issue status to "In Progress" once work begins.

2. **Check stack alignment**
   - Review the current stack: `gt log short`
   - If the issue depends on other Linear tickets, verify their branches exist and sit downstack from where this work will land.
   - Missing or incomplete dependencies → report the blockage to the user before proceeding.

3. **Verify branch selection**
   - Inspect current branch: `git branch --show-current`
   - Ensure the branch name matches the Linear `gitBranchName`. If not, inform the user and propose `gt create -am "<message>"` from the correct parent (typically `main` or the highest dependency branch).
   - Confirm stack positioning with `gt log` and adjust using `gt move --onto <parent>` if needed.

4. **Review local guidance**
   - Skim `@README.md`, `@.agents/docs/PRD.md`, and relevant docs in `@.agents/rules/…` for constraints or recent decisions that affect the work.
   - Reference architectural guidance from the repository documentation.

## Workflow Sequence

### Phase 1: Setup & Investigation

1. **Load Linear details**
   - Extract acceptance criteria and convert them into a TodoWrite task list.
   - Note any testing expectations, feature flags, or configuration steps.

2. **Investigate as needed**
   - Launch `@agent-systematic-debugger` for bug hunts or behavioral regressions.
   - Launch `@agent-senior-engineer` for exploratory feature work or architecture questions.
   - Provide precise context: issue summary, suspected files (`src/`, `tests/`), existing patterns, and expected vs. actual behavior.
   - Review findings before writing code.

### Phase 2: Implementation

3. **Implement the solution**
   - Engage `@agent-senior-engineer` with:
     - A clear problem statement.
     - Target files/lines.
     - Acceptance criteria and edge cases.
   - Follow TypeScript strict typing and Bun conventions.
   - Add inline comments (TSDoc/JSDoc) for complex logic.

4. **Add or update tests**
   - Use `@agent-test-driven-developer` to cover new behavior.
   - Preferred framework: Bun test runner (Vitest) with snapshot support.
   - Run targeted test suites as appropriate:
     - `bun test` - full test suite
     - `bun test:watch` - watch mode for local feedback
     - `bun test:coverage` - coverage analysis before release milestones

### Phase 3: Quality Assurance

5. **Run required checks**

   ```bash
   bun run lint
   bun run typecheck
   bun test
   ```

   - Run targeted commands for quick iteration during development.
   - Ensure all checks pass before proceeding to commit.

6. **Fix failures promptly**
   - Re-run the failing command after fixes.
   - For persistent issues, bring in `@agent-systematic-debugger` (failures) or `@agent-code-reviewer` (lint/style gaps).

7. **Manual verification (CLI)**
   - For CLI changes, run representative commands locally (e.g., `bun run index.ts detect`, `bun run index.ts review --help`).
   - Document CLI transcripts in PR descriptions for reviewer validation.

### Phase 4: Documentation & Completion

8. **Update documentation**
   - Touch `README.md` or `.agents/docs/` content when user-facing behavior changes.
   - Keep documentation clear and maintain alignment with PRD and existing specs.

9. **Prepare the commit/stack**
   - Determine whether the branch already has a PR (check `gt log short` for PR numbers).
   - **New branch (no PR yet)** → use `gt create -am "<message>"`.
   - **Continuing work on existing branch** → use `gt modify -acm "<message>"` to add a new commit.
   - **Carving out intermediate work** → use `gt create --insert -am "<message>"`.
   - Commit message guidance:

     ```
     <type>(<scope>): <concise summary>

     Fixes: SB-XXX

     🤖 Generated with Claude Code (https://claude.com/claude-code)

     Co-Authored-By: Claude <noreply@anthropic.com>
     ```

     Common types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`

10. **Verify acceptance criteria**
    - Cross-check each criterion from the Linear issue.
    - Mark completed items as `[x]` within the issue description (or comment on deviations).

11. **Update Linear**
    - Comment with:
      - Summary of changes.
      - Key files touched.
      - Tests and quality checks executed (with command list).
      - Any follow-up work or risks.
    - Move status to "In Review" when ready.

## Post-Implementation Checklist

- [ ] Acceptance criteria satisfied (or deviations documented).
- [ ] `bun run lint`, `bun run typecheck`, and `bun test` all pass locally.
- [ ] New or updated tests added and passing.
- [ ] Source formatted (Prettier enforced via Lefthook).
- [ ] Docs updated where applicable.
- [ ] Linear issue commented and moved to "In Review".
- [ ] Stack verified with `gt log short` (branch in correct position).

## Key Principles

1. Delegate to specialized subagents—do not attempt every step solo.
2. Follow the order: Investigate → Implement → Test → Quality → Document.
3. Review subagent output for correctness before proceeding.
4. Keep Linear up to date throughout, not just at the end.
5. Maintain high quality: zero lint/type/test regressions, reproducible commands.
6. Follow architectural rules defined in `.agents/rules/`.

## Example Subagent Prompts

### Investigation (`@agent-systematic-debugger`)

```
You are investigating SB-<id>: <title>

Problem: <describe the bug/inconsistency>

Tasks:
1. Inspect <files/areas> for the source of <behavior>.
2. Explain the root cause with file paths and line numbers.
3. Recommend changes required to resolve it.

Do NOT modify code—only analyze and report back.
```

### Implementation (`@agent-senior-engineer`)

```
You are implementing SB-<id>: <title>

Root cause: <summary from investigation>

Tasks:
1. Update <files/sections> to achieve <desired behavior>.
2. Handle edge cases: <list>.
3. Follow existing patterns (Bun/TypeScript, strict typing).
4. Report back with diff summary, tests adjusted, and rationale.
```

### Testing (`@agent-test-driven-developer`)

```
You are adding tests for SB-<id>: <title>

Implementation summary: <what changed>

Tasks:
1. Add tests in <path> covering: <scenarios>.
2. Use Vitest (bun test) patterns already in the repo.
3. Run tests with `bun test` and confirm passing results.
4. Report back with files touched and command output.
```

## Notes

- Scale the number of subagents to the complexity of the issue.
- For minor fixes, a single engineer + tester agent may suffice.
- Keep the user posted on progress, blockers, and verification status via Linear comments.
- Keep stacks short-lived (goal: ≤3 days) and squash-merge via Graphite once reviews pass.
- Co-locate unit tests under `tests/<area>/` mirroring source paths.
- Document CLI transcripts in PR descriptions when manual QA is performed.
