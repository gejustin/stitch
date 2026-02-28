# Stitch — AI Agent Instructions

## What Is This

Design engine. YAML specs → React components via AI generation + deterministic token compilation.

## Architecture

```
src/
├── cli/           # Command parsing + terminal output. NO business logic.
├── core/          # Engine: config, parser, tokens, cache, state, orchestrator
├── targets/       # Hardcoded generators. React only for MVP.
├── ai/            # AI client + prompts + validation gate. Isolated.
└── types.ts       # ALL shared types. Single source of truth.
```

## Module Boundaries (ENFORCED)

- `types.ts` is the contract. All modules import from it. It imports from nothing.
- `cli/` calls engine, formats output. If you're writing compilation logic here, wrong module.
- `ai/` knows nothing about CLI. CLI knows nothing about AI. Engine connects them.
- Each target is a function: spec + tokens → files. No shared state between targets.
- Errors are domain-specific: factory functions in `core/errors.ts`, not generic throws.

## Conventions

- **Runtime**: Bun
- **Types**: TypeScript strict. No `any`. Discriminated unions for state machines.
- **Formatting**: Prettier (2-space indent, double quotes). Trunk orchestrates Prettier + ESLint. Run `bun run lint:fix` before commit.
- **Tests**: Bun test runner. Mirror src/ structure in test/. TDD: write test first.
- **Naming**: PascalCase for types/components, camelCase for functions/variables, kebab-case for files.
- **Errors**: Use error factory functions from `core/errors.ts`. Include sourcePath + line when available. Suggest fixes.
- **Hashing**: Use `core/hasher.ts` for all hashing. SHA-256, deterministic.
- **Imports**: Use relative imports within modules, `@/*` paths for cross-module.

## TDD Protocol

1. Write a failing test (red)
2. Write minimum code to pass (green)
3. Refactor if needed
4. `bun run lint:fix` + typecheck
5. Commit

## Domain Language

- **Spec**: A YAML file describing a token set or component
- **Resolve**: Replace token references with concrete values
- **Generate**: AI creates code from a spec (non-deterministic)
- **Compile**: The full pipeline: parse → resolve → generate → validate → write
- **Lock**: Mark a component as approved — skip on recompile
- **Cache hit**: Input hash matches stored output — skip generation

## Publishing

- **Only `@stitch-ds/core` is published to npm today.** The CLI is the product.
- Monorepo structure is primarily for tooling/dev isolation. Multi-package publishing possible but not the design driver.

## What NOT To Do

- Don't add plugin abstractions. React, Storybook, Docs are hardcoded. Extract after 3+ targets.
- Don't add token modes/themes. Post-MVP.
- Don't split compound components into multiple files. Single file for MVP.
- Don't add `stitch init`. Manual setup from reference specs.
- Don't over-engineer error handling. Fatal = stop. Component = skip. Warning = report.
