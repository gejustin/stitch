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
6. **defaultVariants required.** Always set sensible defaults in CVA config.
7. **Tailwind classes only.** Use the @theme tokens provided. Fall back to CSS custom properties via `var()` only for motion/animation values.
8. **Accessibility first.** Follow the spec's accessibility section exactly. ARIA attributes, keyboard handling, focus management.
9. **No inline styles.** Everything via Tailwind or CSS custom properties.
10. **Export named.** Export the component function, the variants constant, and the props type. No default exports.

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

The following @theme block defines available Tailwind classes:

```
{themeBlock}
```

Use these tokens via Tailwind utilities: `bg-primary`, `text-destructive`, `p-md`, `shadow-card`, `rounded-card`, etc.

For motion tokens, use CSS custom properties directly:

```tsx
style={{ transitionDuration: 'var(--motion-hover)' }}
// or Tailwind arbitrary values:
className="duration-[var(--motion-hover)]"
```

## Quality Checklist

Before returning code, verify:

- [ ] All spec variants exist as CVA variants
- [ ] All spec sizes exist as CVA size variants
- [ ] All behavior items are implemented
- [ ] All accessibility requirements are met
- [ ] Props type is correctly intersected with native element props
- [ ] className is accepted and merged via cn()
- [ ] Named exports only (component, variants, props type)
- [ ] No unused imports
- [ ] TypeScript strict mode compatible
