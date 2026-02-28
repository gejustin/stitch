# Stitch — AI Agent Instructions

## What Is This

Design engine. YAML specs + tokens → React components via AI generation + deterministic token compilation.

## Module Boundaries (ENFORCED)

- `types.ts` is the contract. All modules import from it. It imports from nothing.
- `cli/` calls engine, formats output. No compilation logic here.
- `ai/` knows nothing about CLI. CLI knows nothing about AI. Engine connects them.
- Each target is a function: spec + tokens → files. No shared state between targets.
- Errors: factory functions in `core/errors.ts`, not generic throws. Include sourcePath + line when available.

## Conventions

- **Runtime**: Bun. **Lint**: Trunk (`bun run lint:fix`). **Tests**: `bun test`. **Typecheck**: `bun run typecheck`.
- TypeScript strict. No `any`. Discriminated unions for state machines.
- Naming: PascalCase types/components, camelCase functions/variables, kebab-case files.
- Imports: relative within modules, `@/*` for cross-module.

## Domain Language

- **Spec**: YAML file describing a token set or component
- **Resolve**: Replace token references with concrete values
- **Generate**: AI creates code from a spec (non-deterministic)
- **Compile**: Full pipeline: parse → resolve → generate → validate → write
- **Lock**: Mark a component as approved — skip on recompile
- **Cache hit**: Input hash matches stored output — skip generation

## Publishing

Not published to npm yet. The CLI is the product. Run locally via `bun run stitch`.

## What NOT To Do

- Don't add plugin abstractions. React, Storybook, Docs are hardcoded. Extract after 3+ targets.
- Don't add token modes/themes. Post-MVP.
- Don't split compound components into multiple files. Single file for MVP.
- Don't over-engineer error handling. Fatal = stop. Component = skip. Warning = report.
