# TYPESCRIPT RULES

## Compiler & Project Settings

- `tsconfig.json` enforces `strict`, `noUncheckedIndexedAccess`, and Bun bundler resolution. Do not relax these flags locally; if a stricter flag blocks work, document the trade-off in Linear before changing it.
- Always use type-only imports where possible (`import type { Schema } from './schema'`). Enable `--verbatimModuleSyntax` by respecting existing import order.
- Prefer explicit return types on exported functions and adapters; internal helpers may rely on inference if readability improves.

## Patterns & Conventions

- Model intent payloads and adapter contracts with discriminated unions so invalid states are unrepresentable.
- Use `satisfies` to lock shape expectations when composing config objects (`const schema = {...} as const satisfies IntentSchema`).
- Favor `readonly` arrays/tuples for static command descriptors to avoid accidental mutation.
- Avoid `any`; reach for `unknown`, generics, or branded types (`type AdapterId = Brand<string, 'AdapterId'>`).
- Surface asynchronous work with `Promise`-returning functions; prefer `async`/`await` for clarity and wrap streaming APIs in `ReadableStream` helpers.
- Validate runtime payloads with `zod`; export schemas alongside TypeScript types so adapters and reducers can assert intent compatibility.

## Error Handling

- Throw typed Errors with clear codes (`new SwitchbackError('ADAPTER_MISSING', { adapterId })`).
- Bubble tool output through result objects rather than throwing raw responses; reducers depend on consistent shapes.
- When narrowing errors, use `instanceof` or branded tags; avoid substring matching on error messages.

## File Organization

- Place core orchestration in `src/core/*`, adapters in `src/adapters/<tool>/`, reducers in `src/reducers/*`, and shared utilities in `src/shared/*` as the codebase grows.
- Keep tests mirrored under `tests/<area>/<feature>.test.ts` with matching module paths.
- Use kebab-case filenames; add `.test.ts` suffix for test files and `.spec.ts` when verifying schema compliance.

## Documentation in Code

- Add concise comments above complex control flow (e.g., scatter/gather coordination) explaining *why* a branch exists.
- Annotate temporary feature flags with references to the owning Linear issue (`// SB-210: Remove after reducers support incremental sync`).
