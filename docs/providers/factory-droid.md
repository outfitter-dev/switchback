# Factory Droid CLI

- **Runtime**: `droid` bundles Factory’s Ink-based terminal UI; interactive mode is the default and `droid exec` provides non-interactive runs.citeturn0search4
- **Workspace safety**: Platform guidance emphasizes branch-isolated worktrees and approval checkpoints—keep Switchback’s `plan`/`apply` gates aligned with Factory’s sandbox defaults.citeturn0search6turn0search10
- **Updating**: The CLI’s Ink renderer expects a raw TTY; scripted updates (`droid update`) will fail in non-tty sessions, so prefer interactive terminals when refreshing binaries.citeturn0search4
