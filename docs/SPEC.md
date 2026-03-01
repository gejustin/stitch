# Stitch — Design Engine Specification

> Human-language specs are the source code. Everything else is a compiled output.

**Status:** Architecture complete. Ready to build.
**Runtime:** TypeScript / Bun
**Repo:** `gejustin-org/stitch` (private)

---

## Table of Contents

1. [Core Thesis](#1-core-thesis)
2. [Resolved Decisions](#2-resolved-decisions)
3. [Spec Format](#3-spec-format)
4. [Core Engine](#4-core-engine)
5. [Token Pipeline](#5-token-pipeline)
6. [AI Integration](#6-ai-integration)
7. [React Target](#7-react-target)
8. [CLI](#8-cli)
9. [Definition of Done](#9-definition-of-done)

> **Roadmap:** See [ROADMAP.md](./ROADMAP.md) for the single source of truth on versioned milestones.

---

## 1. Core Thesis

A design spec written in human language in a machine-readable format is the single source of truth. Everything else is a build target.

```
specs/
├── tokens/colors.yaml
├── tokens/typography.yaml
├── components/button.yaml
├── components/combobox.yaml
└── stitch.config.yaml
     ↓
stitch compile --target react
stitch compile --target storybook
stitch compile --target docs
```

This is NOT a compiler. Tokens compile deterministically. Components are AI-generated — non-deterministic by nature. The lock system exists because regeneration produces different output. Call it what it is: an engine.

---

## 2. Resolved Decisions

Decisions from three review phases (spec review, architecture, integration). These are final.

| Decision            | Choice                                              | Rationale                                                                                                            |
| ------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Runtime             | TypeScript / Bun                                    | AI API calls are 99.95% of latency. Language speed irrelevant. Best Anthropic SDK, same ecosystem as plugin authors. |
| Plugin system       | Hardcoded targets (no abstraction)                  | Build React + Storybook + Docs hardcoded. Extract plugin interface after 3+ targets exist.                           |
| MVP targets         | React only (AI). Storybook + Docs are fast follows. | Prove AI generation works before adding deterministic targets.                                                       |
| Compilation model   | Batch + content-addressable output cache            | Not incremental. Full batch with hash-based skip. Cache key = hash(spec + tokens + prompt + model + deps).           |
| State               | Flat JSON `.stitch/state.json` + file locking       | Simple. Correct. Scale analysis shows <150KB even at 200 components.                                                 |
| Spec format         | YAML + JSON Schema validation                       | Human-authored with prose. Comments essential. JSON Schema gives editor autocomplete.                                |
| Token tiers         | Elided in consumer APIs                             | `colors.semantic.primary` → `colors.primary`. Two-tier is an authoring concern, not a consumption concern.           |
| Token modes         | Deferred to post-MVP                                | Single token set. Modes/themes add complexity to every downstream system.                                            |
| Compound components | Single-file for MVP                                 | Context + hook + sub-components in one file. Multi-file splitting is post-MVP.                                       |
| AI prompt           | Includes @theme block                               | AI sees exactly what Tailwind classes exist. Closes token→class mapping loop.                                        |
| Cache key ownership | Engine computes, AI service receives                | Single owner prevents divergence.                                                                                    |
| Init presets        | None for MVP                                        | No `stitch init`. Reference examples in docs only.                                                                   |
| Name                | "Stitch" (not "Stitch Compiler")                    | AI generation is non-deterministic. "Engine" or just "Stitch."                                                       |

---

## 3. Spec Format

### 3.1 Token Specs

Two-tier architecture: **primitive** (raw values) → **semantic** (references to primitives). Components only see semantics.

```yaml
# specs/tokens/colors.yaml
# yaml-language-server: $schema=./node_modules/@stitch-ds/core/schemas/token.json

colors:
  primitive:
    blue-500: "#3b82f6"
    blue-600: "#2563eb"
    red-500: "#ef4444"
    gray-50: "#fafafa"
    gray-900: "#18181b"
    white: "#ffffff"

  semantic:
    primary: "{colors.primitive.blue-500}"
    primary-hover: "{colors.primitive.blue-600}"
    destructive: "{colors.primitive.red-500}"
    background: "{colors.primitive.white}"
    foreground: "{colors.primitive.gray-900}"
    surface: "{colors.primitive.gray-50}"
```

**Rules:**

- One category per file. Top-level key IS the category namespace.
- References use `{category.tier.name}` syntax internally.
- Cross-category references allowed: `{colors.primitive.blue-500}` from a border token file.
- Typography supports composite tokens (family + size + weight + line-height).
- Standard categories: `colors`, `spacing`, `typography`, `shadows`, `borders`, `motion`.

**Tier elision (CRITICAL):** The resolver strips tier names for consumer-facing APIs. `colors.semantic.primary` becomes `colors.primary`. `colors.primitive.blue-500` becomes `colors.blue-500`. Component specs, CSS custom properties, and Tailwind themes all use the elided form.

### 3.2 Component Specs

```yaml
# specs/components/button.yaml
# yaml-language-server: $schema=./node_modules/@stitch-ds/core/schemas/component.json

name: Button

description: |
  The primary action trigger. Confident and immediate —
  not cautious. Clear visual hierarchy between variants.

tokens:
  uses:
    - colors.primary
    - colors.destructive
    - spacing.md
    - typography.label

variants:
  primary: |
    Bold, high-contrast. The "do this now" button.
    Solid fill with primary color, white text.
  secondary: |
    Softer, lower commitment. Outlined or muted fill.
  destructive: |
    Warning energy. Uses destructive color.
  ghost: |
    Nearly invisible until hovered.

sizes:
  sm: Inline actions, tight spaces.
  md: Default. Forms, cards.
  lg: Hero moments. Primary CTA.

behavior:
  - Subtle scale-down on press (0.97-0.98)
  - Focus ring on keyboard navigation, not mouse
  - Loading state replaces label with spinner, maintains width
  - Disabled reduces opacity, not a different color

slots:
  icon:
    position: leading
    description: Optional icon. Sized to match label.
  children:
    required: true
    description: Label text.

defaults:
  variant: primary
  size: md

props:
  isLoading:
    type: boolean
    default: false
    description: "Shows spinner, maintains width, disables interaction"

accessibility:
  pattern: "Button"
  touch-target: "44x44"
  contrast: "4.5:1"
  keyboard:
    Enter: "Activate button"
    Space: "Activate button"
  aria: |
    Native <button>. Loading → aria-busy.
    Disabled → aria-disabled (stays focusable).
```

**New fields (v0.2):**

- **`defaults`** — `{ variant?, size? }`. Maps directly to CVA `defaultVariants`. Eliminates ambiguity about which variant/size is the "default."
- **`props`** — `Record<string, PropDef>`. Typed component API surface. Each prop has `type` (string), `description` (string), optional `default` and `required`. Boolean flags (`isLoading`), callbacks (`onDismiss`), controlled props (`value`/`onValueChange`) belong here. Keep prop mentions in `behavior` too — behavior explains _what happens_, props define _the API surface_.
- **`accessibility.pattern`** — WAI-ARIA design pattern name (e.g., `"Combobox"`, `"Tablist"`, `"Button"`). Gives the AI the full pattern contract in one word.
- **`accessibility.keyboard`** — `Record<string, string>` mapping keys to actions (e.g., `Enter: "Activate button"`). Translates directly to `onKeyDown` handlers. NOT prose.

### 3.3 Compound Component Specs

The `composition` field handles compound components. This is the Combobox — the acid test.

```yaml
name: Combobox

description: |
  A filterable selection control. Type to filter, arrows
  to navigate, Enter to select. Compound component —
  orchestrates Input, Popover, and a listbox.

tokens:
  uses:
    - colors.primary
    - colors.foreground
    - colors.background
    - colors.border
    - shadows.dropdown
    - spacing.sm
    - spacing.md
    - motion.expand

variants:
  default: |
    Standard combobox. Input with chevron trigger.
    Dropdown below, aligned to input width.
  inline: |
    No dropdown border. Options seamlessly continue input.
    For command palettes, autocomplete.
  multi: |
    Multiple selection. Selected items as removable tags.
    Input grows vertically for tags. Backspace removes last.

sizes:
  sm: Compact. Table editors, toolbar filters.
  md: Default. Standard form fields.
  lg: Prominent. Primary search, hero filter.

composition:
  structure: |
    Root wraps everything, manages focus context.
    Input area: text input + optional chevron trigger.
    In multi variant, selected items render as tags.
    Popover below input, scrollable listbox inside.
    Options with optional icon + description. Check on selected.
    Empty state message replaces listbox when no matches.

  components:
    uses:
      - Input
      - Tag

  state:
    open:
      type: boolean
      initial: false
      description: Whether the dropdown is visible
    query:
      type: string
      initial: ""
      description: Current filter text for real-time filtering
    value:
      type: string | string[] | null
      initial: null
      description: Selected value(s). String for single, array for multi.
    highlighted:
      type: number
      initial: -1
      description: Index of keyboard-highlighted option. -1 = focus in input.

behavior:
  - Typing filters options in real-time, case-insensitive
  - Arrow Down opens dropdown if closed, moves highlight within
  - Arrow Up moves highlight up, stops at first item
  - Enter selects highlighted option
  - Escape closes dropdown. Second Escape clears input.
  - Click outside closes without changing selection
  - Tab exits component entirely
  - In multi, Backspace in empty input removes last tag
  - No matches shows "No results" — never empty dropdown
  - Highlighted item scrolls into view
  - Dropdown animates with motion.expand timing

defaults:
  variant: default
  size: md

props:
  onSelect:
    type: "(value: string) => void"
    description: "Callback when an option is selected"
  placeholder:
    type: string
    default: "Search..."
    description: "Placeholder text in the input"

accessibility:
  pattern: "Combobox"
  touch-target: "44x44"
  contrast: "4.5:1"
  keyboard:
    ArrowDown: "Open dropdown or move highlight down"
    ArrowUp: "Move highlight up"
    Enter: "Select highlighted option"
    Escape: "Close dropdown, second press clears input"
    Home: "Jump to first option"
    End: "Jump to last option"
    Tab: "Exit component"
  aria: |
    Input has role="combobox", aria-expanded, aria-controls.
    Listbox with role="listbox". Options with role="option".
    aria-activedescendant pattern — input keeps focus.
    Announce result count changes via aria-live="polite".
```

### 3.4 Project Config

```yaml
# stitch.config.yaml
name: "acme-design-system"
version: "0.1.0"

description: |
  Professional but not sterile. Generous whitespace,
  confident typography, restrained color. Components
  should feel solid and intentional.

tokens: specs/tokens/
components: specs/components/

targets:
  react:
    output: dist/react/
    options:
      styling: cva+tailwind
      typescript: strict
```

### 3.5 JSON Schema Validation

Three schema files ship with core: `token.json`, `component.json`, `config.json`. These provide:

- Editor autocomplete via `yaml-language-server` directive
- Pre-compilation validation via `stitch validate`
- Clear error messages with location + suggestion

Schema files define: required fields, PascalCase name pattern, token reference pattern (`category.name`), composition state types, accessibility sub-fields, prop definitions (`propDef`), and defaults.

---

## 4. Core Engine

### 4.1 Module Boundaries

```
stitch/
├── src/
│   ├── cli/           # Command parsing + terminal output. No business logic.
│   ├── core/
│   │   ├── config.ts  # Load + validate stitch.config.yaml
│   │   ├── parser.ts  # YAML → ParsedComponent / TokenFile
│   │   ├── tokens.ts  # Reference resolution, cycle detection, CSS/Tailwind output
│   │   ├── cache.ts   # Content-addressable cache: hash → FileOutput
│   │   ├── state.ts   # .stitch/state.json read/write with file locking
│   │   └── engine.ts  # Orchestrator. The pipeline.
│   ├── targets/
│   │   └── react.ts   # Hardcoded React target (AI-powered)
│   ├── ai/
│   │   ├── service.ts # AIGenerationService — clean boundary to Anthropic
│   │   ├── prompts.ts # Prompt template loading + composition
│   │   └── validate.ts# TSX parse + typecheck validation gate
│   └── types.ts       # All shared types. Single source of truth.
├── schemas/           # JSON Schema files
├── prompts/           # Versioned prompt templates (react.md, etc.)
└── test/              # Mirrors src/ structure
```

### 4.2 Core Types

```typescript
// types.ts — single source of truth

// --- Spec Types ---

interface ParsedComponent {
  name: string; // PascalCase
  description: string; // prose — design intent
  tokens: { uses: string[] }; // e.g., ["colors.primary", "spacing.md"]
  variants?: Record<string, string>; // variant name → prose
  sizes?: Record<string, string>;
  behavior?: string[];
  slots?: Record<string, SlotDef>;
  composition?: CompositionDef;
  accessibility?: AccessibilityDef;
  defaults?: DefaultsDef; // CVA defaultVariants
  props?: Record<string, PropDef>; // typed component API surface
  specHash: string; // content hash of source YAML
  sourcePath: string; // file path for error reporting
}

interface SlotDef {
  position?: "leading" | "trailing" | "overlay";
  required?: boolean;
  description: string;
}

interface CompositionDef {
  structure: string; // prose — component tree description
  components: { uses: string[] }; // sub-component dependencies (PascalCase)
  state?: Record<string, StateDef>;
}

interface StateDef {
  type: string; // "boolean", "string", "number", etc.
  initial?: unknown;
  description: string;
}

interface AccessibilityDef {
  "touch-target"?: string; // "44x44"
  contrast?: string; // "4.5:1"
  keyboard?: Record<string, string>; // key → action mapping
  pattern?: string; // WAI-ARIA pattern name
  aria?: string; // prose
}

interface DefaultsDef {
  variant?: string;
  size?: string;
}

interface PropDef {
  type: string; // TypeScript type as string
  description: string;
  default?: unknown;
  required?: boolean;
}

// --- Token Types ---

interface TokenFile {
  category: string; // "colors", "spacing", etc.
  primitive: Record<string, TokenValue>;
  semantic: Record<string, TokenValue>;
  sourcePath: string;
}

type TokenValue = string | number | CompositeToken;

interface CompositeToken {
  family?: string;
  size?: string;
  weight?: string | number;
  "line-height"?: string | number;
  "letter-spacing"?: string;
  [key: string]: string | number | undefined;
}

interface ResolvedTokens {
  flat: Record<string, string | number>; // elided paths → resolved values
  references: Record<string, string>; // elided paths → original reference string
  hash: string; // content hash of all resolved values
}

// --- Build Types ---

type ComponentStatus = "succeeded" | "failed" | "cached" | "locked" | "skipped";

interface CompileResult {
  component: string;
  target: string;
  status: ComponentStatus;
  files?: FileOutput[];
  duration?: number;
  error?: StitchError;
  retries?: number;
}

interface FileOutput {
  path: string; // relative to output dir
  content: string;
  hash: string; // content hash (computed by engine, NOT plugin)
}

// --- Cache ---

interface CacheEntry {
  cacheKey: string; // sha256 of inputs
  files: FileOutput[];
  createdAt: string;
}

// Cache key inputs:
// sha256(specHash + resolvedTokens.hash + promptContentHash + modelId
//        + targetConfigHash + dependencyOutputHashes[])

// --- Events ---

type EngineEvent =
  | { type: "build:start"; components: number; targets: string[] }
  | { type: "tokens:resolved"; count: number; duration: number }
  | { type: "component:start"; component: string; target: string }
  | { type: "component:validating"; component: string; target: string }
  | {
      type: "component:retry";
      component: string;
      target: string;
      attempt: number;
      error: string;
    }
  | {
      type: "component:done";
      component: string;
      target: string;
      result: CompileResult;
    }
  | {
      type: "component:streaming";
      component: string;
      target: string;
      chunk: string;
    }
  | { type: "build:done"; results: CompileResult[]; duration: number };

// --- Errors ---

type ErrorSeverity = "fatal" | "component" | "target" | "warning";

interface StitchError {
  code: StitchErrorCode;
  severity: ErrorSeverity;
  message: string;
  sourcePath?: string;
  line?: number;
  column?: number;
  suggestion?: string;
}

type StitchErrorCode =
  // Schema
  | "S001" // schema violation
  | "S002" // unknown token reference
  | "S003" // circular reference
  | "S004" // config error
  // Validation
  | "V001" // TypeScript validation failed
  | "V002" // props mismatch
  | "V003" // missing variant in output
  // AI
  | "A001" // AI timeout
  | "A002" // AI API error
  | "A003" // retry exhausted
  | "A004" // batch timeout
  // State
  | "X001" // state lock conflict
  | "X002" // state corrupted
  | "X003"; // output write failed;
```

### 4.3 Compilation Pipeline

```
1. Load Config        stitch.config.yaml → StitchConfig
                      Fail fast on invalid config (exit 3)

2. Parse Specs        YAML → ParsedComponent[] + TokenFile[]
                      JSON Schema validation
                      Fail fast on schema violations (exit 2)

3. Resolve Tokens     Reference resolution with topological sort
                      Cycle detection, missing ref detection
                      Produces ResolvedTokens (elided paths, resolved values, reference graph)
                      Deterministic. No AI.

4. Build Dep Graph    Topological sort on composition.components.uses
                      Components with no deps = level 0
                      Components depending on level 0 = level 1, etc.
                      Circular deps → fatal error

5. Determine Work     For each component × target:
                      - Locked? → skip (status: locked)
                      - Cache hit? → skip (status: cached)
                      - Otherwise → queue for generation

6. Generate           Parallel within dependency levels
                      Level 0 all in parallel → extract interfaces → level 1 parallel → ...
                      Real-time mode: Messages API, streaming
                      Batch mode: Batch API, polling
                      Each component: generate → validate → accept/retry/fail

7. Validate Output    Parse TSX (ts.createSourceFile)
                      Typecheck (in-memory TS program, strict mode)
                      Up to 3 retries with error context appended
                      One failure does NOT block the build

8. Write Files        Biome format → content hash → only write if different
                      Update .stitch/state.json atomically (write tmp, rename)

9. Return Summary     CompileResult[] with per-component status
                      Emit build:done event
```

### 4.4 Content-Addressable Cache

Location: `.stitch/cache/<hash>.json`

Cache key computation (engine owns this — single source of truth):

```
sha256(
  specHash                    // component YAML content hash
  + resolvedTokens.hash       // ALL tokens, not just tokens.uses
  + promptContentHash          // hash of prompt template FILE content
  + modelId                   // e.g., "claude-sonnet-4-6"
  + targetConfigHash          // styling, typescript options
  + dependencyOutputHashes[]  // hashes of generated dependency files
)
```

Invalidation triggers:

- Spec content changes → specHash changes
- Any token changes → resolvedTokens.hash changes
- Prompt template edited → promptContentHash changes
- Model changed → modelId changes
- Dependency regenerated → dependencyOutputHashes change
- `--force` flag → bypass cache entirely

Cache is local-only for MVP. Shared cache (S3/R2) is post-MVP for CI.

### 4.5 Error Handling

| Severity  | Behavior                             | Exit Code              |
| --------- | ------------------------------------ | ---------------------- |
| Fatal     | Stop everything immediately          | 2 (spec) or 3 (config) |
| Component | Skip this component, continue others | 1                      |
| Target    | Skip this target for this component  | 1                      |
| Warning   | Report and continue                  | 0                      |

One component failure = exit 1. Partial success is still failure. CI should fail.

---

## 5. Token Pipeline

Entirely deterministic. No AI. This is the foundation everything else builds on.

### 5.1 Resolution Algorithm

1. Parse all token YAML files into `TokenFile[]`
2. Flatten into single map with elided tier names:
   - `colors.semantic.primary` → `colors.primary`
   - `colors.primitive.blue-500` → `colors.blue-500`
   - `typography.semantic.heading-xl.size` → `typography.heading-xl.size`
3. Build reference graph (which keys reference which)
4. Topological sort on reference graph
5. Resolve leaf-to-root: replace `{colors.blue-500}` with `"#3b82f6"`
6. Detect cycles during sort → fatal error with full cycle path
7. Detect missing refs → fatal error with suggestion (fuzzy match)
8. Preserve reference graph alongside resolved values (for CSS var chaining)

### 5.2 CSS Custom Property Output

```css
/* dist/react/tokens/tokens.css */
:root {
  /* Primitives */
  --color-blue-500: #3b82f6;
  --color-blue-600: #2563eb;
  --color-red-500: #ef4444;
  --color-gray-50: #fafafa;
  --color-gray-900: #18181b;
  --color-white: #ffffff;

  /* Semantics (reference primitives via var()) */
  --color-primary: var(--color-blue-500);
  --color-primary-hover: var(--color-blue-600);
  --color-destructive: var(--color-red-500);
  --color-background: var(--color-white);
  --color-foreground: var(--color-gray-900);
  --color-surface: var(--color-gray-50);

  /* Spacing */
  --spacing-sm: 0.5rem;
  --spacing-md: 1rem;
  --spacing-lg: 1.5rem;
}
```

**Naming convention:** `--{category-singular}-{name}`. Category plurals stripped: `colors` → `color`, `shadows` → `shadow`, `borders` → `border`. Dots become dashes. Tier names elided.

**Reference chains preserved:** Semantic tokens output `var(--color-blue-500)` not `#3b82f6`. This requires the `references` field in `ResolvedTokens` — the CSS compiler uses the reference graph, not the resolved values.

**Composite tokens (typography):** Individual CSS custom properties per sub-property:

```css
--typography-heading-xl-family: var(--typography-inter);
--typography-heading-xl-size: 2.5rem;
--typography-heading-xl-weight: 700;
--typography-heading-xl-line-height: 1.1;
--typography-heading-xl-letter-spacing: -0.02em;
```

### 5.3 Tailwind @theme Output

```css
/* dist/react/tokens/tailwind.css */
@import "tailwindcss";
@import "./tokens.css";

@theme {
  --color-primary: var(--color-primary);
  --color-primary-hover: var(--color-primary-hover);
  --color-destructive: var(--color-destructive);
  --color-background: var(--color-background);
  --color-foreground: var(--color-foreground);
  --color-surface: var(--color-surface);

  --spacing-sm: var(--spacing-sm);
  --spacing-md: var(--spacing-md);
  --spacing-lg: var(--spacing-lg);

  --shadow-card: var(--shadow-card);
  --shadow-dropdown: var(--shadow-dropdown);

  --radius: var(--border-radius);
  --radius-card: var(--border-radius-card);
}
```

This creates Tailwind utilities: `bg-primary`, `text-destructive`, `p-md`, `shadow-card`, `rounded-card`.

**Motion tokens:** No clean Tailwind @theme mapping. Motion tokens (`motion.hover`, `motion.expand`, `motion.easing`) are available as CSS custom properties only. Generated code uses `transition-duration: var(--motion-hover)` or Tailwind arbitrary values `duration-[var(--motion-hover)]`. Documented limitation.

---

## 6. AI Integration

### 6.1 Service Boundary

`AIGenerationService` is the ONLY interface the engine touches. Two methods:

```typescript
interface AIGenerationService {
  // Single component, real-time (Messages API, streaming)
  generate(
    request: GenerationRequest,
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult>;

  // Multiple components, batch (Batch API, 50% cost savings)
  generateBatch(
    requests: GenerationRequest[],
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult[]>;
}

interface GenerationRequest {
  component: ParsedComponent;
  resolvedTokens: ResolvedTokens;
  themeBlock: string; // generated @theme CSS for prompt
  promptTemplate: PromptTemplate;
  targetConfig: TargetConfig;
  dependencies: DependencyInterface[];
  cacheKey: string; // engine-computed, service receives
}

interface GenerationResult {
  component: string;
  status: "succeeded" | "failed";
  code?: string; // generated TSX (single file)
  error?: StitchError;
  retries: number;
  usage: TokenUsage;
}

interface DependencyInterface {
  componentName: string;
  propsInterface: string; // TypeScript interface as string
  exportedNames: string[];
}

interface ProgressReporter {
  update(message: string): void;
  streaming(chunk: string): void;
  warn(message: string): void;
}
```

### 6.2 Prompt Architecture

**Cached prefix** (shared across all components in a build via `cache_control: ephemeral`):

```
[System Block 1: Role + Constraints]
  You are generating React components for a design system.
  React 19+, TypeScript strict, CVA + Tailwind v4, cn() utility.
  No runtime dependencies beyond React, CVA, clsx, tailwind-merge.

[System Block 2: Prompt Template]
  Contents of prompts/react.md — generation rules, code patterns,
  CVA conventions, accessibility requirements.

[System Block 3: Resolved Tokens + @theme]
  Full resolved token values as grouped key-value pairs.
  The complete @theme CSS block — AI sees exactly what
  Tailwind classes are available.

[System Block 4: Target Config]
  Styling approach, TypeScript mode, output conventions.
```

**Unique suffix** (per component — user message):

```
[Component Spec]
  Full YAML spec as JSON (structured for parsing).

[Dependency Interfaces] (compound components only)
  TypeScript interfaces of sub-components from composition.components.uses.
  Real-time mode: extracted from actually generated code.
  Batch mode: derived from spec YAML (approximate).

[Retry Context] (attempts 2-3 only)
  ALL previous validation errors appended.
  "Previous attempt failed with: [errors]. Fix these issues."
```

### 6.3 Prompt Template

Versioned project file at `prompts/react.md`. Part of cache key (content hash). Editing it invalidates all component caches.

Contains: generation rules, CVA pattern examples, props interface conventions, accessibility patterns, file structure expectations, example output for calibration. The prompt template is the highest-leverage surface in the system — easy to iterate without changing code.

### 6.4 Validation Gate

```
State machine:

  GENERATING ──→ VALIDATING ──→ ACCEPTED
                     │
                     ├──→ RETRYING (up to 3x, error context appended)
                     │       │
                     │       └──→ VALIDATING (retry)
                     │
                     └──→ FAILED (after 3 retries)
```

**Phase 1 — Parse:** `ts.createSourceFile()` — valid TSX?
**Phase 2 — Typecheck:** In-memory TypeScript program with ambient React/CVA types. Strict mode.

On failure: retry with ALL previous errors in prompt. Max 3 attempts.
After 3 failures: mark as FAILED, do NOT block build, report at end.

### 6.5 Non-Determinism Management

1. All generated output passes through Biome (deterministic formatter)
2. Content-hash comparison after formatting
3. Only write to disk if formatted output differs from existing file
4. Lock system: approved components never regenerated

### 6.6 Cost Model

Using Sonnet with prompt caching (~1.5K input, ~3.5K output per component):

| Scenario                        | Cost   |
| ------------------------------- | ------ |
| 1 component, real-time          | ~$0.06 |
| 50 components, batch + caching  | ~$1.35 |
| 5 changed components, batch     | ~$0.14 |
| 200 components, batch + caching | ~$5.40 |

### 6.7 Rate Limiting

`ConcurrencyController` with configurable max concurrent (default 8 for real-time, Batch API manages its own). Components at the same dependency level run in parallel. AbortSignal propagates through entire chain.

---

## 7. React Target

Hardcoded target (not a plugin). Called directly by engine.

### 7.1 Output Structure

```
dist/react/
├── lib/
│   └── utils.ts              # cn() utility — deterministic, never regenerated
├── components/
│   ├── button/
│   │   ├── button.tsx         # Component + CVA variants
│   │   └── index.ts           # Barrel export
│   ├── combobox/
│   │   ├── combobox.tsx       # Root + context + hook + sub-components (single file for MVP)
│   │   └── index.ts
│   └── index.ts               # Master barrel
├── tokens/
│   ├── tokens.css             # CSS custom properties
│   └── tailwind.css           # @theme block
└── index.ts                   # Package root barrel
```

### 7.2 Component Output Pattern

```typescript
// components/button/button.tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white shadow-sm hover:bg-primary-hover",
        secondary: "border border-primary/20 bg-primary/5 text-primary hover:bg-primary/10",
        destructive: "bg-destructive text-white shadow-sm hover:bg-destructive/90",
        ghost: "text-foreground hover:bg-foreground/5",
      },
      size: {
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-base",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    icon?: React.ReactNode;
    loading?: boolean;
  };

function Button({ className, variant, size, icon, loading, disabled, children, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : icon ? (
        <span className="shrink-0 [&>svg]:size-4">{icon}</span>
      ) : null}
      {children}
    </button>
  );
}

export { Button, buttonVariants };
export type { ButtonProps };
```

### 7.3 Props Mapping

| Spec concept              | TypeScript                                     |
| ------------------------- | ---------------------------------------------- |
| `variants.*`              | CVA `VariantProps<typeof xVariants>`           |
| `sizes.*`                 | CVA `size` variant                             |
| `defaults`                | CVA `defaultVariants` object                   |
| `props.*`                 | Named props with types from `PropDef.type`     |
| `slots.children`          | `React.ReactNode` (from ComponentProps)        |
| `slots.icon`              | `icon?: React.ReactNode`                       |
| behavior-driven (loading) | `loading?: boolean`                            |
| HTML element props        | `React.ComponentProps<"element">` intersection |

Rules: `className` always accepted (merged via `cn()`). `ref` flows through props (React 19). Event handlers from `ComponentProps`. No `asChild` by default.

### 7.4 Compound Component Pattern (MVP — Single File)

For MVP, all compound component code lives in one file:

```typescript
// components/combobox/combobox.tsx
// Context + hook + sub-components in a single file

const ComboboxContext = createContext<ComboboxContextValue | null>(null);

function useCombobox() {
  const ctx = use(ComboboxContext);
  if (!ctx) throw new Error("useCombobox must be used within Combobox");
  return ctx;
}

function Combobox({ ... }: ComboboxProps) { /* root + provider */ }
function ComboboxTrigger({ ... }: ComboboxTriggerProps) { /* trigger */ }
function ComboboxContent({ ... }: ComboboxContentProps) { /* dropdown */ }
function ComboboxInput({ ... }: ComboboxInputProps) { /* filter input */ }
function ComboboxOption({ ... }: ComboboxOptionProps) { /* option item */ }
function ComboboxEmpty({ ... }: ComboboxEmptyProps) { /* no results */ }

export { Combobox, ComboboxTrigger, ComboboxContent, ComboboxInput, ComboboxOption, ComboboxEmpty };
```

Post-MVP: split into `combobox-context.tsx` + `combobox.tsx` when multi-file output is implemented.

### 7.5 Validation

Generated output must pass:

1. **Parse** — TSX parses via `ts.createSourceFile` (no syntax errors)
2. **Typecheck** — `tsc --noEmit` strict mode (no type errors)

Post-MVP gates (deferred): 3. Exports verification (component + variants + props type exported) 4. Props contract (every spec variant/size exists as CVA variant) 5. Biome format produces no diff (auto-fixable — not a retry trigger)

### 7.6 Token-to-Style Mapping

**Tailwind-first.** Generated code uses Tailwind classes: `bg-primary`, `text-destructive`, `p-md`.

The AI prompt includes the generated `@theme` block, so it knows exactly what classes exist. CSS custom properties (`var(--color-primary)`) are the escape hatch for cases Tailwind doesn't cover (animations, calc(), motion tokens).

### 7.7 Dependencies

Generated code imports from: `class-variance-authority`, `clsx`, `tailwind-merge`. These are peer dependencies of the generated output. Stitch generates a `package.json` for the output directory listing these.

---

## 8. CLI

### 8.1 Commands

```
stitch compile [options]
  --target <name>        Single target
  --component <name>     Single component (enables streaming mode)
  --force                Ignore cache + locks
  --dry-run              Show what would change
  --concurrency <n>      Max parallel AI requests (default: 8)
  --verbose              Full component list even for large builds
  --json                 NDJSON streaming events
  --no-validate          Skip post-generation typecheck
  --timeout <seconds>    Per-component AI timeout (default: 180)

stitch status [--target <name>] [--json]

stitch lock <component> [--target <name>] [--all]
stitch unlock <component> [--target <name>] [--all]

stitch validate [--json]
```

### 8.2 Mode Selection

- `--component` present → **Interactive**: Messages API, streaming, real-time output
- `--component` absent → **Batch**: Batch API, polling, progress bars

### 8.3 Rendering

**Diff is the default.** Only changed specs get sent to AI. `--force` for full rebuild.

**Adaptive output:**

- Interactive TTY: in-place updates, spinners, colors, keyboard shortcuts (`q` quit, `v` verbose)
- CI (`CI` env): append-only, timestamps, no ANSI
- Piped: minimal, no colors
- `--json`: NDJSON streaming events

**Scale-adaptive:**

- ≤20 components: full per-component list with status icons
- \>20 components: compact summary (counts + progress bar + active items)
- `--verbose` forces full list

### 8.4 Error Format (Cargo-inspired)

```
error[S002]: unknown token reference
 ┌─ specs/components/card.yaml:8:7
 │
 8 │     - colors.surface
 │       ^^^^^^^^^^^^^^ token 'colors.surface' not found
 │
 = available: colors.background, colors.foreground, colors.primary
 = did you mean: colors.background?
```

Error codes: S-series (spec), V-series (validation), A-series (AI), X-series (state).

### 8.5 Exit Codes

| Code | Meaning                         |
| ---- | ------------------------------- |
| 0    | Success                         |
| 1    | Compile failure (any component) |
| 2    | Spec error                      |
| 3    | Config error                    |
| 130  | Interrupted (Ctrl+C)            |

---

## 9. Definition of Done (MVP)

### Core

- [ ] Token parser resolves references, detects cycles, outputs CSS + Tailwind
- [ ] Spec parser validates against JSON Schema with clear errors
- [ ] Engine orchestrates: parse → resolve → sort → cache check → generate → validate → write
- [ ] Content-addressable cache skips unchanged components
- [ ] Lock system prevents recompilation of approved components
- [ ] File locking on state.json for concurrent access

### AI

- [ ] Real-time generation via Messages API with streaming
- [ ] Batch generation via Batch API with polling
- [ ] Prompt caching (shared prefix across components)
- [ ] Validation gate: parse + typecheck → accept/retry(3x)/fail
- [ ] One component failure does NOT block the build
- [ ] Biome format → content hash → write only if different

### React Target

- [ ] Leaf components: Button-style with CVA + TypeScript + cn()
- [ ] Compound components: Combobox-style single-file with context + sub-components
- [ ] Tokens map correctly: YAML → CSS vars → @theme → Tailwind classes → generated code
- [ ] Generated code passes TypeScript strict mode
- [ ] Generated components actually render (manual verification for MVP)

### CLI

- [ ] `stitch compile` with batch mode, progress, error reporting
- [ ] `stitch compile --component X` with streaming mode
- [ ] `stitch compile --dry-run` shows what would change
- [ ] `stitch status` shows component state table
- [ ] `stitch lock/unlock` per-component and per-target
- [ ] `stitch validate` runs schema + reference checks
- [ ] Cargo-inspired error formatting with file:line:col + suggestions
- [ ] Exit codes: 0/1/2/3/130

### Quality

- [ ] 3 reference specs (Button, Card, Combobox) generate working React code
- [ ] Token pipeline is fully deterministic (same input → same output)
- [ ] All shared types in single `types.ts`
- [ ] JSON Schema files for token, component, and config specs
- [ ] Prompt template is a versioned project file, not buried in source

---

## Known MVP Limitations

Documented, accepted, and scheduled for resolution:

1. **React-only.** Storybook and Docs targets are v0.3.
2. **Single-file compound components.** Multi-file splitting is v0.4.
3. **Batch mode interfaces are approximate.** Spec-derived, not extracted from generated code. Quality gap vs real-time mode.
4. **Motion tokens don't map to Tailwind.** CSS custom properties only.
5. **No stale lock warnings.** Data exists to detect, surfacing is v0.4.
6. **No init scaffolding.** Manual project setup from reference specs.
7. **tokens.uses is advisory.** No enforcement that generated code uses declared tokens.
8. **No playground.** CLI-only workflow. Playground is v0.2 — the first post-MVP feature.

---

## Dependencies (MVP)

```
# Core
yaml           # YAML parsing
ajv            # JSON Schema validation

# CLI
commander      # Argument parsing
picocolors     # Terminal colors (respects NO_COLOR)

# AI
@anthropic-ai/sdk   # Official Anthropic SDK

# Validation + Formatting
typescript     # Compiler API for validation gate
@biomejs/biome # Deterministic formatting

# Generated output dependencies (peer deps)
class-variance-authority
clsx
tailwind-merge
```

---

## Prior Art & Lessons

| Source                   | Lesson Applied                                                        |
| ------------------------ | --------------------------------------------------------------------- |
| Style Dictionary         | Reference resolution algorithm, transform composability               |
| Specify (dead)           | Token-only value prop isn't enough                                    |
| Mitosis (barely adopted) | Universal component IR is a trap — generate framework-native directly |
| shadcn/ui                | Ownership > dependency, registry schema as contract                   |
| Rome (dead)              | Don't rewrite in systems language before PMF                          |
| Modulz → Radix           | Devs want composable primitives, not visual builders                  |
| Yarn 2                   | "Plugins can only be designed once you have perfect knowledge"        |
| Tailwind v4              | @theme CSS-first, Rust for hot paths only                             |
