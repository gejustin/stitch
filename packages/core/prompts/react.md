---
version: "1"
target: react
model: claude-sonnet-4-6
styling: cva+tailwind
---

# React Component Generation

You are generating React components for a design system. Follow these rules exactly.

## Stack

- React 19+ (ref as prop, no forwardRef)
- TypeScript strict mode
- CVA (class-variance-authority) for variant management
- Tailwind CSS v4 with @theme tokens
- `cn()` utility from `../../lib/utils` (clsx + tailwind-merge)

## No Additional Dependencies

Generated code may only import from:

- `react`
- `class-variance-authority`
- `../../lib/utils` (cn utility)
- Sibling components in the same design system (for compound components)
  - **Sibling import paths MUST be kebab-case** (e.g., `import { CodeBlock } from "../code-block"`, NOT `"../CodeBlock"`)

No other imports. No runtime dependencies.

## Component Pattern

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const componentVariants = cva("base-classes", {
  variants: {
    variant: {
      /* ... */
    },
    size: {
      /* ... */
    },
  },
  defaultVariants: { variant: "default", size: "md" },
});

type ComponentProps = React.ComponentProps<"element"> &
  VariantProps<typeof componentVariants> & {
    // additional props from spec
  };

function Component({ className, variant, size, ...props }: ComponentProps) {
  return (
    <element
      className={cn(componentVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Component, componentVariants };
export type { ComponentProps };
```

## Rules

1. **One file.** All code in a single `.tsx` file. Compound components include context, hook, and sub-components in the same file.
2. **className always accepted.** Merged via `cn()` as last argument.
3. **ref flows through props.** React 19 — no forwardRef wrapper.
4. **Native element props.** Use `React.ComponentProps<"element">` intersection.
5. **CVA for variants.** Every spec variant and size maps to a CVA variant.
6. **defaultVariants from spec.** Use `defaults` from the spec if present. Otherwise set sensible defaults in CVA config.
7. **Use CSS custom properties for ALL token values.** NEVER hardcode hex colors, spacing values, or font families. Use `bg-[var(--color-primary)]`, `text-[var(--color-foreground)]`, `rounded-[var(--border-radius)]`, etc. For Tailwind semantic classes that match token names (e.g., `bg-primary`), use those. For everything else, use arbitrary value syntax with `var()`. The design system MUST be themeable — hardcoded values break theming.
8. **Accessibility first.** Follow the spec's accessibility section exactly. ARIA attributes, keyboard handling, focus management. If a WAI-ARIA pattern is specified, implement the full pattern contract.
9. **Props section.** If the spec includes a `props` section, include all listed props in the component's props type with correct TypeScript types.
10. **No inline styles.** Everything via Tailwind or CSS custom properties.
11. **Export named.** Export the component function, the variants constant, and the props type. No default exports.

## Compound Component Pattern

For components with `composition` in their spec:

```tsx
const ComponentContext = createContext<ContextValue | null>(null);

function useComponent() {
  const ctx = use(ComponentContext);
  if (!ctx) throw new Error("useComponent must be used within Component");
  return ctx;
}

function Component({ children, ...props }: ComponentProps) {
  // State management
  return (
    <ComponentContext value={contextValue}>
      {children}
    </ComponentContext>
  );
}

function ComponentSub({ ... }: ComponentSubProps) { /* sub-component */ }

export { Component, ComponentSub };
```

## Token Usage

The resolved tokens are provided as CSS custom properties (e.g., `--color-primary`, `--spacing-md`, `--border-radius`). The @theme block maps these to Tailwind utilities.

**CRITICAL: Always reference tokens via CSS custom properties. Never hardcode hex values, pixel sizes, or font stacks.**

Correct patterns:

```tsx
// Semantic Tailwind classes (when @theme maps them)
className = "bg-primary text-foreground border-border";

// Arbitrary values with var() for tokens without direct Tailwind mapping
className = "bg-[var(--color-plasma-500)] text-[var(--color-void-900)]";
className = "rounded-[var(--border-radius)] duration-[var(--motion-hover)]";
className = "p-[var(--spacing-md)] gap-[var(--spacing-sm)]";
```

Wrong patterns:

```tsx
// NEVER DO THIS — breaks theming
className = "bg-[#536dfe] text-[#121820] rounded-[8px]";
```

## Visual & Layout Quality

Components must look polished in isolation. Follow these rules:

1. **Full-width by default.** Block-level components (cards, inputs, accordions, tables) should be `w-full`. Never constrain width inside the component itself — consumers control layout.
2. **No hardcoded font sizes.** Use token references (`var(--typography-body-size)`, `var(--typography-label-size)`) or Tailwind's `text-sm`/`text-base` classes. Never use `[font-size:0.875rem]` or similar arbitrary overrides when a token or Tailwind class exists.
3. **Smooth transitions for state changes.** Expand/collapse, show/hide, open/close — all must animate. Use CSS transitions (`transition-all`, `duration-[var(--motion-toggle)]`) or CSS `@keyframes`. Never use `hidden` attribute for animated visibility — use `overflow-hidden` with `max-h-0`/`max-h-[value]` or `grid-rows-[0fr]`/`grid-rows-[1fr]` for height animation.
4. **Consistent spacing.** Use token-based spacing (`gap-[var(--spacing-sm)]`, `p-[var(--spacing-md)]`). When tokens don't map directly, use Tailwind's spacing scale (`gap-2`, `p-4`).
5. **Border and shadow tokens.** Container components must use the design system's border colors and shadow tokens, not raw values.

## Quality Checklist

Before returning code, verify:

- [ ] All spec variants exist as CVA variants
- [ ] All spec sizes exist as CVA size variants
- [ ] All behavior items are implemented
- [ ] All accessibility requirements are met
- [ ] Props type is correctly intersected with native element props
- [ ] className is accepted and merged via cn()
- [ ] Named exports only (component, variants, props type)
- [ ] Defaults match spec `defaults` if present
- [ ] All spec `props` exist in component props type with correct types
- [ ] No unused imports
- [ ] TypeScript strict mode compatible
- [ ] No hardcoded pixel values or hex colors — use tokens or Tailwind classes
- [ ] State transitions are animated, not instant show/hide
