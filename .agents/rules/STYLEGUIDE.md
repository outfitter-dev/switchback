# STYLE GUIDE

## Voice & Tone

- **Factual and agent-friendly:** Start with what the command does, list flags explicitly, and avoid marketing language. Example: “`sb review` runs all configured agents in parallel and normalizes findings to JSON.”
- **Calm confidence:** Highlight guarantees (safety checks, schema versions) without hype. Prefer “Switchback replays events to SQLite for later inspection” over “Switchback is insanely observant.”
- **Actionable first:** Lead with instructions; rationale follows in short supporting sentences.

## Naming the Project

- Use **Switchback** when referring to the product, architecture, or documentation sections.
- Use backticked `sb` for CLI examples, config keys, or code identifiers (`sb.config.toml`, `sb detect`).

## Writing Patterns

- Reference intent names, modes, and adapters literally (`intent: review`, `mode: plan`, `adapter: claude`).
- Prefer ordered lists when sequencing steps (detect → review → reduce) and bullet lists for parallel options.
- Link other rule docs relatively: `See [GRAPHITE.md](./GRAPHITE.md)`.
- Include concrete command blocks that an agent can copy-paste without modification.

## Changelog & PR Notes

- Lead with user-facing change (“Adds reducer hook for consolidated findings”).
- Enumerate validation (`bun test`, manual CLI run) as bullets.
- Reference Linear IDs in closing statements (`Fixes: SB-204`).

## Review Checklist

- [ ] Are Switchback/`sb` named correctly?
- [ ] Do command examples reflect actual flags and defaults?
- [ ] Are references to intents, modes, and adapters literal and precise?
- [ ] Did you cite relevant rule docs or Linear issues?
