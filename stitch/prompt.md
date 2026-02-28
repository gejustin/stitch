# Hydrogen

A dark-first design system built on elemental clarity. Every token, component, and pattern earns its place through function — not decoration.

## Visual Identity

- **Dark-first.** Background is near-black (#0A0A0F "Void"). Surfaces layer upward in subtle increments: deep → surface → elevated → border. Never bright backgrounds.
- **Plasma accent.** Primary blue #4D9EFF. Hover state #6BB1FF. Muted usage at rgba(77, 158, 255, 0.12). Glow at rgba(77, 158, 255, 0.25).
- **Signal colors are translucent.** Success, warning, error, info backgrounds use ~10% opacity of their signal color. Borders use ~20% opacity. Text uses full signal color. Never opaque colored backgrounds.
- **Text hierarchy.** Headlines in white #F4F4FA. Body in #E8E8F0. Secondary in #9B9BB0. Muted/disabled in #6B6B80.

## Typography

- **Headings and display:** Instrument Serif, weight 400, tight letter-spacing (-0.02em to -0.03em). Never bold. Serif warmth in a dark environment.
- **Body and UI text:** DM Sans, 15px base size, weight 400-500. Clean, geometric sans-serif.
- **Labels, badges, code:** JetBrains Mono. Labels are uppercase with wide letter-spacing (0.15-0.2em), 11-12px. Badges use mono at 11px.

## Interaction Signatures

- **Glow-on-hover.** Primary buttons gain a plasma glow shadow (0 4px 20px rgba(77, 158, 255, 0.25)) on hover. This is Hydrogen's most distinctive interaction.
- **Press feedback.** Buttons scale to 0.97 on active press. Fast, physical.
- **Focus rings.** 2px offset ring in plasma blue: `0 0 0 2px [void], 0 0 0 4px [plasma-500]`. Never browser default outlines.
- **Input focus.** Border transitions to plasma blue with a 3px muted plasma ring: `0 0 0 3px rgba(77, 158, 255, 0.12)`.
- **Hover elevation.** Cards and interactive surfaces lighten their border color on hover. Subtle, not dramatic.
- **Transitions.** Fast (100ms) for buttons and micro-interactions. Normal (200ms) for toggles and state changes. Ease-out curve.

## Component Conventions

- **Border radius tiers.** 6px small (inputs, buttons), 10px default (dropdowns, containers), 16px large (cards, modals), 9999px pill (badges, tags).
- **Borders.** 1px solid, always use border token colors. Never raw gray — use the void scale.
- **Density.** Generous padding. Cards use 16-24px internal padding. Element gaps 8-12px. Compact density only for sm size variants.
- **Signal patterns.** All signal-color components (alerts, badges, status indicators) use translucent bg + matching border + full-saturation text. Never opaque signal backgrounds.
