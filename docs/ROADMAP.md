# Stitch — Roadmap

> Updated: 2026-02-27

## v0.1 — The Compiler (DONE)

MVP. YAML specs in, React components out. Deterministic token compilation + AI-generated components with TypeScript validation gate.

- [x] Token pipeline: parse, resolve, CSS + Tailwind output
- [x] Spec parser with JSON Schema validation
- [x] Core engine: 9-step pipeline, cache, state, dependency graph
- [x] AI integration: streaming, prompt caching, validation gate, retry loop
- [x] React target: leaf + compound components (single-file)
- [x] CLI: compile, status, lock/unlock, validate
- [x] Cargo-style error formatting with codes (S/V/A/X series)
- [x] Content-addressable cache (SHA-256)
- [x] Vertex AI support
- [x] Node.js + Bun cross-runtime compatibility
- [x] npm publish pipeline (tsconfig.build, package.json exports)
- [x] README, LICENSE, SPEC.md
- [x] Smoke tests: Button, Card, Combobox (920-line compound, first attempt)

## v0.1.x — Polish (DONE)

Repo quality, structure, tooling. No new features.

- [x] AI provider config in stitch.config.yaml (`config.ai > env vars > defaults`)
- [x] Trunk.io replacing Biome (Prettier + ESLint, shell hooks, git hooks)
- [x] Bun workspaces monorepo (packages/core/, @tsconfig/bun + @tsconfig/strictest)
- [x] All 139 strict TS violations fixed (not relaxed)
- [x] All deps upgraded to latest (anthropic 0.78, typescript 5.9, node 24.14 LTS)
- [x] Custom bun trunk plugin (all dev tools trunk-managed)
- [x] Devcontainer (trunk-first setup)
- [x] Default `stitch/` directory convention (tokens + components optional in config)
- [x] Design prompt support (`config.prompt` → injected into AI system blocks)
- [x] Prompt template enforces CSS custom properties (no hardcoded hex)
- [x] Hydrogen design system: dark-first, plasma blue (#4D9EFF), Instrument Serif + DM Sans
- [x] Preview app (Vite, symlinks to dist/)
- [x] Button compiled with Hydrogen design prompt — glow-on-hover, CSS vars, dark palette

## v0.2 — Default Component Set + Playground

Stitch ships a default set of component specs. Users get a real design system for free. The playground is the first consumer.

### Default Component Specs (~25 specs)

Researched from shadcn/ui, Radix, Ark UI, Mantine, Chakra v3. Universal tier = components in 4+/5 libraries.

**Actions:**

- [ ] Button (DONE — Hydrogen version exists)

**Forms (9):**

- [ ] Checkbox
- [ ] Combobox (compound — exists as test fixture, needs Hydrogen version)
- [ ] Input
- [ ] RadioGroup
- [ ] SegmentedControl
- [ ] Select
- [ ] Slider
- [ ] Switch
- [ ] Textarea

**Layout (3):**

- [ ] AspectRatio
- [ ] Card
- [ ] Separator

**Feedback (4):**

- [ ] Progress
- [ ] Skeleton
- [ ] Spinner
- [ ] Toast (compound)

**Overlay (3):**

- [ ] Dialog (compound — includes Drawer variant, not separate spec)
- [ ] Popover (compound)
- [ ] Tooltip

**Navigation (2):**

- [ ] Pagination
- [ ] Tabs

**Data Display (6):**

- [ ] Accordion (compound)
- [ ] Avatar
- [ ] Badge
- [ ] Collapsible
- [ ] Kbd
- [ ] Table

**Skipped by design:**

- Typography components (Text, Heading, Link, Code) — token-level, CSS handles it
- Layout primitives (Flex, Grid, Stack, Container) — Tailwind classes, no spec needed
- HoverCard — merged into Popover behavior
- ScrollArea — browser-native or CSS-only
- Drawer/Sheet — merged into Dialog as variants

### Hydrogen Design System

- [x] Token specs: colors (Void/Plasma/Signal), typography (Instrument Serif + DM Sans), spacing, borders, shadows, motion
- [x] Design prompt (hydrogen.md) wired into pipeline
- [ ] Compile all ~25 components with Hydrogen design prompt
- [ ] Lock approved output
- [ ] Publish as reference implementation

### Playground (`stitch playground`)

- [ ] Localhost web app (React + Vite)
- [ ] Side-by-side: spec editor (left) + generated preview (right)
- [ ] Live compile: edit spec, see component update
- [ ] Version history with diff view
- [ ] Built with Hydrogen design system (dogfood)

### Incremental Update (spec change → surgical edit)

Default compile mode when a spec changes. AI receives the existing generated component + the spec diff → produces targeted modifications. Preserves style, polish, and manual edits. Falls back to regenerate on validation failure.

- [ ] Store previous spec alongside generated output (`.stitch/specs/` or cache metadata)
- [ ] Diff engine: detect what changed between old and new spec (added variant, changed behavior, etc.)
- [ ] Update prompt path: system blocks + existing component code + spec diff → AI edits in-place
- [ ] `--force` remains the escape hatch for full regeneration from scratch
- [ ] Validation gate runs on full output regardless of mode (update vs regenerate)
- [ ] Fallback: if update fails validation after retries, auto-escalate to regenerate

### CLI

- [ ] `stitch validate` — dry-run schema check on all specs before compile (no AI calls)

### CI

- [ ] GitHub Actions: typecheck + lint + test on push
- [ ] `trunk check` in CI

## v0.3 — Storybook Stories

Deterministic story generation as a target option, not a separate target. Stories live alongside components.

- [ ] `storybook: true` option on framework targets (e.g., `targets.react.options.storybook`)
- [ ] CSF3 story generation from component specs (deterministic, no AI)
- [ ] Args/argTypes derived from variants, sizes, slots
- [ ] One story per variant + size combination
- [ ] Controls auto-configured from spec
- [ ] Stories output next to components (`switch.stories.tsx` beside `switch.tsx`)
- [ ] Storybook dev dependency + config in preview app

## v0.4 — Multi-File + Validation

Production hardening.

- [ ] Multi-file compound component output (context + main + index)
- [ ] Exports validation gate (V002: component + variants + props type exported)
- [ ] Props contract validation (V003: every spec variant exists as CVA variant)
- [ ] Stale lock detection and warnings
- [ ] `stitch explain <error-code>` for error docs
- [ ] Watch mode (`stitch compile --watch`)

## Future

Not scheduled. Tracked for architectural awareness.

- [ ] Figma target (export specs from Figma designs)
- [ ] Token modes/themes (dark/light via spec-level config)
- [ ] Shared cache (S3/R2 for CI — local cache architected for remote plug-in)
- [ ] MCP server (AI agents discover/consume specs)
- [ ] DTCG token import/export (Design Token Community Group interop)
- [ ] Spec registry (`stitch add @community/button-spec`)
- [ ] Multi-target compilation (Vue, Svelte, Web Components from one spec set)
- [ ] Docs target (deterministic HTML component showcase)
- [ ] Common tier components (+30: Alert, Breadcrumb, Drawer standalone, TreeView, Calendar, etc.)

## Architectural Decisions

| Decision                   | Choice                             | Rationale                                                             |
| -------------------------- | ---------------------------------- | --------------------------------------------------------------------- |
| Monorepo                   | Bun workspaces, NX deferred        | Structure without overhead. NX when build graph matters.              |
| Playground framework       | React                              | Working target exists. Dogfood immediately.                           |
| Design system              | Hydrogen (dark-first, plasma blue) | Original palette from H physics. Not Nord.                            |
| Type pairing               | Instrument Serif + DM Sans         | Serif warmth in dark env. NOT single-font.                            |
| AI provider config         | `stitch.config.yaml` `ai:` block   | Config > env vars > defaults. Extensible.                             |
| Design prompt              | Optional `config.prompt` path      | Markdown injected into AI system blocks.                              |
| Formatting                 | Trunk (Prettier + ESLint)          | Replaced Biome. Shell hooks manage all tools.                         |
| Biome formatting of output | Scratched                          | Consumer's formatter handles it.                                      |
| Storybook approach         | Target option, not separate target | `options.storybook: true` on react target. Stories beside components. |
| Cache architecture         | Local-only, remote-ready           | Cache key extractable. Storage backend swappable.                     |
| npm publish                | Only @gejustin/stitch              | Monorepo is cosmetic, for dev isolation.                              |
| Default components         | Universal tier (31→~25 specs)      | shadcn/Radix/Ark/Mantine/Chakra research. Ship floor, expand later.   |
| Typography components      | Skip                               | Token-level. CSS handles Text/Heading/Link/Code.                      |
| Layout primitives          | Skip                               | Tailwind classes. No spec for Flex/Grid/Stack.                        |
| Dialog + Drawer            | Merged                             | Same pattern, variant-level difference.                               |
| Compile mode               | Update (default) vs Regenerate     | Update is cheaper, preserves polish. `--force` = regenerate.          |
| tsconfig strictness        | Full @tsconfig/strictest           | 139 violations fixed properly, not relaxed.                           |
