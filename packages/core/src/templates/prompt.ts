/**
 * prompt.ts — Default design prompt template for stitch init.
 */

export function designPromptTemplate(name: string): string {
  return `# ${name}

{TODO: One sentence describing your design system's visual philosophy.}

## Visual Identity

- **Surface model.** {TODO: How do backgrounds layer? Dark-to-light or light-with-shadows?}
- **Accent usage.** {TODO: When is the primary color used at full vs. muted opacity?}
- **Signal colors.** {TODO: How are success/warning/error colors applied? Translucent or solid?}
- **Text hierarchy.** {TODO: Which text color tier for headings vs. body vs. secondary?}

## Typography

{TODO: Font pairings, weight rules, letter-spacing conventions.}

## Interaction Signatures

- **Hover.** {TODO: What happens on hover? Shadow, glow, background fill, border change?}
- **Press.** {TODO: Active/pressed state feedback.}
- **Focus.** {TODO: Focus ring style using token names.}
- **Transitions.** {TODO: Speed tiers and easing curve.}

## Component Conventions

- **Border radius tiers.** {TODO: When to use each radius token.}
- **Borders.** {TODO: Width, style, color sourcing.}
- **Density.** {TODO: Spacing philosophy — tight, comfortable, generous?}
`;
}
