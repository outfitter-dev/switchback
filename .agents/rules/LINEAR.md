# LINEAR.md

## Critical Rules

- Linear is the source of truth for Switchback planning—open or locate an issue before starting substantive work.
- Keep issue status, description, and checklists current; update Linear immediately after completing work, reviews, or handing off blockers.
- Use the Linear identifier in every artifact: reference `SB-<number>` in PR titles/descriptions and commit footers, and mirror its summary in your branch name (`sb-<number>-<slug>`).
- All issues for this repository must live in the **Switchback** Linear team. Reject or move work items that do not belong to the Switchback project.

## Workflow Defaults

- Intake path: `Backlog` → `Todo` → `In Progress` → `In Review` → `Ready to Merge` → `Done`; only use `Blocked` when external input is required.
- Apply a priority (`Critical`, `High`, `Medium`, `Low`) whenever scope is confirmed; add the `blocked` label to highlight stalls.
- Log artifacts directly in the issue—attach design docs, CLI transcripts, or screenshots that support validation.
- Use Linear relations to model dependencies and follow-ups so the roadmap stays explorable by agents.

## Formatting & Automation

- First reference another issue with an inline markdown link: `[SB-123](https://linear.app/outfitter/issue/SB-123)`; subsequent mentions can drop the link.
- Include Acceptance Criteria and Definition of Done in the issue body; update as scope shifts.
- Prefer numbered lists for execution order, bullet lists for unordered requirements, and call out open questions under a `### Questions` heading.
- Commits and PRs should include magic-word footers (`Fixes: SB-123`, `Refs: SB-456`) so Linear updates automatically.

## Branching & PR Integration

- Generate branch names via the Linear MCP server; the canonical pattern is `sb-<num>-<slug>` (e.g., `sb-142-adapter-scan`).
- If no issue exists, open one or document the decision in the repo’s `SCRATCHPAD` before proceeding.
- Pull request titles follow `<type>: <summary> [SB-123]`. PR descriptions must mention validation steps (`bun test`, manual QA) and link to supplemental artifacts.
- One Linear issue per PR is ideal—if unavoidable, enumerate each with separate `Fixes:` or `Refs:` entries and confirm scope with the maintainer.
