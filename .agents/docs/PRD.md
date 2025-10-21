# Switchback PRD

**Version:** 1.0
**Last Updated:** 2025-10-21
**Status:** Draft

---

## Executive Summary

**Switchback** (`sb`) is a Bun-based orchestration layer and CLI tool that provides a unified interface for running multiple coding-agent CLIs in parallel. It detects installed tools, translates universal intents into tool-specific invocations, normalizes outputs, and optionally consolidates results using a reducer agent. The system prioritizes safety through patch-based reviews and ephemeral worktrees, while providing rich observability through structured event streaming.

**Key Value Propositions:**
- **Universal Interface:** Single command syntax works across Claude Code, Codex, Gemini, Factory Droid, and other agent CLIs
- **Scatter-Gather Architecture:** Run multiple agents in parallel, consolidate insights
- **Safety First:** Patch-based reviews and ephemeral worktrees protect repository state
- **Observability:** Real-time event streaming, structured logging, SQLite persistence
- **Extensible:** Intent-based schemas, custom modes, pluggable adapters

---

## 1. Motivation

Developer workflows increasingly leverage multiple AI coding agents, each with unique strengths:
- Claude Code excels at detailed reasoning and code review
- Codex provides quick fixes and completions
- Gemini offers cost-effective secondary opinions
- Factory Droid handles autonomous task execution

However, each tool has:
- Different CLI interfaces and flags
- Incompatible output formats
- Tool-specific permission models
- Unique streaming/logging mechanisms

**Problem:** Developers must learn multiple CLIs, manually translate intents, run tools sequentially, and reconcile disparate outputs.

**Solution:** Switchback provides a single interface that:
1. Detects installed tools and their capabilities
2. Translates universal intents to tool-specific commands
3. Runs agents in parallel with unified observability
4. Normalizes outputs for comparison and consolidation
5. Protects repository state through safety mechanisms

---

## 2. Core Concepts

### 2.1 Intents

**Intents** are high-level task descriptions that map to tool-specific operations. Each intent has a defined schema for inputs and outputs.

**Core Intents:**
- `review` — Code review with findings, severity, suggested changes
- `refactor` — Code transformation with diff output
- `question` — Q&A with contextual responses
- `analyze` — Code analysis with metrics and insights
- `fix` — Bug fixing with validation steps

**Intent Schema:** Each intent defines:
- Required input fields
- Expected output schema
- Optional tool-specific extensions
- Fallback schema for tools without intent-specific support

### 2.2 Adapters

**Adapters** translate Switchback's universal intents into tool-specific CLI invocations. Each adapter:
- Detects tool installation and version
- Declares supported capabilities (streaming, JSON output, stdin support, etc.)
- Maps intent parameters to tool-specific flags
- Normalizes tool outputs to Switchback schemas
- Handles tool-specific quirks and version differences

**Adapter Lifecycle:**
1. **Detection:** Check tool availability via `command -v`, parse `--version`
2. **Capability Probing:** Test for supported features (JSON, streaming, stdin)
3. **Version Matching:** Load known version specs, fall back to conservative defaults
4. **Invocation:** Translate intent to tool command
5. **Output Processing:** Parse and normalize results to intent schema

### 2.3 Modes

**Modes** define permission levels that map to tool-specific autonomy settings.

**Default Modes:**
- `read` — Information gathering only, no tool execution
- `ask` — Q&A interactions, no file/system modifications
- `plan` — Tool use allowed (grep, read), but no writes
- `apply` — Full mutations allowed (write, execute, git operations)
- `research` — Extended exploration with network access

**Mode Configuration:**
- Users can define custom modes in config files
- Each mode specifies allowed capabilities: `{read, grep, execute, write, git, network}`
- Adapters translate mode capabilities to tool-specific permission flags
- CLI shortcuts: `--plan` → `--mode plan`, `--apply` → `--mode apply`

### 2.4 Schemas

**Schema Strategy:** Intent-specific schemas with graceful fallback and explicit versioning.

Each intent defines required output fields with schema version:
```typescript
// review intent schema v1
{
  schemaVersion: '1.0.0'  // Semantic versioning for schema evolution
  summary: string
  findings: Array<{
    severity: 'critical' | 'high' | 'medium' | 'low' | 'info'
    file: string
    line?: number
    message: string
    suggestedFix?: string
  }>
  files: string[]
  suggestedCommits?: Array<{message: string, files: string[]}>
  _raw?: unknown  // Preserved raw output for debugging/fallback
}
```

**Schema Versioning & Compatibility:**
- **schemaVersion:** All schemas include semantic version (`major.minor.patch`)
- **Backward Compatibility:** Patch/minor bumps maintain compatibility (add optional fields only)
- **Breaking Changes:** Major version increments signal breaking changes
- **Adapter Support:** Adapters declare supported schema versions
- **Validation:** Switchback validates output against declared schema version
- **Fallback:** On validation failure, retry with next older compatible schema, or fall back to raw output
- **Raw Preservation:** `_raw` field preserves original tool output for debugging and recovery

**Fallback Schema:** Tools without intent-specific support use minimal schema:
```typescript
{
  schemaVersion: '1.0.0'
  agent: string
  timestamp: number
  status: 'success' | 'error' | 'partial'
  data: Record<string, unknown>  // tool-specific enrichments
  _raw: unknown  // original output
}
```

**Extension Pattern:** Adapters can add tool-specific enrichments:
```typescript
{
  schemaVersion: '1.0.0',
  ...coreSchema,
  claudeExtensions?: {
    reasoning: string[]
    confidence: number
  },
  _raw?: unknown
}
```

**Migration Strategy:**
1. New schema version ships with migration functions
2. Older adapter outputs validated against declared version
3. Auto-migration attempted for compatible versions
4. Incompatible versions trigger warning + fallback to raw

---

## 3. Architecture

### 3.1 Monorepo Structure

```
switchback/
├── apps/
│   └── cli/                    # @switchback/cli or 'switchback' package
│       ├── src/
│       │   ├── commands/       # sb run, sb review, sb watch, etc.
│       │   ├── ui/             # clack prompts, chalk formatting
│       │   └── index.ts        # commander.js setup
│       └── package.json
│
├── packages/
│   ├── core/                   # @switchback/core
│   │   ├── src/
│   │   │   ├── orchestrator/   # scatter-gather logic
│   │   │   ├── intents/        # intent definitions and schemas
│   │   │   ├── events/         # event streaming, NDJSON
│   │   │   ├── safety/         # patch generation, worktree management
│   │   │   └── config/         # config loading, merging, validation
│   │   └── package.json
│   │
│   ├── providers/              # @switchback/providers
│   │   ├── src/
│   │   │   ├── base/           # BaseAdapter, capability detection
│   │   │   ├── claude-code/    # Claude Code adapter
│   │   │   ├── codex/          # Codex CLI adapter
│   │   │   ├── gemini/         # Gemini CLI adapter
│   │   │   ├── droid/          # Factory Droid adapter
│   │   │   └── registry.ts     # adapter registration
│   │   └── package.json
│   │
│   ├── shared/                 # @switchback/shared
│   │   ├── src/
│   │   │   ├── logger/         # pino setup and utilities
│   │   │   ├── subprocess/     # spawn helpers, stdio management
│   │   │   ├── validation/     # JSON schema validation
│   │   │   └── fs/             # file system utilities
│   │   └── package.json
│   │
│   └── types/                  # @switchback/types
│       ├── src/
│       │   ├── intents.ts      # intent type definitions
│       │   ├── adapters.ts     # adapter interfaces
│       │   ├── config.ts       # configuration types
│       │   ├── events.ts       # event envelope types
│       │   └── index.ts        # re-exports + typefest
│       └── package.json
│
├── sb.config.toml              # project-level example config
├── package.json                # workspace root with workspaces config
└── bun.lockb                   # Bun binary lockfile
```

**Workspace Configuration:**

Root `package.json` must declare workspaces:
```json
{
  "name": "switchback-monorepo",
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "build": "bun run --filter '*' build",
    "test": "bun test",
    "lint": "bun run --filter '*' lint"
  }
}
```

**Package Export Maps:**

Each package declares exports for proper module resolution:
```json
{
  "name": "@switchback/types",
  "exports": {
    ".": "./src/index.ts",
    "./intents": "./src/intents.ts",
    "./adapters": "./src/adapters.ts"
  }
}
```

### 3.2 Technology Stack

**Runtime & Package Management:**
- Bun (runtime, package manager, workspaces, Bun.SQL for SQLite)

**CLI Framework:**
- **commander.js** — Command parsing and routing
- **clack** — Interactive prompts and spinners
- **chalk** — Terminal colors and formatting

**Logging & Events:**
- **pino** — Structured JSON logging
- Custom NDJSON event streaming layer

**Types & Validation:**
- TypeScript 5.7+
- **typefest** — Advanced type utilities
- JSON Schema validation for outputs

**Testing:**
- Bun's built-in test runner
- Fixture-based adapter tests

### 3.3 Process Model

**Hybrid Process Model:** Standalone execution with optional daemon for live streaming.

**Standalone Mode (Default):**
- `sb run` spawns as a fresh process
- Manages agent subprocesses directly
- Writes to `.sb/logs/<run-id>/` and SQLite
- Exits cleanly when done
- **Use cases:** CI/CD, batch jobs, simple one-off runs

**Daemon Mode (Opt-in):**
- `sb daemon start` launches background process
- `sb run --watch` connects to daemon for live streaming
- `sb watch <run-id>` attaches to running or historical runs
- Daemon manages WebSocket/IPC connections for real-time events
- **Use cases:** Interactive development, multi-run monitoring

**Daemon Lifecycle Management:**
- **PID File:** `.sb/daemon.pid` with process ID and version
- **Version Handshake:** CLI checks daemon version before connecting; errors on mismatch
- **Health Checks:** Daemon responds to `/health` IPC endpoint with status
- **Crash Recovery:** CLI detects dead daemon (stale PID, no response), removes PID file, prompts restart
- **Graceful Shutdown:** `sb daemon stop` sends SIGTERM, waits for cleanup, removes PID file
- **Orphan Prevention:** Daemon writes PID on start, validates uniqueness, cleans up on exit
- **Socket/IPC:** Unix domain socket at `.sb/daemon.sock` (or named pipe on Windows)

**Trade-offs:**
- Two code paths increase testing surface
- Daemon adds operational complexity (lifecycle, crashes, cleanup)
- Requires careful coordination for concurrent access to SQLite
- Flexibility supports both batch and interactive workflows

---

## 4. Safety & Repository Handling

### 4.1 Safety Philosophy

**Default:** All operations are read-only and non-mutating unless explicitly permitted.

**Modes** determine what actions agents can perform:
- `read` / `ask` — No file system changes
- `plan` — Tool execution but no writes
- `apply` — Mutations allowed with explicit user intent

**⚠️ Current Limitations:**

Mode-based permissions in Phase 1 are **best-effort requests** to agent CLIs via their permission flags. Switchback cannot prevent agents from executing arbitrary commands without OS-level enforcement.

**Current Approach:**
- Switchback translates modes to tool-specific permission flags (e.g., Claude's `--permission-mode plan`)
- Agents are expected to honor these flags
- Users should trust the agent CLI implementations

**Future Enforcement (Phase 2):**
- **Linux:** Bubblewrap, gVisor, or Firejail for process sandboxing
- **macOS:** App Sandbox or containerization
- **Windows:** AppContainer or WSL2 isolation
- **Cross-platform:** WebAssembly sandboxes for portable enforcement

**Recommendation:** Use `plan` mode for untrusted code reviews, `apply` only for trusted operations in controlled environments. For critical safety, consider patch-mode review (no filesystem access).

### 4.2 Patch-Based Review (Default)

For code review and analysis tasks, **patches** are the safest approach:

1. Generate unified diff: `git diff <base>...<head>`
2. Feed diff via STDIN or temp file to agents
3. Agents analyze without needing working directory
4. No risk of accidental mutations

**Advantages:**
- Deterministic (same diff → same input)
- Fast (no filesystem operations)
- Safe (no file access)

**Limitations:**
- Some tools require files on disk
- Complex refactors need full file context

### 4.3 Ephemeral Worktrees (Fallback)

When agents need filesystem access:

1. Create detached worktree: `git worktree add -d --no-checkout <path> <ref>`
2. Apply sparse-checkout with only changed files
3. Run agents in worktree directory
4. Remove worktree on completion: `git worktree remove <path>`

**Advantages:**
- Isolated from main working directory
- Only hydrates necessary files
- Read-only unless `--mode apply`

**Process:**
```bash
# Identify changed files
changed_files=$(git diff --name-only base...head)

# Create ephemeral worktree
wt_path=".sb/worktrees/run-<id>"
git worktree add -d --no-checkout "$wt_path" "$head_ref"

# Sparse checkout
cd "$wt_path"
git sparse-checkout init --cone
git sparse-checkout set $changed_files
git checkout "$head_ref"

# Run agents in worktree
# ...

# Cleanup
cd -
git worktree remove "$wt_path"
```

### 4.4 PR Stack Handling

For reviewing Graphite/Git stacks:

**Stack Enumeration:**
```bash
# Use Graphite if available
gt stack

# Or Git graph walking
git log --graph --oneline base..head
```

**Per-Branch Strategy:**
1. Iterate branches from base → tip
2. For each branch:
   - Generate patch: `git diff <parent>..<branch>`
   - Run scatter with patch as input
   - Store results keyed by branch
3. Optional: Consolidate stack-wide findings via reducer

---

## 5. Event Streaming & Observability

### 5.1 Event Envelope

All events use a unified NDJSON format:

```typescript
interface Event {
  ts: number           // Unix timestamp (ms)
  runId: string        // Unique run identifier
  agent: string        // Agent name (claude, codex, etc.)
  type: EventType      // Event category
  data: unknown        // Type-specific payload
  level?: LogLevel     // For log events
}

type EventType =
  | 'init'           // Agent starting
  | 'assistant'      // LLM text generation
  | 'tool_call'      // Tool invocation
  | 'tool_result'    // Tool output
  | 'log'            // Stderr/debug log
  | 'result'         // Final output
  | 'error'          // Error occurred
  | 'rollout'        // Reference to session file
```

**Example Events:**
```jsonlines
{"ts":1734400000123,"runId":"abc123","agent":"claude","type":"init","data":{"intent":"review","mode":"plan"}}
{"ts":1734400001234,"runId":"abc123","agent":"claude","type":"assistant","data":{"text":"Analyzing the diff..."}}
{"ts":1734400002345,"runId":"abc123","agent":"codex","type":"tool_call","data":{"name":"grep","args":["TODO","src/"]}}
{"ts":1734400003456,"runId":"abc123","agent":"codex","type":"tool_result","data":{"exitCode":0,"matches":["src/foo.ts:42"]}}
{"ts":1734400004567,"runId":"abc123","agent":"gemini","type":"result","data":{"summary":"Found 3 issues","findings":[...]}}
```

### 5.2 Storage

**File System:**
```
.sb/
├── logs/
│   └── <run-id>/
│       ├── claude.ndjson
│       ├── codex.ndjson
│       ├── gemini.ndjson
│       └── consolidated.ndjson
├── db/
│   └── events.db          # SQLite database
└── worktrees/             # Ephemeral worktrees
```

**SQLite Schema:**
```sql
CREATE TABLE runs (
  run_id TEXT PRIMARY KEY,
  intent TEXT NOT NULL,
  mode TEXT NOT NULL,
  agents TEXT NOT NULL,      -- JSON array
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  status TEXT                -- pending, success, error
);

CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL,
  ts INTEGER NOT NULL,
  agent TEXT NOT NULL,
  type TEXT NOT NULL,
  data TEXT NOT NULL,        -- JSON
  FOREIGN KEY (run_id) REFERENCES runs(run_id)
);

CREATE INDEX idx_events_run_id ON events(run_id);
CREATE INDEX idx_events_ts ON events(ts);
```

**Storage Strategy & Retention:**

Switchback uses hybrid storage for different access patterns:
- **NDJSON files:** Optimized for streaming, tailing, and per-agent log viewing
- **SQLite:** Optimized for querying, filtering, and historical analysis

**Concurrency & Locking:**
- SQLite uses WAL mode for concurrent reads during writes
- Standalone runs acquire exclusive write lock via `BEGIN IMMEDIATE`
- Daemon coordinates all writes to prevent conflicts
- File-based locking (`.sb/db/events.db.lock`) prevents trampling

**Retention Policies (Configurable):**
- **Default:** Keep last 30 days of runs
- **Automatic Cleanup:** `sb clean --auto` runs on startup if enabled
- **Manual Cleanup:** `sb clean --logs --older-than 30d`
- **Selective Retention:** Tag important runs with `--keep` flag
- **Disk Limits:** Optional max disk usage threshold triggers oldest-first cleanup

**Rotation Strategy:**
- Completed runs older than retention period deleted
- NDJSON files and SQLite rows removed together
- Orphaned worktrees cleaned up
- `.sb/daemon.pid` validated and cleaned if stale

**Example Config:**
```toml
[storage]
retention_days = 30
auto_cleanup = true
max_disk_mb = 1000
keep_tagged = true
```

### 5.3 Streaming UX

**Unified Timeline (Initial Implementation):**
- Single scrolling view with color-coded agent prefixes
- Similar to Docker Compose logs
- Works in any terminal size

**Example Output:**
```
[claude]  Analyzing code review...
[codex]   Searching for similar patterns...
[gemini]  Found 2 potential issues
[claude]  ✓ Review complete: 5 findings
[codex]   ✓ Analysis complete: 3 suggestions
```

**Color Coding:**
- Each agent gets consistent color (claude=blue, codex=green, etc.)
- Event types have semantic colors (error=red, success=green, info=gray)

**Future:** Rich TUI with status bars, progress indicators, and log windows.

### 5.4 Watch Mode

**Live Streaming:**
```bash
# Run with live output
sb run --intent review --watch

# Attach to running operation
sb watch <run-id>

# Tail historical logs
sb watch <run-id> --no-follow
```

**JSON Mode:**
```bash
# Machine-readable streaming
sb watch <run-id> --json
```

---

## 6. Configuration System

### 6.1 Configuration Hierarchy

**Three Layers:**
1. **Global Config:** XDG-compliant location
   - Unix/Linux: `$XDG_CONFIG_HOME/switchback/config.toml` or `~/.config/switchback/config.toml`
   - macOS: `~/Library/Application Support/switchback/config.toml`
   - Windows: `%APPDATA%\switchback\config.toml`

2. **Project Config:** `sb.config.toml` in repository root
   - Team-shared settings
   - Committed to version control

3. **CLI Flags:** Runtime overrides
   - Highest precedence
   - Ephemeral (not persisted)

**Precedence:** CLI Flags > Project Config > Global Config

### 6.2 Configuration Format

**Example `config.toml`:**
```toml
[agents]
# Default agents to run (comma-separated or array)
default = ["claude", "codex"]

# Per-agent concurrency limits
[agents.concurrency]
claude = 3
codex = 2
gemini = 4

[modes]
# Custom mode definitions
[modes.strict-review]
allow = ["read", "grep"]
description = "Read-only code review"

[modes.full-autonomy]
allow = ["read", "grep", "execute", "write", "git"]
description = "Full tool access"

[reduction]
# Default reducer configuration
enabled = false
default_agent = "claude"
default_model = "claude-sonnet-4.5-haiku"
default_strategy = "consolidate"

[safety]
# Default to patch mode
prefer_patches = true
cleanup_worktrees = true

[output]
# Default output preferences
format = "text"  # text | json
colors = true
timestamps = true

[intents.review]
# Intent-specific defaults
mode = "plan"
```

### 6.3 Runtime Settings Generation

At runtime, Switchback merges configuration sources and generates `settings.json`:

```typescript
// Load configs
const globalConfig = loadToml(globalConfigPath)
const projectConfig = loadToml('sb.config.toml')
const cliConfig = parseCliFlags(args)

// Merge with precedence
const merged = deepMerge(globalConfig, projectConfig, cliConfig)

// Validate and resolve defaults
const settings = validateAndResolve(merged)

// Write to .sb/settings.json (gitignored)
await Bun.write('.sb/settings.json', JSON.stringify(settings, null, 2))
```

**Settings Schema:**
```typescript
interface Settings {
  agents: {
    default: string[]
    concurrency: Record<string, number>
  }
  modes: Record<string, ModeDefinition>
  reduction: {
    enabled: boolean
    defaultAgent: string
    defaultModel: string
    defaultStrategy: string
  }
  safety: {
    preferPatches: boolean
    cleanupWorktrees: boolean
  }
  output: {
    format: 'text' | 'json'
    colors: boolean
    timestamps: boolean
  }
  intents: Record<string, IntentConfig>
}
```

### 6.4 Config Management CLI

```bash
# View merged configuration
sb config show

# Get specific value
sb config get agents.default

# Set value (updates appropriate config file)
sb config set agents.default "claude,codex,gemini"

# Edit in $EDITOR
sb config edit

# Validate config files
sb config validate
```

---

## 7. CLI Command Surface

### 7.1 Core Commands

#### `sb detect`

List available agents and their capabilities.

```bash
# Detect all installed agents
sb detect

# Output as JSON
sb detect --json

# Check specific agent
sb detect --agent claude
```

**Output:**
```
Detected Agents:
  ✓ claude-code (v2.1.4)
    - Capabilities: streaming, json, stdin, patches
    - Modes: plan, apply

  ✓ codex (v1.5.2)
    - Capabilities: json, session-logs
    - Modes: execute

  ✗ gemini (not found)

  ✓ droid (v0.8.1)
    - Capabilities: json, debug-stream
    - Modes: auto-low, auto-medium, auto-high
```

#### `sb run`

Execute an intent across selected agents.

```bash
# Run review intent with default agents
sb run --intent review --base main --head feature-branch

# Specify agents explicitly
sb run --intent review --base main --head feature-branch --agent claude,codex

# Use all detected agents
sb run --intent review --base main --head feature-branch --agent all

# With live streaming
sb run --intent question --prompt "How does auth work?" --watch

# Custom mode
sb run --intent refactor --mode apply --file src/app.ts

# With reduction
sb run --intent review --base main --head HEAD --reduce consolidate --reduce-with claude
```

**Common Flags:**
- `--intent <type>` — Intent type (review, refactor, question, etc.)
- `--agent <list>` — Comma-separated agent names or 'all'
- `--mode <name>` — Permission mode (read, ask, plan, apply, research)
- `--watch` — Enable live streaming
- `--json` — Output as JSON
- `--reduce <strategy>` — Enable result consolidation (summary, dedupe, consolidate)
- `--reduce-with <agent>` — Agent to use for reduction

**Intent-Specific Flags:**

Review:
- `--base <ref>` — Base git reference
- `--head <ref>` — Head git reference (default: HEAD)

Question:
- `--prompt <text>` — Question to ask
- `--context <files>` — Files to include as context

Refactor:
- `--file <path>` — File to refactor
- `--prompt <text>` — Refactoring instructions

#### `sb review`

Convenience command for code review (wraps `sb run --intent review`).

```bash
# Review single PR
sb review --base main --head feature-branch

# Review with specific agents
sb review --base main --head feature-branch --agent claude,codex

# Review entire Graphite stack
sb review --stack

# Review with reduction
sb review --base main --head HEAD --reduce consolidate
```

#### `sb watch`

Attach to running or completed run for log viewing.

```bash
# Attach to running operation
sb watch <run-id>

# Tail historical logs (no live updates)
sb watch <run-id> --no-follow

# JSON output for parsing
sb watch <run-id> --json

# Filter by agent
sb watch <run-id> --agent claude
```

#### `sb plan`

Preview what would be executed without running.

```bash
# Show planned execution
sb plan --intent review --base main --head feature-branch

# JSON output
sb plan --intent review --base main --head feature-branch --json
```

**Output:**
```
Plan for run-abc123:
  Intent: review
  Mode: plan
  Agents: claude, codex

  Claude Code:
    Command: claude-code --non-interactive --permission-mode plan --output-format stream-json < /tmp/patch-abc123.diff
    Capabilities: streaming, json, stdin

  Codex:
    Command: codex exec "Review this code" --json
    Input: patch file (stdin not supported)
    Capabilities: json, session-logs

  Safety: patch mode (no worktree needed)
  Reduction: disabled
```

#### `sb daemon`

Manage background daemon for live streaming.

```bash
# Start daemon
sb daemon start

# Stop daemon
sb daemon stop

# Check daemon status
sb daemon status

# Restart daemon
sb daemon restart
```

### 7.2 Utility Commands

#### `sb config`

Manage configuration files.

```bash
# View merged config
sb config show

# Get specific value
sb config get agents.default

# Set value
sb config set reduction.enabled true

# Edit in $EDITOR
sb config edit

# Validate config files
sb config validate
```

#### `sb logs`

View historical logs.

```bash
# List recent runs
sb logs

# Show logs for specific run
sb logs <run-id>

# Export to file
sb logs <run-id> --export run-abc123.ndjson
```

#### `sb clean`

Clean up logs and temporary files.

```bash
# Remove old logs (keeps last 30 days)
sb clean --logs

# Remove worktrees
sb clean --worktrees

# Clean everything
sb clean --all

# Dry run
sb clean --all --dry-run
```

---

## 8. Adapter System

### 8.1 Adapter Interface

All adapters implement `BaseAdapter`:

```typescript
interface BaseAdapter {
  // Metadata
  name: string
  displayName: string

  // Detection
  detect(): Promise<DetectionResult>
  getCapabilities(): Capabilities

  // Execution
  execute(intent: Intent, options: ExecuteOptions): Promise<ExecutionHandle>

  // Output processing
  normalizeOutput(raw: unknown, intent: Intent): NormalizedResult
}

interface DetectionResult {
  available: boolean
  version?: string
  path?: string
  error?: string
}

interface Capabilities {
  streaming: boolean
  jsonOutput: boolean
  stdinSupport: boolean
  needsWorkingDir: boolean
  supportedModes: string[]
  supportedIntents: string[]
}

interface ExecutionHandle {
  runId: string
  agent: string
  process: ChildProcess
  events: AsyncIterator<Event>
  promise: Promise<NormalizedResult>
}
```

### 8.2 Adapter Versioning

**Hybrid Strategy:**
1. Ship known version specs for common releases
2. Runtime capability probing for unknown versions
3. Graceful degradation with warnings

**Version Detection:**
```typescript
async function detectVersion(binPath: string): Promise<string | null> {
  const result = await spawn(binPath, ['--version'])
  const output = result.stdout

  // Parse version from output
  const match = output.match(/version\s+(\d+\.\d+\.\d+)/)
  return match?.[1] ?? null
}
```

**Capability Probing:**
```typescript
async function probeCapabilities(binPath: string): Promise<Capabilities> {
  // Check for JSON support
  const helpText = await spawn(binPath, ['--help'])
  const supportsJson = helpText.includes('--json') || helpText.includes('--output-format')

  // Check for streaming
  const supportsStreaming = helpText.includes('--stream') || helpText.includes('stream-json')

  // Check stdin
  const supportsStdin = !helpText.includes('--no-stdin')

  return {
    jsonOutput: supportsJson,
    streaming: supportsStreaming,
    stdinSupport: supportsStdin,
    // ... other capabilities
  }
}
```

**⚠️ Important: Spec Fixtures as Source of Truth**

The capability probing code above is a **fallback only**. Primary adapter configuration uses machine-readable spec fixtures:

```typescript
// packages/providers/src/claude-code/specs/v2.1.4.json
{
  "toolVersion": "2.1.4",           // Tool version
  "schemaVersion": "1.0.0",         // Output schema version (separate!)
  "capabilities": {
    "streaming": true,
    "jsonOutput": true,
    "stdinSupport": true
  },
  "flags": {
    "permissionMode": "--permission-mode",
    "outputFormat": "--output-format"
  },
  "outputSchemas": {
    "review": {
      "schemaVersion": "1.0.0",     // Intent-specific schema version
      "fields": ["summary", "findings", "files", "suggestedCommits"]
    },
    "refactor": {
      "schemaVersion": "1.0.0",
      "fields": ["summary", "changes", "diff"]
    }
  },
  "smokeTests": [
    {"command": ["--version"], "expectContains": "2.1.4"},
    {"command": ["--non-interactive", "--help"], "exitCode": 0}
  ]
}
```

**Version Mapping Strategy:**

Tool versions and schema versions are **decoupled**:

```typescript
// packages/providers/src/claude-code/version-map.json
{
  "schemaVersions": {
    "1.0.0": {
      "description": "Initial review schema",
      "toolVersions": ["2.1.4", "2.1.5", "2.1.6"],  // These all produce same schema
      "introduced": "2.1.4"
    },
    "1.1.0": {
      "description": "Added confidence scores",
      "toolVersions": ["2.2.0", "2.2.1"],           // Breaking change at 2.2.0
      "introduced": "2.2.0"
    },
    "2.0.0": {
      "description": "Restructured findings format",
      "toolVersions": ["3.0.0", "3.0.1"],           // Major schema change
      "introduced": "3.0.0"
    }
  }
}
```

**How It Works:**

1. **Detect tool version:** `claude-code --version` → `2.1.5`
2. **Load tool spec:** `specs/v2.1.5.json` (or closest match)
3. **Check schema version:** Spec declares `schemaVersion: "1.0.0"`
4. **Use schema:** Validate output against schema v1.0.0
5. **If tool not in map:** Fall back to latest compatible schema version

**Schema Version Increments:**
- **Patch (1.0.0 → 1.0.1):** Bug fixes, no field changes
- **Minor (1.0.0 → 1.1.0):** Add optional fields, backward compatible
- **Major (1.0.0 → 2.0.0):** Breaking changes (rename/remove fields)

**Example Scenario:**
```
Claude Code v2.1.4 released → outputs schema v1.0.0
Claude Code v2.1.5 released → outputs schema v1.0.0 (no schema change)
  → We reuse v2.1.4's schema definition, update version-map.json
  → No new schema file needed!

Claude Code v2.2.0 released → outputs schema v1.1.0 (adds "confidence" field)
  → We create new schema v1.1.0 definition
  → Update version-map.json to map v2.2.0 → schema v1.1.0
```

**Why Spec Fixtures:**
- **Reliability:** No parsing of locale-dependent help text
- **Versioning:** Explicit mapping of versions to capabilities
- **Testing:** Smoke tests validate tool behavior matches spec
- **Maintenance:** CF Sandbox diffs against fixtures, not help output

**Help Parsing Limitations:**
- Help text varies by locale (LANG env var)
- ANSI color codes break pattern matching
- Line wrapping depends on terminal width
- Output format changes between versions

**Probing is Only Used When:**
- Tool version not found in spec fixtures
- User overrides with custom tool path
- Development/testing of new tool versions

### 8.3 Automated Adapter Maintenance

**Cloudflare Sandbox Checks:**

Run daily and on-demand to detect tool changes:

```typescript
// Pseudo-code for CF Worker/Sandbox
async function checkAdapterDrift() {
  const tools = ['claude-code', 'codex', 'gemini-cli', 'droid']

  for (const tool of tools) {
    // Install latest version
    await installTool(tool)

    // Parse --help output
    const helpText = await runCommand(`${tool} --help`)
    const parsedFlags = parseHelpOutput(helpText)

    // Compare with known spec
    const knownSpec = await fetchSpec(`adapters/${tool}/spec.json`)
    const diff = diffSpecs(knownSpec, parsedFlags)

    if (diff.hasChanges) {
      // Generate adapter update
      const updatedAdapter = generateAdapterCode(diff)

      // Create PR
      await createPR({
        title: `[adapter] Update ${tool} adapter for new flags`,
        body: formatDiff(diff),
        files: {
          [`packages/providers/src/${tool}/adapter.ts`]: updatedAdapter,
          [`packages/providers/src/${tool}/spec.json`]: JSON.stringify(parsedFlags)
        }
      })
    }
  }
}
```

**Help Output Parsing:**
```typescript
function parseHelpOutput(helpText: string): ParsedSpec {
  const flags: FlagSpec[] = []

  // Common patterns:
  // --flag <arg>    Description
  // -f, --flag      Description

  const flagPattern = /^\s*(-\w)?(?:,\s*)?(--[\w-]+)(?:\s+<(\w+)>)?\s+(.+)$/gm

  let match
  while ((match = flagPattern.exec(helpText)) !== null) {
    flags.push({
      short: match[1],
      long: match[2],
      arg: match[3],
      description: match[4]
    })
  }

  return { flags, version: detectVersion(helpText) }
}
```

---

## 9. Result Consolidation

### 9.1 Reduction Strategies

**Built-in Strategies:**

1. **`summary`** — High-level overview of all agent outputs
   - Aggregate key points from each agent
   - No deduplication or ranking
   - Quick read for decision-making

2. **`dedupe`** — Remove duplicate findings across agents
   - Identify similar findings (fuzzy match on file, line, message)
   - Keep highest severity instance
   - Note which agents agreed

3. **`consolidate`** — Full analysis with consensus tracking
   - Deduplicate findings
   - Identify consensus (multiple agents agree)
   - Highlight divergence (conflicting recommendations)
   - Rank by severity and confidence
   - Synthesize recommended action

**Example Consolidated Output:**
```markdown
# Code Review Consolidation

## Consensus Findings (3/3 agents agree)

### Critical: Unvalidated User Input (src/auth.ts:42)
**Agreement:** claude, codex, gemini

User input from request body is directly interpolated into SQL query without validation or parameterization.

**Suggested Fix:**
```typescript
const user = await db.query('SELECT * FROM users WHERE id = ?', [req.body.userId])
```

## Divergent Findings

### Performance Concern (src/api.ts:128)
**Claude:** Suggests caching API responses (severity: medium)
**Codex:** No issue detected
**Gemini:** Suggests debouncing requests (severity: low)

**Recommended Action:** Implement response caching as it provides clear performance benefit.

## Unique Findings

### Type Safety (src/utils.ts:67) — Claude only
Using `any` type defeats TypeScript safety. Consider using generics.
```

### 9.2 Reduction Execution

**Process:**
1. Collect all agent results
2. Validate against intent schema
3. Feed to reducer agent with special prompt
4. Parse and structure consolidated output

**Reducer Prompt Template:**
```
You are analyzing code review results from multiple AI agents.

Results:
<agent name="claude">
{json output}
</agent>

<agent name="codex">
{json output}
</agent>

<agent name="gemini">
{json output}
</agent>

Your task:
1. Identify findings where multiple agents agree (consensus)
2. Highlight findings where agents disagree (divergence)
3. Note unique findings from individual agents
4. Rank all findings by severity and confidence
5. Provide recommended actions

Output format: {consolidation schema}
```

---

## 10. Open Questions & Future Work

### 10.1 Known Limitations

**Version 1.0 Scope:**
- Limited to 5 core intents (review, refactor, question, analyze, fix)
- Basic unified timeline UX (no rich TUI)
- Manual adapter updates (automated checks run separately)
- SQLite for local storage only (no shared/remote state)

### 10.2 Future Enhancements

**Rich Terminal UI:**
- Interactive dashboard with split panes per agent
- Real-time progress bars and token counters
- Filterable/searchable event logs
- Keyboard shortcuts for navigation

**MCP Server Integration:**
- Expose Switchback functionality via Model Context Protocol
- Allow other agents to orchestrate multi-agent runs
- Query historical results programmatically

**Prompt Library:**
- Pre-built prompt templates for common tasks
- Shareable prompt collections
- Intent-specific prompt customization

**Extended Safety:**
- Dry-run mode with approval gates
- Diff preview before applying changes
- Rollback/undo for mutations

**Cost Tracking:**
- Token usage tracking per agent
- Budget limits and warnings
- Cost reporting and analytics

**Distributed Execution:**
- Remote agent execution (API-based agents)
- Cloud-based reduction (avoid local rate limits)
- Shared result cache across team

**Advanced Reduction:**
- Multi-round reduction (synthesize, then verify)
- Confidence scoring based on agent agreement
- Automated test validation of suggestions

### 10.3 Research Questions

1. **Schema Evolution:** How to handle breaking changes in intent schemas while maintaining backward compatibility?

2. **Streaming Reliability:** How to handle partial events when agents crash or timeout mid-stream?

3. **Patch Size Limits:** When should large diffs be automatically chunked? How to maintain context across chunks?

4. **Tool Compatibility Matrix:** Some tools work better for certain tasks - how to guide users to optimal tool selection?

5. **Permission Granularity:** Do we need finer-grained permissions (allow grep but not git, allow read but not network)?

---

## 11. Success Metrics

### 11.1 Adoption Metrics

- **Agent Coverage:** Number of supported agent CLIs
- **Intent Coverage:** Number of supported intent types
- **Configuration Adoption:** % of projects with committed `sb.config.toml`

### 11.2 Performance Metrics

- **Execution Time:** P50/P95 latency for scatter-gather operations
- **Reduction Quality:** User satisfaction with consolidated outputs
- **Safety:** Zero accidental mutations in `plan` mode

### 11.3 Developer Experience

- **Time Savings:** Reduction in time to review code vs manual multi-tool usage
- **Error Rate:** Frequency of adapter failures/version mismatches
- **Documentation Quality:** User-reported clarity of config and CLI docs

---

## 12. Timeline & Milestones

### Phase 1: Foundation (Weeks 1-2)
- [ ] Monorepo setup with workspaces
- [ ] Core types and interfaces (`@switchback/types`)
- [ ] Basic config loading and merging
- [ ] Detection system with version probing

### Phase 2: Core Orchestration (Weeks 3-4)
- [ ] Intent system and schemas
- [ ] Event streaming infrastructure
- [ ] SQLite persistence layer
- [ ] Standalone process model

### Phase 3: Adapters (Weeks 5-6)
- [ ] BaseAdapter implementation
- [ ] Claude Code adapter
- [ ] Codex adapter
- [ ] Gemini adapter
- [ ] Factory Droid adapter

### Phase 4: CLI & UX (Weeks 7-8)
- [ ] Commander.js command structure
- [ ] `sb run`, `sb review`, `sb detect` commands
- [ ] Unified timeline streaming UX
- [ ] `sb config` management

### Phase 5: Safety & Reduction (Weeks 9-10)
- [ ] Patch generation and feeding
- [ ] Ephemeral worktree management
- [ ] Mode system and permission mapping
- [ ] Reduction strategies implementation

### Phase 6: Polish & Testing (Weeks 11-12)
- [ ] Comprehensive adapter tests
- [ ] Integration test suite
- [ ] Documentation and examples
- [ ] Beta release

---

## Appendix A: Example Workflows

### A.1 Code Review Workflow

```bash
# 1. Detect available agents
sb detect

# 2. Review current branch against main
sb review --base main --head HEAD --agent claude,codex

# 3. Review with consolidation
sb review --base main --head HEAD --agent all --reduce consolidate

# 4. Review entire Graphite stack
sb review --stack --reduce consolidate --reduce-with claude
```

### A.2 Refactoring Workflow

```bash
# 1. Ask multiple agents for refactoring suggestions (read-only)
sb run --intent refactor --file src/legacy.ts --mode plan --agent all

# 2. Review suggestions, choose approach

# 3. Apply refactoring with single agent
sb run --intent refactor --file src/legacy.ts --mode apply --agent claude \
  --prompt "Extract user validation into separate module"
```

### A.3 Q&A Workflow

```bash
# 1. Ask question with live streaming
sb run --intent question --watch \
  --prompt "How does the authentication middleware work?" \
  --context "src/auth/*" \
  --agent claude,codex

# 2. Get consolidated answer
sb run --intent question \
  --prompt "What are the security implications of the current auth flow?" \
  --context "src/auth/*" \
  --agent all --reduce summary
```

---

## Appendix B: Configuration Examples

### B.1 Minimal Global Config

```toml
# ~/.config/switchback/config.toml

[agents]
default = ["claude", "codex"]

[reduction]
default_agent = "claude"
default_model = "claude-sonnet-4.5-haiku"
```

### B.2 Full Project Config

```toml
# sb.config.toml

[agents]
default = ["claude", "codex", "gemini"]

[agents.concurrency]
claude = 2
codex = 3
gemini = 4

[modes.strict-review]
allow = ["read", "grep"]
description = "Read-only review for security-sensitive code"

[modes.ai-pair]
allow = ["read", "grep", "execute"]
description = "Pairing mode with tool execution"

[reduction]
enabled = true
default_strategy = "consolidate"

[safety]
prefer_patches = true
cleanup_worktrees = true

[intents.review]
mode = "strict-review"
default_agents = ["claude", "codex"]

[intents.refactor]
mode = "ai-pair"
default_agents = ["claude"]

[output]
colors = true
timestamps = false
```

---

## Appendix C: Technical Decisions Log

| Decision | Rationale | Trade-offs | Date |
|----------|-----------|------------|------|
| Bun as runtime | Native TypeScript, fast, built-in SQLite | Newer ecosystem, smaller community | 2025-10-21 |
| Hybrid process model | Supports both batch and interactive use cases | Two code paths to maintain | 2025-10-21 |
| Intent-specific schemas | Allows optimization per task type | More schema definitions to maintain | 2025-10-21 |
| Mode-based permissions | Flexible, extensible, tool-agnostic | Requires mapping logic per adapter | 2025-10-21 |
| TOML for config | Human-friendly, supports comments | Less common in JS ecosystem than JSON/YAML | 2025-10-21 |
| `sb.config.toml` filename | Explicit, modern convention | Longer than `.sbrc` | 2025-10-21 |
| SQLite for persistence | No external deps, portable, queryable | Single-machine only (no distributed state) | 2025-10-21 |
| Unified timeline UX | Simple, works everywhere, low complexity | Less information density than split panes | 2025-10-21 |
| Schema versioning with semver | Enables schema evolution without breaking compatibility | Additional validation complexity | 2025-10-21 |
| Best-effort permission model (Phase 1) | Simpler initial implementation, relies on tool cooperation | Cannot guarantee safety without OS-level sandboxing | 2025-10-21 |
| Dual storage (NDJSON + SQLite) | Optimizes for both streaming and querying use cases | Higher I/O overhead, requires retention policies | 2025-10-21 |
| Spec fixtures as primary adapter config | Reliable, testable, version-specific configuration | Must maintain fixtures for each tool version | 2025-10-21 |
| Daemon lifecycle management | Enables safe daemon operations with health checks | Additional complexity for PID files, sockets, versioning | 2025-10-21 |

**Revision History:**
- 2025-10-21: Initial draft
- 2025-10-21: Updated based on Codex architectural review (added daemon lifecycle, clarified permission limitations, added schema versioning, retention policies, spec fixture strategy, workspace config)

---

**End of PRD**
