# Stitch

Design specs in, production components out.

## What It Does

Stitch is a design engine that compiles YAML specifications into production-ready React components. Token specs compile deterministically to CSS custom properties and Tailwind `@theme` blocks -- no AI involved. Component specs are generated via Claude, then validated through an in-memory TypeScript typechecker before being accepted. Change nothing, rebuild instantly. Change one token, only affected components regenerate.

## Quick Demo

Define tokens:

```yaml
# specs/tokens/colors.yaml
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
# specs/components/button.yaml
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
stitch compile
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

## Install

```bash
npm install -g @stitch-ds/core
```

Set your API key:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

Token compilation works without an API key. Component generation requires one.

## Getting Started

### 1. Create a config file

```yaml
# stitch.config.yaml
name: my-design-system
version: 0.1.0
description: |
  Modern, accessible components for consumer products.
tokens: specs/tokens/
components: specs/components/
targets:
  react:
    output: dist/react/
    options:
      styling: cva+tailwind
      typescript: strict
```

### 2. Write token specs

Create `specs/tokens/colors.yaml`:

```yaml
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

Create `specs/tokens/spacing.yaml`:

```yaml
spacing:
  primitive:
    unit: "0.25rem"
    2: "0.5rem"
    4: "1rem"
    6: "1.5rem"
    8: "2rem"
  semantic:
    xs: "{spacing.primitive.unit}"
    sm: "{spacing.primitive.2}"
    md: "{spacing.primitive.4}"
    lg: "{spacing.primitive.6}"
    xl: "{spacing.primitive.8}"
```

### 3. Write a component spec

Create `specs/components/button.yaml`:

```yaml
name: Button
description: |
  The primary action trigger. Confident and immediate.
  Clear visual hierarchy between variants.
tokens:
  uses:
    - colors.primary
    - colors.destructive
    - spacing.md
    - typography.label
variants:
  primary: Bold, high-contrast. Solid fill, white text.
  secondary: Softer, lower commitment. Outlined or muted fill.
  destructive: Warning energy. Uses destructive color.
  ghost: Nearly invisible until hovered.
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
accessibility:
  touch-target: "44x44"
  contrast: "4.5:1"
  keyboard: |
    Tab focuses. Enter and Space activate.
    Focus ring clearly visible.
  aria: |
    Native <button>. Loading -> aria-busy.
    Disabled -> aria-disabled (stays focusable).
```

### 4. Compile

```bash
stitch compile
```

Validate specs without generating (no AI calls):

```bash
stitch validate
```

Lock approved components to skip on recompile:

```bash
stitch lock Button
```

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

## Spec Authoring Guide

### Token Specs

Token specs define design primitives and semantic aliases. Each file represents a category (colors, spacing, typography, etc.). Tokens have two tiers:

- **Primitive**: Raw values. The source of truth.
- **Semantic**: Named aliases that reference primitives via `{category.tier.name}` syntax.

**Simple tokens** map a name to a value:

```yaml
# specs/tokens/spacing.yaml
spacing:
  primitive:
    unit: "0.25rem"
    2: "0.5rem"
    4: "1rem"
    6: "1.5rem"
  semantic:
    xs: "{spacing.primitive.unit}"
    sm: "{spacing.primitive.2}"
    md: "{spacing.primitive.4}"
    lg: "{spacing.primitive.6}"
```

**Composite tokens** group related properties into a single semantic token:

```yaml
# specs/tokens/typography.yaml
typography:
  primitive:
    inter: "Inter, system-ui, sans-serif"
    mono: "JetBrains Mono, monospace"
    size-sm: "0.875rem"
    size-base: "1rem"
    size-4xl: "2.5rem"
  semantic:
    body:
      family: "{typography.primitive.inter}"
      size: "{typography.primitive.size-base}"
      weight: 400
      line-height: 1.6
    heading-xl:
      family: "{typography.primitive.inter}"
      size: "{typography.primitive.size-4xl}"
      weight: 700
      line-height: 1.1
      letter-spacing: "-0.02em"
    code:
      family: "{typography.primitive.mono}"
      size: "{typography.primitive.size-sm}"
      weight: 400
      line-height: 1.6
```

**Cross-category references** work across token files. A shadow token can reference a color, a border can reference spacing:

```yaml
# specs/tokens/shadows.yaml
shadows:
  primitive:
    sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)"
    md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)"
    lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)"
  semantic:
    card: "{shadows.primitive.sm}"
    dropdown: "{shadows.primitive.md}"
    modal: "{shadows.primitive.lg}"
```

```yaml
# specs/tokens/borders.yaml
borders:
  primitive:
    thin: "1px"
    medium: "2px"
    radius-sm: "0.25rem"
    radius-md: "0.375rem"
    radius-lg: "0.5rem"
    radius-full: "9999px"
  semantic:
    width: "{borders.primitive.thin}"
    width-focus: "{borders.primitive.medium}"
    radius: "{borders.primitive.radius-md}"
    radius-card: "{borders.primitive.radius-lg}"
    radius-pill: "{borders.primitive.radius-full}"
```

```yaml
# specs/tokens/motion.yaml
motion:
  primitive:
    fast: "150ms"
    normal: "250ms"
    slow: "400ms"
    ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
  semantic:
    hover: "{motion.primitive.fast}"
    expand: "{motion.primitive.normal}"
    page: "{motion.primitive.slow}"
    easing: "{motion.primitive.ease-out}"
```

Circular references are detected and reported with the full cycle path.

### Component Specs

Component specs describe **what** a component is, not how it's implemented. The AI handles implementation; the spec captures design intent.

**Required fields:**

| Field         | Description                                                    |
| ------------- | -------------------------------------------------------------- |
| `name`        | PascalCase component name                                      |
| `description` | Design intent in prose. This flows into the generation prompt. |

**Optional fields:**

| Field           | Description                                                  |
| --------------- | ------------------------------------------------------------ |
| `tokens.uses`   | List of token categories this component needs                |
| `variants`      | Named variants with prose descriptions                       |
| `sizes`         | Size scale with descriptions                                 |
| `slots`         | Named content slots (position, required, description)        |
| `behavior`      | List of interactive behaviors                                |
| `composition`   | Compound component structure, sub-components, internal state |
| `accessibility` | Touch target, contrast, keyboard, ARIA requirements          |

**Standard component example** (Card):

```yaml
name: Card
description: |
  A contained surface for grouping related content.
  Subtle elevation, clear boundaries. Not flashy.
tokens:
  uses:
    - colors.background
    - colors.surface
    - colors.foreground
    - shadows.card
    - borders.radius-card
    - spacing.md
    - spacing.lg
variants:
  default: Standard card with subtle shadow and border radius.
  outlined: No shadow, thin border instead. Flatter feel.
  elevated: Stronger shadow. Pulls content forward.
sizes:
  sm: Compact info cards, dashboard widgets.
  md: Default. Content sections.
  lg: Feature cards, hero content areas.
behavior:
  - No interactive states by default
  - Optional onClick makes it a clickable card with hover lift
  - Focus ring when clickable and keyboard-focused
slots:
  header:
    position: leading
    description: Optional header area -- title, subtitle, actions.
  children:
    required: true
    description: Card body content.
  footer:
    position: trailing
    description: Optional footer -- actions, links, metadata.
accessibility:
  contrast: "4.5:1"
  keyboard: When clickable, Tab focuses and Enter activates.
  aria: |
    Semantic <article> or <div> depending on content.
    Clickable cards get role="button".
```

**Compound component example** (Combobox):

```yaml
name: Combobox
description: |
  A filterable selection control. Type to filter, arrows
  to navigate, Enter to select. Compound component --
  orchestrates Input, Popover, and a listbox.
tokens:
  uses:
    - colors.primary
    - colors.foreground
    - colors.background
    - shadows.dropdown
    - spacing.sm
    - spacing.md
    - motion.expand
variants:
  default: Standard combobox. Input with chevron trigger.
  inline: No dropdown border. For command palettes, autocomplete.
  multi: Multiple selection. Selected items as removable tags.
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
      type: "string | string[] | null"
      initial: null
      description: Selected value(s). String for single, array for multi.
    highlighted:
      type: number
      initial: -1
      description: Index of keyboard-highlighted option
behavior:
  - Typing filters options in real-time, case-insensitive
  - Arrow Down opens dropdown if closed, moves highlight within
  - Enter selects highlighted option
  - Escape closes dropdown. Second Escape clears input.
  - In multi, Backspace in empty input removes last tag
  - No matches shows "No results" -- never empty dropdown
  - Highlighted item scrolls into view
accessibility:
  touch-target: "44x44"
  contrast: "4.5:1"
  keyboard: |
    Full keyboard operation. Arrow Down/Up navigates.
    Enter selects. Escape dismisses. Tab exits.
    Home/End jump to first/last option.
  aria: |
    Input has role="combobox", aria-expanded, aria-controls.
    Listbox with role="listbox". Options with role="option".
    aria-activedescendant pattern -- input keeps focus.
    Announce result count changes via aria-live="polite".
```

Compound components declare `composition.components.uses` to list dependencies. Stitch compiles dependencies first, extracts their props interfaces, and injects them into the parent's generation prompt.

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

# Required — paths relative to config file
tokens: specs/tokens/ # Directory containing token YAML files
components: specs/components/ # Directory containing component YAML files

# Required — at least one target
targets:
  react:
    output: dist/react/ # Output directory for generated code
    options:
      styling: cva+tailwind # Styling strategy (only cva+tailwind for now)
      typescript: strict # TypeScript mode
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

## Contributing

Stitch uses [Bun](https://bun.sh) as its runtime.

```bash
# Install dependencies
bun install

# Run tests
bun test

# Watch mode
bun test --watch

# Lint + format
bun run lint:fix

# Typecheck
bun run typecheck
```

Development follows TDD: write a failing test, write minimum code to pass, refactor, format, commit.

Tests mirror the `src/` directory structure under `test/`.

## License

MIT -- see [LICENSE](./LICENSE).
