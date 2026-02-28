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

## Component Patterns

- **Border radius.** 6px small, 10px default (inputs, buttons, dropdowns), 16px cards/modals, 9999px pills/badges.
- **Borders.** 1px solid, always use border token colors. Never raw gray — use the void scale (#2A2A36 default, #1E1E2A subtle).
- **Cards.** Dark surface background (#111118), 1px border, 16px radius. Header/body/footer separated by 1px border lines. Accent variant uses a 3px left border in plasma blue.
- **Buttons.** 6 variants: primary (solid plasma), secondary (elevated bg + border), outline (transparent + plasma border), ghost (transparent, no border), danger (translucent red bg + border), success (solid green). 4 sizes: sm (6px 14px), md (10px 20px), lg (13px 26px), xl (16px 32px). Icon-only mode uses square padding.
- **Badges/Tags.** Pill-shaped (radius-full). JetBrains Mono 11px. Use translucent signal-color backgrounds with matching signal-color text. Optional status dot (6px circle in currentColor).
- **Inputs.** Void background, 1px border, 10px radius. Label above (13px, weight 500). Hint text below (12px, muted). Error state: red border + red error message with icon. Disabled: 0.4 opacity.
- **Alerts.** Rounded rectangle. Translucent signal-color background + matching border. Icon + title (bold) + description. Close button on right.
- **Modals.** Dark surface bg (#18181F), 1px border, 16px radius, large shadow. Header with title (Instrument Serif) + close button. Footer with right-aligned actions.
- **Tabs.** Two styles: underline (border-bottom, plasma indicator on active) and pill/segmented (dark pill container, elevated active state with shadow).
