# Codex CLI

- **Overview**: GitHub’s open-source Codex CLI wraps the Codex agent and exposes commands for planning, refactoring, and running review workflows.citeturn3search0turn3search6
- **Permissions**: The CLI integrates “workflows” that define allowed tool actions; use intent-specific workflows (review vs. refactor) to mirror Switchback modes and approval prompts.citeturn3search9
- **Schema alignment**: Output schemas for review/refactor/fix map to Codex’s documented workflow stages, confirming our Zod fixtures capture the expected fields.citeturn3search1turn3search8
