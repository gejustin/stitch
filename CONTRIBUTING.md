# Contributing to Stitch

## Dev Setup

```bash
git clone https://github.com/gejustin/stitch.git
cd stitch
bun install
bun run build
```

Run the CLI locally:

```bash
bun run stitch compile --target react
```

## Module Boundaries

```
packages/core/src/
├── types.ts       # THE contract. All modules import from here. Imports nothing.
├── cli/           # Command parsing + terminal output. No business logic.
├── core/          # Engine, config, parser, tokens, cache, state.
├── ai/            # AI service boundary. Knows nothing about CLI.
└── targets/       # Target functions: spec + tokens → files. No shared state.
```

Rules:
- `types.ts` is the single source of truth for all shared types
- CLI calls engine, formats output. No compilation logic in CLI.
- AI module and CLI module never import from each other. Engine connects them.
- Each target is a pure function: spec + tokens → files

## Domain Language

| Term | Meaning |
| ---- | ------- |
| **Spec** | YAML file describing a token set or component |
| **Resolve** | Replace token references with concrete values |
| **Generate** | AI creates code from a spec (non-deterministic) |
| **Compile** | Full pipeline: parse → resolve → generate → validate → write |
| **Lock** | Mark a component as approved — skip on recompile |
| **Cache hit** | Input hash matches stored output — skip generation |

## Naming Conventions

- **PascalCase**: types, interfaces, components (`ParsedComponent`, `StitchConfig`)
- **camelCase**: functions, variables (`loadConfig`, `resolvedTokens`)
- **kebab-case**: file names (`config.ts`, `state-export.ts`)

## Error Handling

Use factory functions from `core/errors.ts`:

```typescript
import { schemaViolation, configError } from "./core/errors.js";

// Good — domain error with context
throw schemaViolation(path, line, "missing required field 'name'");

// Bad — generic throw
throw new Error("missing field");
```

Error codes: S-series (schema), V-series (validation), A-series (AI), X-series (state).

## Testing

```bash
bun test              # run all tests
bun test --watch      # watch mode
bun test <file>       # run specific test file
```

Tests mirror `src/` structure under `packages/core/test/`.
Fixtures live in `packages/core/test/fixtures/`.

When testing CLI commands or engine behavior, mock the AI service — never make real API calls in tests.

## TypeScript

- Strict mode. No `any`.
- Discriminated unions for state machines.
- Runtime: Bun. Build: `tsc -p tsconfig.build.json`.

```bash
bun run typecheck     # type check without emitting
```

## Linting

Trunk manages all linters (Prettier, ESLint, shell hooks):

```bash
bun run lint:fix      # auto-fix lint issues
```

## Commits

Format: `<type>: <description>`

Types: `fix`, `feat`, `docs`, `test`, `chore`, `perf`, `refactor`

## Pull Requests

Use the PR template at `.github/PULL_REQUEST_TEMPLATE.md`. Include:
- What changed and why
- How to test
- Any breaking changes

## Reference

- [CLAUDE.md](./CLAUDE.md) — AI agent instructions (source of truth for conventions)
- [docs/SPEC.md](./docs/SPEC.md) — Full engine specification
- [docs/ROADMAP.md](./docs/ROADMAP.md) — Versioned milestones
