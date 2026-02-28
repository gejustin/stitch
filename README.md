# Stitch

Design specs in, production components out.

## What It Does

Stitch is a design engine that compiles YAML specifications into production-ready React components. Token specs compile deterministically to CSS custom properties and Tailwind `@theme` blocks -- no AI involved. Component specs are generated via Claude, then validated through an in-memory TypeScript typechecker before being accepted. Change nothing, rebuild instantly. Change one token, only affected components regenerate.

## Quick Demo

Define tokens:

```yaml
# stitch/tokens/colors.yaml
colors:
  primitive:
    blue-500: "#3b82f6"
    blue-600: "#2563eb"
    white: "#ffffff"
    gray-900: "#18181b"
  semantic:
    primary: "{colors.primitive.blue-500}"
    primary-hover: "{colors.primitive.blue-600}"
    background: "{colors.primitive.white}"
    foreground: "{colors.primitive.gray-900}"
```

Describe a component:

```yaml
# stitch/components/button.yaml
name: Button
description: |
  The primary action trigger. Confident and immediate --
  not cautious. Clear visual hierarchy between variants.
tokens:
  uses:
    - colors.primary
    - colors.destructive
    - spacing.md
    - typography.label
variants:
  primary: Bold, high-contrast. Solid fill with primary color, white text.
  secondary: Softer, lower commitment. Outlined or muted fill.
  ghost: Nearly invisible until hovered.
sizes:
  sm: Inline actions, tight spaces.
  md: Default. Forms, cards.
  lg: Hero moments. Primary CTA.
accessibility:
  touch-target: "44x44"
  keyboard: Tab focuses. Enter and Space activate.
```

Compile:

```bash
bun run stitch compile
```

Output:

```
dist/react/
├── components/
│   ├── button/
│   │   ├── button.tsx
│   │   └── index.ts
│   └── index.ts
├── tokens/
│   ├── tokens.css
│   └── tailwind.css
├── lib/
│   └── utils.ts
├── index.ts
└── package.json
```

Generated components use CVA for variants, Tailwind v4 tokens via `@theme`, TypeScript strict mode, and React 19 conventions.

## Getting Started

```bash
git clone https://github.com/gejustin/stitch.git
cd stitch
bun install
bun run build
```

Set your API key (only needed for component generation, not token compilation):

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

Run the CLI:

```bash
bun run stitch compile
bun run stitch validate
bun run stitch status
```

Or scaffold a new project:

```bash
bun run stitch init
```

## Spec Authoring

See [docs/SPEC.md](./docs/SPEC.md) for the full spec authoring guide -- token specs, component specs, composition, and examples.

## CLI Reference

### `stitch compile`

Compile specs into code.

```
stitch compile [options]

Options:
  --component <name>    Compile a single component (enables streaming)
  --target <name>       Compile for a specific target only
  --force               Ignore cache and locks
  --dry-run             Show what would change without writing files
  --concurrency <n>     Max parallel AI requests (default: 8)
  --timeout <seconds>   Per-component AI timeout (default: 180)
  --no-validate         Skip post-generation typecheck
  --verbose             Full component list even for large builds
  --json                Output NDJSON streaming events
```

### `stitch status`

Show component build status (locked, cached, spec-changed).

```
stitch status [options]

Options:
  --target <name>       Filter by target
  --json                Output as JSON
```

### `stitch validate`

Check all specs for schema violations, unknown token references, and circular dependencies. No AI calls.

```
stitch validate [options]

Options:
  --json                Output as JSON
```

### `stitch lock <component>`

Lock a component -- skip on recompile.

```
stitch lock <component> [options]

Options:
  --target <name>       Lock for specific target only
  --all                 Lock all targets
```

### `stitch unlock <component>`

Unlock a component -- include in next compile.

```
stitch unlock <component> [options]

Options:
  --target <name>       Unlock for specific target only
  --all                 Unlock all targets
```

### `stitch rollback <component>`

Restore previous generation from history.

```
stitch rollback <component> [options]

Options:
  --target <name>       Target to rollback (default: react)
  --dry-run             Show what would be restored without writing
```

### `stitch state export`

Export state + artifacts to a portable bundle.

```
stitch state export [options]

Options:
  --output <path>       Output file path (default: stitch-export.json)
  --component <name>    Export specific component only
```

### `stitch state import <path>`

Import state + artifacts from an export bundle.

```
stitch state import <path> [options]

Options:
  --component <name>    Import specific component only
  --force               Overwrite locked components
```

### `stitch init [name]`

Scaffold a new Stitch design system. Interactive by default.

```
stitch init [name] [options]

Options:
  --force               Overwrite existing files
  --no-interactive      Skip interactive prompts, use templates only
```

## Config Reference

`stitch.config.yaml` lives at the project root.

```yaml
# Required
name: my-design-system # Design system name
version: 0.1.0 # SemVer

# Optional
description: | # System personality. Flows into AI prompt.
  Professional but not sterile. Generous whitespace,
  confident typography, restrained color.

# Optional — paths relative to config file (defaults shown)
tokens: stitch/tokens/ # Directory containing token YAML files
components: stitch/components/ # Directory containing component YAML files

# Optional — design system prompt file injected into AI context
prompt: stitch/prompt.md

# Required — at least one target
targets:
  react:
    output: dist/react/ # Output directory for generated code
    options:
      styling: cva+tailwind # Styling strategy (only cva+tailwind for now)
      typescript: strict # TypeScript mode
      storybook: true # Generate CSF3 stories alongside components

# Optional — AI provider config (overrides env vars)
ai:
  provider: anthropic # "anthropic" or "vertex"
  model: claude-sonnet-4-6
  region: us-east5 # Required for vertex
  project: my-gcp-project # Required for vertex
```

## How It Works

```
YAML specs --> Parser --> Token Resolver --> CSS + @theme (deterministic)
                 |
                 +--> Dep Graph --> AI Generation --> Validation Gate --> .tsx files
                                        |                   |
                                   Claude API          TypeScript strict
                                   + prompt cache       in-memory check
```

**Token compilation** is deterministic. YAML token specs resolve references and compile to CSS custom properties and Tailwind `@theme` blocks. Same input, same output.

**Dependency graph** determines compilation order. Compound components (e.g., Combobox using Input) compile after their dependencies so child props interfaces can be injected into the parent prompt.

**AI generation** sends component specs + resolved tokens + the React prompt template to Claude. Prompt caching is built in -- first component in a batch pays full cost, subsequent components hit cache for 90%+ input token savings.

**Validation gate** typechecks every generated component in-memory with TypeScript strict mode before accepting it. Failed checks feed error context back to the model for retry (up to 3 attempts). This is not "generate and hope."

**Content-addressable caching** hashes all inputs (spec, tokens, prompt, model ID, config, dependency interfaces) into a single SHA-256 cache key. Change nothing, skip generation. Change one token value, only affected components regenerate.

**Locking** freezes a component after review. `stitch lock Button` prevents regeneration on subsequent compiles. Unlock to regenerate from an updated spec.

## Supported AI Providers

| Provider               | Environment Variables                                                                               |
| ---------------------- | --------------------------------------------------------------------------------------------------- |
| Anthropic API          | `ANTHROPIC_API_KEY`                                                                                 |
| Google Cloud Vertex AI | `ANTHROPIC_VERTEX_PROJECT_ID` + `CLOUD_ML_REGION` (fallback: `GOOGLE_CLOUD_PROJECT` for project ID) |

Token compilation (YAML to CSS) works without any API key. Component generation requires a configured provider.

## Error Codes

| Code | Category   | Description                  | Common Fix                                                                      |
| ---- | ---------- | ---------------------------- | ------------------------------------------------------------------------------- |
| S001 | Schema     | Schema violation             | Fix the YAML field flagged in the error message                                 |
| S002 | Schema     | Unknown token reference      | Check token name spelling; error suggests closest match                         |
| S003 | Schema     | Circular token reference     | Break the reference cycle shown in the error                                    |
| S004 | Schema     | Config error                 | Ensure `stitch.config.yaml` exists and is valid YAML                            |
| V001 | Validation | TypeScript validation failed | Fix type errors in generated code, or retry with `--force`                      |
| V002 | Validation | Props mismatch               | Ensure exported props match spec variants                                       |
| V003 | Validation | Missing variant in output    | Generated code must include all spec-defined variants                           |
| A001 | AI         | AI generation timeout        | Increase `--timeout` or simplify the component spec                             |
| A002 | AI         | AI API error                 | Check API key and network; see provider env vars above                          |
| A003 | AI         | Retry exhausted              | Component failed after 3 attempts; simplify spec or check prompt                |
| A004 | AI         | Batch timeout                | Batch job exceeded time limit                                                   |
| X001 | State      | State file lock conflict     | Another stitch process may be running; wait or remove `.stitch/state.json.lock` |
| X002 | State      | State corrupted              | Delete `.stitch/state.json` and recompile                                       |
| X003 | State      | Output write failed          | Check file permissions and disk space                                           |
| X004 | State      | Rollback not found           | Compile at least twice before rolling back, or use `stitch state import`        |
| X005 | State      | Export bundle corrupted      | Re-export from a working state                                                  |

## Contributing

```bash
bun install        # install deps
bun run build      # compile TypeScript
bun test           # run tests
bun run typecheck  # type check
bun run lint:fix   # format + lint (via Trunk)
```

## License

MIT -- see [LICENSE](./LICENSE).
