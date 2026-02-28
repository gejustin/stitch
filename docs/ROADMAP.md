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

## v0.1.x — Polish

Repo quality, structure, CI. No new features.

- [ ] Bun workspaces monorepo (packages/ layout, NX deferred)
- [ ] CI: GitHub Actions (typecheck + lint + test on push)
- [ ] AI provider config in stitch.config.yaml (replace env var coupling)
  ```yaml
  ai:
    provider: vertex # anthropic | vertex | (openai, ollama later)
    model: claude-sonnet-4-6
    region: us-east5
    project: my-gcp-project
  ```
- [ ] Prompt template iteration (improve generation quality from real usage)

## v0.2 — Dogfood + Playground

Stitch builds its own design system. The playground is the first real consumer.

### Design System (Nord theme)

- [ ] Nord token specs: colors (polar night, snow storm, frost, aurora), typography, spacing, shadows, borders, motion
- [ ] Core components: Button, Input, Card, Badge, Tag
- [ ] Compound components: Combobox, Dialog, Dropdown
- [ ] Generate all components via Stitch, lock approved output

### Playground (`stitch playground`)

- [ ] Localhost web app (React + Vite)
- [ ] Side-by-side: spec editor (left) + generated preview (right)
- [ ] Live compile: edit spec, see component update
- [ ] Version history with diff view
- [ ] Built with Stitch's own Nord design system (dogfood)
- [ ] The DX that makes non-deterministic AI output manageable

## v0.3 — Storybook Target

First non-AI target. Deterministic story generation from specs. Validates multi-target architecture.

- [ ] CSF3 story generation from component specs
- [ ] Args/argTypes derived from variants, sizes, slots
- [ ] One story per variant + size combination
- [ ] Controls auto-configured
- [ ] Storybook target rides component target (React stories for React components)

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

## Architectural Decisions

| Decision             | Choice                                  | Rationale                                                                |
| -------------------- | --------------------------------------- | ------------------------------------------------------------------------ |
| Monorepo             | Bun workspaces now, NX when 3+ packages | Structure without overhead. NX adds value when build graph matters.      |
| Playground framework | React                                   | Working target exists. Dogfood immediately.                              |
| Design system theme  | Nord                                    | Clean, professional, good contrast ratios.                               |
| AI provider config   | stitch.config.yaml `ai:` block          | Decouple from env vars. Extensible to other providers.                   |
| Biome formatting     | Scratched                               | Consumer's formatter handles it. Generated code is valid TS, not pretty. |
| Storybook approach   | Rides component target                  | Not a separate framework. React target → React stories.                  |
| Cache architecture   | Local-only, remote-ready                | Cache key computation extractable. Storage backend swappable later.      |
| npm publish          | Deferred                                | Hone repo quality + CI first.                                            |
