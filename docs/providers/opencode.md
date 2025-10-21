# OpenCode CLI

- **CLI surface**: `opencode` drives SST’s agent TUI; commands like `opencode run`, `opencode agent`, and `opencode serve` expose scripted workflows, while `--mode`, `--format`, and `--workspace` tune execution.citeturn0search0turn0search3
- **Permissions**: The helper flags map onto Switchback modes—`--mode` toggles autonomy, `--workspace` binds the agent to a directory, and GitHub/agent subcommands manage external authorizations.citeturn0search0turn0search3
- **Upgrades**: Homebrew distributes `opencode`; upgrading requires up-to-date macOS Command Line Tools (the CLI installer aborts when CLTs are stale), so refresh CLTs before re-running `brew upgrade sst/tap/opencode`.
