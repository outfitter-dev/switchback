# Gemini CLI

- **Current version**: Upgraded via Homebrew to `0.9.0`, which ships the latest bottled release of Google’s Gemini CLI.citeturn0search1
- **Core commands**: `gemini [prompt]` for interactive runs, `gemini mcp` to manage Model Context Protocol servers, and `gemini extensions` for lifecycle operations.citeturn0search7
- **Permission modes**: `--approval-mode` accepts `default`, `auto_edit`, or `yolo` to control whether edits and tool calls auto-execute; combine with `--yolo` or `--sandbox` to align with Switchback modes.citeturn0search7
- **Agent configuration**: Google’s agent-mode guidance clarifies how Gemini evaluates prompts, generates plans, and requests approvals—useful when mapping Switchback’s `plan`/`apply` safeguards.citeturn0search2turn0search9
