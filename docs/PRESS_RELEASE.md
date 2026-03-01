# Stitch: Design Specs In, Production Components Out

## Press Release

**FOR IMMEDIATE RELEASE**

Today we announce Stitch, an open-source design engine that compiles YAML design specifications into production-ready React components. Stitch eliminates the translation gap between design systems and code — write what a component _is_, and Stitch generates what it _does_.

Design system teams spend months hand-coding components that could be described in a few dozen lines of YAML. When tokens change, components drift. When new variants are added, every target framework needs manual updates. Stitch treats component generation the way compilers treat code: specs are source, components are build artifacts.

"We were tired of the design-to-code gap being a people problem," said the Stitch team. "Tokens are already deterministic. Component structure is already specified. The only missing piece was a compiler that takes those specs seriously."

### How It Works

**1. Define tokens in YAML:**

```yaml
colors:
  primitive:
    blue-500: "#3b82f6"
    slate-900: "#0f172a"
  semantic:
    primary: "{colors.primitive.blue-500}"
    foreground: "{colors.primitive.slate-900}"
```

**2. Describe components in YAML:**

```yaml
name: Button
description: Primary action trigger. Conveys hierarchy through variant, urgency through size.
tokens:
  uses: [colors, spacing, typography, shadows, radii, motion]
variants:
  primary: "High emphasis — filled background, contrast text"
  secondary: "Medium emphasis — bordered, transparent background"
  ghost: "Low emphasis — no border, no background, text only"
sizes:
  sm: "Compact — dense UIs, toolbars, inline actions"
  md: "Default — forms, cards, page actions"
  lg: "Prominent — hero sections, onboarding, empty states"
accessibility:
  touch-target: "44px minimum"
  keyboard: "Space/Enter activates. Tab focuses. Focus ring visible."
```

**3. Compile:**

```bash
stitch compile
```

**4. Get production components:**

```
dist/react/
├── components/
│   ├── button/
│   │   ├── button.tsx        # CVA + Tailwind + TypeScript strict
│   │   └── index.ts
│   └── index.ts              # Re-exports all components
├── tokens/
│   ├── tokens.css            # CSS custom properties
│   └── tailwind.css          # @theme block for Tailwind v4
├── lib/
│   └── utils.ts              # cn() utility
├── index.ts
└── package.json
```

The generated Button component uses CVA for variants, Tailwind v4 tokens via `@theme`, TypeScript strict mode, and follows React 19 conventions. It passes TypeScript typechecking before it ever hits your codebase.

### Key Features

**Deterministic token compilation.** Token YAML compiles to CSS custom properties and Tailwind `@theme` blocks. No AI involved. Same input, same output, every time.

**AI-generated components with a validation gate.** Component code is generated via Claude, then typechecked in-memory against your spec before being accepted. Failed typechecks trigger automatic retry with error context. The AI is a worker, not an oracle.

**Content-addressable caching.** Every compilation input — spec hash, token hash, prompt hash, model ID, config hash, dependency hashes — feeds a single SHA-256 cache key. Change nothing, rebuild instantly. Change one token, only affected components regenerate.

**Dependency-aware compilation order.** Compound components (e.g., Combobox using Button and Input) compile after their dependencies. Stitch extracts props interfaces from generated children and injects them into the parent's generation prompt.

**Lock after review.** `stitch lock Button` freezes a component. Subsequent compiles skip it. Unlock to regenerate. Your team reviews AI output once, then it's stable.

**Prompt caching built in.** System prompt blocks use Anthropic's prompt caching. First component pays full cost; subsequent components in the same compile hit cache. 90%+ input token savings on batch compiles.

### Getting Started

```bash
# Install
npm install -g @gejustin/stitch

# Create project config
cat > stitch.config.yaml << 'EOF'
name: my-design-system
version: 0.1.0
tokens: specs/tokens
components: specs/components
targets:
  react:
    output: dist/react
    options:
      styling: cva+tailwind
      typescript: strict
EOF

# Set your API key
export ANTHROPIC_API_KEY=sk-ant-...

# Write specs, compile
stitch compile

# Check status
stitch status

# Validate specs without generating
stitch validate

# Lock approved components
stitch lock Button
stitch lock Card
```

### CLI Reference

```
stitch compile [options]
  --component <name>    Compile single component (streaming mode)
  --target <name>       Compile specific target only
  --force               Bypass cache and locks
  --dry-run             Report changes without writing files
  --concurrency <n>     Max parallel AI requests (default: 8)
  --timeout <seconds>   Per-component timeout (default: 180)
  --no-validate         Skip post-generation typecheck
  --json                Output NDJSON events

stitch status [options]
  --json                Output as JSON

stitch validate
  Checks all specs for schema violations, unknown token references,
  and circular dependencies. No AI calls.

stitch lock <component> [options]
  --target <name>       Lock for specific target only
  --all                 Lock all components

stitch unlock <component> [options]
  --target <name>       Unlock for specific target only
  --all                 Unlock all components
```

### Spec Authoring

**Token specs** define design primitives and semantic aliases:

```yaml
# specs/tokens/colors.yaml
colors:
  primitive:
    blue-500: "#3b82f6"
    red-500: "#ef4444"
  semantic:
    primary: "{colors.primitive.blue-500}"
    destructive: "{colors.primitive.red-500}"
```

References use `{category.tier.name}` syntax. Cross-category references work: `"{spacing.primitive.4}"`. Circular references are detected and reported with the full cycle path.

**Component specs** describe _what_, not _how_:

```yaml
name: Button
description: |
  Primary action trigger. Conveys hierarchy through variant,
  urgency through size. Always accessible.
tokens:
  uses: [colors, spacing, typography]
variants:
  primary: "Filled background, high contrast text"
  secondary: "Bordered, transparent background"
  ghost: "Text only, no border or background"
  destructive: "Red-toned, signals irreversible action"
sizes:
  sm: "Compact — toolbars, dense UIs"
  md: "Default — forms, cards"
  lg: "Prominent — hero sections"
slots:
  icon:
    position: leading
    required: false
    description: "Icon before label text"
behavior:
  - "Shows loading spinner when aria-busy is true"
  - "Disables pointer events when disabled"
accessibility:
  touch-target: "44px minimum"
  contrast: "WCAG AA (4.5:1 text, 3:1 non-text)"
  keyboard: "Space/Enter activates. Focus ring visible on :focus-visible."
  aria: "Use aria-label when icon-only. aria-busy for loading state."
```

**Compound components** declare internal structure and state:

```yaml
name: Combobox
description: Searchable select with keyboard navigation and filtering.
tokens:
  uses: [colors, spacing, typography, shadows, radii, motion]
composition:
  structure: |
    Combobox (root)
    ├── ComboboxTrigger (button + display)
    ├── ComboboxContent (popover)
    │   ├── ComboboxInput (search field)
    │   └── ComboboxList
    │       └── ComboboxItem (repeated)
    └── ComboboxEmpty (no results)
  components:
    uses: [Button, Input]
  state:
    open:
      type: boolean
      initial: false
      description: "Popover visibility"
    search:
      type: string
      initial: ""
      description: "Current filter text"
    selectedValue:
      type: "string | null"
      initial: null
      description: "Currently selected option value"
accessibility:
  keyboard: |
    Arrow keys navigate items. Enter selects.
    Escape closes. Home/End jump to first/last.
    Type-ahead filters the list.
  aria: |
    role=combobox on trigger. aria-expanded reflects open state.
    aria-activedescendant tracks highlighted item.
    Listbox items have role=option.
```

### Config Reference

`stitch.config.yaml` at project root:

```yaml
name: my-design-system # Required. System name.
version: 0.1.0 # Required. SemVer.
description: | # Optional. Design system personality.
  Modern, accessible components for consumer products.
tokens: specs/tokens # Required. Path to token YAML dir.
components: specs/components # Required. Path to component YAML dir.
targets: # Required. At least one target.
  react:
    output: dist/react # Output directory.
    options:
      styling: cva+tailwind # Styling strategy.
      typescript: strict # TypeScript mode.
```

### Architecture

Stitch separates deterministic work from AI work:

```
YAML specs ──→ Parser ──→ Token Resolver ──→ CSS + @theme (deterministic)
                  │
                  └──→ Dep Graph ──→ AI Generation ──→ Validation Gate ──→ .tsx files
                                         │                    │
                                    Claude API          TypeScript strict
                                    + streaming          in-memory check
                                    + prompt cache       + retry loop
```

The validation gate typechecks every generated component in-memory before accepting it. Failed checks feed error context back to the model for retry (up to 3 attempts). This is not "generate and hope" — it's generate, verify, and either accept or fix.

### Cost

Stitch uses Claude (Sonnet by default) for component generation. Typical costs:

| Operation                             | Cost              |
| ------------------------------------- | ----------------- |
| Single component (first in batch)     | ~$0.02            |
| Subsequent components (prompt cached) | ~$0.005           |
| 50-component full compile             | ~$0.50            |
| Recompile with no changes             | $0.00 (cache hit) |

Token compilation (YAML → CSS) costs nothing. It's deterministic.

### Supported Providers

| Provider               | Config                                                     |
| ---------------------- | ---------------------------------------------------------- |
| Anthropic API          | `ANTHROPIC_API_KEY` env var                                |
| Google Cloud Vertex AI | `ANTHROPIC_VERTEX_PROJECT_ID` + `CLOUD_ML_REGION` env vars |

### What Stitch Is Not

- **Not a component library.** It generates components for _your_ design system, from _your_ specs.
- **Not a Figma plugin.** Specs are authored in YAML by engineers and designers collaborating on intent. Figma-to-spec tooling is a separate concern.
- **Not magic.** AI generates code. The validation gate catches type errors. Your team reviews output before locking. The human is still in the loop.

---

## FAQ

### Customer FAQ

**Q: Do I need an Anthropic API key?**
A: Yes. Stitch uses Claude for component generation. Token compilation (YAML → CSS) works without an API key.

**Q: What if the AI generates bad code?**
A: Every generated component passes through an in-memory TypeScript typechecker before being accepted. If it fails, Stitch retries with the error context injected into the prompt. After 3 failed attempts, the component is marked as failed and the build continues — one failure doesn't block others.

**Q: Can I edit generated components?**
A: Yes. Generated components are regular `.tsx` files. Edit them, then run `stitch lock <component>` to prevent regeneration on the next compile. Unlock when you want Stitch to regenerate from the updated spec.

**Q: Does it support frameworks other than React?**
A: Not yet. React (19+) with CVA + Tailwind v4 is the only target. Additional targets are architecturally supported but not implemented.

**Q: How does caching work?**
A: Every input to generation — spec content, resolved tokens, prompt template, model ID, config, dependency interfaces — is hashed into a single cache key. If nothing changed, the cached output is used instantly. Change one token value, and only components that reference that token's category regenerate.

**Q: What's the difference between `validate` and `compile --dry-run`?**
A: `validate` checks specs for structural correctness (schema violations, unknown token refs, circular deps) without calling the AI. `compile --dry-run` runs the full pipeline including AI generation but doesn't write files. Use `validate` for fast feedback during spec authoring; use `--dry-run` to preview what a compile would produce.

### Internal FAQ

**Q: Why YAML instead of TypeScript/JSON for specs?**
A: Specs describe design intent in prose. YAML's multi-line strings, clean syntax, and comment support make it better for human-authored design descriptions than JSON. TypeScript would over-index on implementation shape vs. design intent.

**Q: Why not use `@types/react` directly for validation?**
A: We should. The current implementation uses hand-rolled ambient type declarations that are incomplete and over-permissive. Migrating to real `@types/react` resolution is tracked as a priority improvement.

**Q: Why CVA + Tailwind specifically?**
A: CVA is the standard pattern for variant management in Tailwind-based React component libraries (shadcn/ui, Radix Themes, etc.). It gives AI-generated code a predictable structure that's easy to validate and extend. The styling strategy is configurable per-target but only `cva+tailwind` is implemented.

**Q: Why not use the Anthropic Batch API?**
A: We don't have access. "Batch" in Stitch means parallel Messages API calls with concurrency control (default 8). The Batch API would give 50% cost savings when available.

**Q: What prevents prompt injection via spec content?**
A: Component specs are structured YAML validated against JSON schemas. The description field is prose that flows into the prompt, but the validation gate's typecheck catches any generated code that deviates from expected structure. The attack surface is real but the blast radius is limited to generating bad code that fails typechecking.

---

## Gap Analysis: Current State vs. This Document

| Feature                        | Described Above            | Current State                  | Gap                              |
| ------------------------------ | -------------------------- | ------------------------------ | -------------------------------- |
| `npm install -g`               | Yes                        | No publish setup               | Need build step + npm publish    |
| README.md                      | Yes                        | Missing                        | Write it (extract from this doc) |
| `stitch init`                  | No (intentional)           | N/A                            | —                                |
| Spec authoring guide           | Yes                        | Missing                        | Write it                         |
| Config reference               | Yes                        | Missing                        | Write it                         |
| CLI reference                  | Yes                        | Missing (only in source)       | Write it                         |
| Real `@types/react` validation | Yes (FAQ acknowledges gap) | Hardcoded ambient strings      | Migrate to real types            |
| Vertex AI support              | Yes                        | Works but `as unknown as` cast | Type-safe wrapper                |
| AbortSignal in API calls       | Implied                    | `_signal` unused in `callApi`  | Wire it through                  |
| Biome formatting of output     | Implied                    | TODO in code                   | Implement                        |
| Cost documentation             | Yes                        | Not documented                 | Validate numbers, add to docs    |
| Second framework target        | Mentioned as future        | Not started                    | — (post-MVP)                     |
| SPEC.md in repo                | Referenced                 | Lives in ~/.frank only         | Move or link                     |
