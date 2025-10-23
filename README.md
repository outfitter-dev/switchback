# Switchback

Switchback (`sb`) is a Bun-based orchestration layer and CLI that unifies multiple coding-agent CLIs behind one consistent interface.

## Key Capabilities

- Universal intent system that maps shared tasks to agents like Claude Code, Codex, Gemini, and Factory Droid
- Scatter/gather execution to run agents in parallel and optionally consolidate their output
- Safety-first workflow with patch-based reviews and ephemeral worktrees to protect your repo
- Rich observability via structured event streaming and optional SQLite persistence
- Pluggable adapters and reducers so you can extend agent support or customize consolidation

## Quick Start

```bash
# Detect available agents
sb detect

# Review current branch against main with specific agents
sb review --base main --head HEAD --agent claude,codex

# Consolidate findings from every detected agent
sb review --base main --head HEAD --agent all --reduce consolidate

# Review an entire Graphite stack with consolidation
sb review --stack --reduce consolidate --reduce-with claude
```

## Core Concepts

- **Intents:** High-level tasks such as `review`, `refactor`, `question`, `analyze`, and `fix`, each with a schema for normalized input/output.
- **Adapters:** Tool-specific translators that detect capabilities, map intent parameters to CLI flags, and normalize results.
- **Modes:** Permission presets (e.g., `read`, `ask`, `plan`, `apply`, `research`) that bound what agents can do during a run.

## Configuration

- Global defaults live at `~/.config/switchback/config.toml`.
- Project overrides use `sb.config.toml` (TOML format with sections for agents, modes, reduction, safety, and output preferences).

See `.agents/docs/PRD.md` for the full product requirements and roadmap.
