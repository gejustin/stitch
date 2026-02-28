# Hydrogen Design System — Prompt

## Design Philosophy

**A minimal, luminous design system built for clarity, speed, and calm precision.** Hydrogen is dark-first — deep void backgrounds with plasma blue accents that glow like clean energy. The type pairing of Instrument Serif (display) and DM Sans (body) creates warmth in a technical environment. Nothing is arbitrary: every surface exists in layered darkness, every accent has a glow state, every interaction is deliberate.

**Emotional keywords**: Luminous, Precise, Calm, Atomic, Clean energy, Quiet power, Technical warmth

**This is**: Linear meets a physics lab. Premium developer tools at night. Software that glows where it matters and recedes everywhere else. An interface built by someone who reads both type specimens and spectroscopy papers.

**This is NOT**: Light mode. Warm or cozy. Flat or shadowless. Harsh high-contrast. Trendy glassmorphism. Generic dark theme with inverted colors. Corporate. Loud.

---

## Design Tokens

### Colors — Core Palette

```
void:          #0A0A0F    deepest background, body
deep:          #111118    card backgrounds, secondary surfaces
surface:       #18181F    elevated surfaces, component backgrounds
elevated:      #1F1F28    hover states, higher elevation
border:        #2A2A36    visible borders
border-subtle: #1E1E2A    subtle borders, dividers
muted:         #6B6B80    secondary text, labels, placeholders
secondary:     #9B9BB0    body text, descriptions
primary-text:  #E8E8F0    primary text
white:         #F4F4FA    headings, emphasis text
```

### Colors — Accent (Plasma Blue)

```
accent:        #4D9EFF                    primary accent
accent-hover:  #6BB1FF                    hover state
accent-muted:  rgba(77, 158, 255, 0.12)  tinted backgrounds, tags
accent-glow:   rgba(77, 158, 255, 0.25)  glow effects, ambient light
```

The accent has a glow personality. Primary buttons get `box-shadow: 0 4px 20px var(--accent-glow)` on hover. This is the "luminous" in the design philosophy.

### Colors — Signal (Status Only)

```
success:  #34D399    operational, confirmed
warning:  #FBBF24    caution, pending
error:    #F87171    destructive, failed
info:     #60A5FA    informational
```

Signal colors appear in badges/tags with 10% opacity backgrounds and 15% opacity borders. Never as solid fills outside of critical actions.

### Typography

**Type Pairing:**

- **Display/Headings:** `"Instrument Serif", serif` — elegant, warm contrast in the dark environment. Weight 400, italic for emphasis.
- **Body/UI:** `"DM Sans", sans-serif` — clean, geometric sans. Weights 300-600.
- **Code/Labels:** `"JetBrains Mono", monospace` — section labels, badges, metadata. Always uppercase with 0.15-0.2em letter-spacing.

This is NOT a single-font system. The serif/sans pairing is the signature — Instrument Serif brings warmth that prevents the dark palette from feeling cold.

```
Size Scale:
xs:      0.75rem    (12px)  — labels, badges, metadata
sm:      0.8125rem  (13px)  — secondary text, captions
base:    0.9375rem  (15px)  — body text (slightly smaller than standard)
lg:      1.125rem   (18px)  — lead paragraphs
xl:      1.375rem   (22px)  — card titles
2xl:     1.75rem    (28px)  — section headings
3xl:     2.25rem    (36px)  — section titles
4xl:     3rem       (48px)  — large display
5xl:     4rem       (64px)  — hero elements
display: 6rem       (96px)  — hero title (clamp with vw)
```

**Section labels:** JetBrains Mono, xs size, uppercase, 0.2em tracking, muted color. Format: `"01 — Section Name"`. Numbered sections are part of the identity.

### Border Radius

```
sm:   6px     — badges, tags, code blocks
md:   10px    — buttons, inputs, small cards (DEFAULT)
lg:   16px    — cards, containers, modals
xl:   24px    — hero elements, feature cards
full: 9999px  — pills, avatars, toggle tracks
```

10px default radius — softer than 8px, more intentional than 12px.

### Spacing

```
Base unit: 4px

1:  4px      3:  12px     5:  20px     8:  32px     12: 48px
2:  8px      4:  16px     6:  24px     10: 40px     16: 64px
```

### Shadows & Glows

```
subtle:  0 1px 4px rgba(0,0,0,0.2)           — toggle thumbs, small elements
card:    0 12px 40px rgba(0,0,0,0.3)          — hover lift on cards
glow:    0 4px 20px var(--accent-glow)        — primary button hover
ring:    0 0 0 3px var(--accent-muted)        — focus states
```

Glow effects are signature. The accent color has a physical presence — it emits light.

### Motion

```
fast:    200ms ease           — hover states, color transitions
normal:  250ms ease           — toggles, state changes
slow:    300ms ease           — card hover lifts, entrance animations
breathe: 8s ease-in-out       — ambient glow animation (infinite)
fadeUp:  1s ease              — hero entrance animations (staggered 0.15s)
```

### Textures

**Noise overlay:** SVG fractal noise at 3% opacity, fixed position, covers entire viewport. Adds tactile quality to flat dark surfaces. Applied via `body::before` pseudo-element with `pointer-events: none`.

**Ambient glow:** 800px radial gradient of accent-glow centered behind hero content. Pulsing breathe animation (scale 1 → 1.15, opacity 0.3 → 0.5). Blur: 80px.

---

## Component Styling

### Buttons

**Primary:** `bg accent, text white, radius md (10px), font DM Sans 500, shadow none`

- Hover: `bg accent-hover, shadow 0 4px 20px accent-glow, translateY(-1px)`
- The glow-on-hover is signature. Primary buttons emit light when activated.

**Secondary:** `bg elevated, text primary-text, border 1px solid border, radius md`

- Hover: `bg border, border-color muted`

**Ghost:** `bg transparent, text accent, radius md`

- Hover: `bg accent-muted`

**Danger:** `bg error/10, text error, border 1px solid error/20, radius md`

- Hover: `bg error/18`

Padding: `10px 20px`. Font: DM Sans, sm size, weight 500.

### Cards

```
background:   deep (#111118)
border:       1px solid border-subtle (#1E1E2A)
radius:       lg (16px)
padding:      32px
shadow:       none
```

**Hover (when interactive):** `translateY(-4px), shadow: 0 12px 40px rgba(0,0,0,0.3), transition 300ms`

### Inputs

```
background:   deep (#111118)
border:       1px solid border (#2A2A36)
radius:       md (10px)
padding:      10px 14px
text:         primary-text
placeholder:  muted
font:         DM Sans, sm size
focus:        border accent, ring 0 0 0 3px accent-muted, transition 200ms
```

### Tags / Badges

```
font:         JetBrains Mono, 11px, weight 500
padding:      4px 10px
radius:       full (pill)
```

Each variant: 10% opacity bg, 15% opacity border, full color text. Include a 6px dot indicator.

```
accent:  accent colors
success: success colors
warning: warning colors
error:   error colors
```

### Toggle

```
track:        44x24px, bg border, radius full, transition 250ms
track-active: bg accent
thumb:        18x18px, bg white, border-radius 50%, shadow 0 1px 4px rgba(0,0,0,0.2)
thumb-active: translateX(20px)
```

---

## Layout

**Container:** `max-width 1280px, padding 0 32px`

**Section spacing:** `padding 64px 32px` (section class)

**Section labels:** `JetBrains Mono, xs, uppercase, 0.2em tracking, muted, margin-bottom 12px`

**Section titles:** `Instrument Serif, 3xl (2.25rem), weight 400, white, letter-spacing -0.02em, margin-bottom 48px`

---

## Component Density & Internal Spacing

Hydrogen components breathe. Nothing touches the edges. The void between elements is as intentional as the elements themselves.

```
Label → input gap:           8px   (spacing.sm)
Stacked form fields:         16px  (spacing.md)
Checkbox/radio item spacing: 12px  (spacing.sm + 4px)
Switch label gap:            12px
Group heading → first item:  12px
Helper/error text gap:       6px above
Card internal sections:      16px between header/body/footer
Accordion item padding:      16px vertical
Tab panel top padding:       16px
Table cell padding:          12px 16px (sm), 16px 20px (md)
```

**Rule:** If two interactive elements are adjacent, minimum 12px gap. If a label sits above a control, 8px gap. If description text follows a heading, 4px gap. Components should never feel like they're touching their container edges — minimum 12px internal padding on any interactive component, 16px on containers.

**Do not generate cramped layouts.** When in doubt, add more space. The void is part of the design — let it in.

---

## Effects & Animation

**Card hover:** `translateY(-4px)` lift with deep shadow. 300ms transition.

**Button hover:** Primary gets glow shadow + 1px lift. Secondary gets bg/border color shift. Ghost gets accent-muted bg. All 200ms.

**Focus rings:** `box-shadow: 0 0 0 3px accent-muted`. Not ring utility — actual box-shadow for glow consistency.

**Ambient glow:** Large (800px) blurred accent orb behind hero. Breathe animation: 8s infinite, scale pulse 1→1.15, opacity pulse 0.3→0.5.

**Hero entrance:** fadeUp keyframe (opacity 0→1, translateY 24px→0). 1s duration, staggered 0.15s per element.

**Noise texture:** Body-level SVG noise at 3% opacity. Always present. Adds depth to flat surfaces.

---

## Responsive

**Mobile (<900px):**

- Mood grid collapses to 4-col, tiles span 2
- Token grid to single column
- Type showcase single column
- Section padding reduces to 48px 20px

---

## Accessibility

- primary-text (#E8E8F0) on void (#0A0A0F): ~16:1 (AAA)
- muted (#6B6B80) on void: ~4.6:1 (AA)
- accent (#4D9EFF) on void: ~5.8:1 (AA)
- Focus: 3px accent-muted ring on all interactive elements
- Touch targets: buttons 40px height, toggles 44x24px
- Noise overlay has `pointer-events: none`
- All animations use CSS (respect `prefers-reduced-motion`)

---

## The Bold Choices

1. **Dark-first.** Not "light with a dark mode." Void (#0A0A0F) is home base. The darkness is the design.
2. **Glow as interaction language.** Primary buttons emit light on hover. The accent has physical presence — it's plasma, not paint.
3. **Serif + Sans pairing.** Instrument Serif for display, DM Sans for UI. The warmth of serif type prevents the dark palette from feeling sterile. This is NOT a single-font system.
4. **Noise texture everywhere.** 3% opacity SVG noise on body. Subtle but essential — it's the difference between "dark UI" and "crafted environment."
5. **Numbered sections.** "01 — Mood", "02 — Color". JetBrains Mono, uppercase, tracked. Adds structural rhythm.
6. **10px default radius.** Not 8 (too sharp), not 12 (too soft). Intentionally between — feels considered, not defaulted.
7. **Signal colors are 10% opacity fills.** Never solid. Badges/tags use translucent backgrounds with matching borders. Softer in the dark environment.

---

## Success Criteria

A Hydrogen interface should feel like using Linear at 2am — calm, precise, luminous where it matters. The serif headings bring warmth. The glow effects bring life. The noise texture brings craft. It should feel like the design system itself has a heartbeat — subtle, steady, always present.
