# Stitch

Design specs in, production components out.

## What It Does

Stitch is a design engine that compiles YAML specifications into production-ready React components. Tokens compile deterministically to CSS custom properties and Tailwind `@theme` blocks. Components are generated via Claude, then validated through an in-memory TypeScript typechecker before being accepted. Change nothing, rebuild instantly. Change one token, only affected components regenerate.

## Install

```bash
npm install -g @gejustin/stitch
```

See [`packages/core/README.md`](./packages/core/README.md) for auth setup and provider configuration.

## How It Works

```
YAML specs --> Parser --> Token Resolver --> CSS + @theme (deterministic)
                 |
                 +--> Dep Graph --> AI Generation --> Validation Gate --> .tsx files
                                        |                   |
                                   Claude API          TypeScript strict
                                   + prompt cache       in-memory check
```

**Tokens** compile deterministically -- same input, same output. **Components** go through a dependency graph, AI generation, and a TypeScript strict-mode validation gate before being accepted. Content-addressable caching (SHA-256) skips unchanged components. Locking freezes reviewed components from regeneration.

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
  uses: [colors.primary, colors.destructive, spacing.md, typography.label]
variants:
  primary: Bold, high-contrast. Solid fill with primary color, white text.
  secondary: Softer, lower commitment. Outlined or muted fill.
  ghost: Nearly invisible until hovered.
sizes:
  sm: Inline actions, tight spaces.
  md: Default. Forms, cards.
  lg: Hero moments. Primary CTA.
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

## Full Documentation

See [`packages/core/README.md`](./packages/core/README.md) for CLI reference, config options, AI providers, error codes, and spec authoring.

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
