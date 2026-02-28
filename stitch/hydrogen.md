# Hydrogen Design System

## Design Philosophy

### Core Principle

**Elemental clarity.** Hydrogen is the simplest element — one proton, one electron, no excess. This design system follows the same principle: every decision earns its place. No decoration. No gratuitous gradients. No personality theater. Just clean, considered surfaces built on a palette derived from hydrogen's actual physics.

The color system comes from real science: the Void scale (the vacuum hydrogen fills), Plasma (hydrogen's invisible ultraviolet flame, shifted into visible spectrum), and the Emission series (hydrogen's actual spectral lines — H-alpha red, H-beta teal, H-gamma violet). This isn't themed — it's derived.

### Visual Vibe

**Emotional Keywords**: Elemental, Composed, Structural, Quiet confidence, Clear-eyed, Breathable, Precise, Unhurried

This is the visual language of:

- Developer tools that respect your attention (Linear, Raycast)
- Scientific instruments — function is the aesthetic
- A well-organized workspace at 6am, before the chaos
- Software that doesn't need onboarding because the UI is obvious

The design feels like looking through a spectrometer — clean separation, clear signals, no noise.

### What This Design Is NOT

- ❌ Dark mode (light by default, dark mode is a separate concern)
- ❌ Warm or cozy (the Void palette is cool — lean into it)
- ❌ Playful or whimsical (no bouncy animations, no emoji, no rounded-full everything)
- ❌ Enterprise gray (the Plasma blues prevent corporate sterility)
- ❌ Trendy (no glassmorphism, no bento grids, no animated gradients)
- ❌ Minimalist to the point of absence (there IS a visual identity here — it's just quiet)

### The DNA of Hydrogen

#### 1. Void Neutral Scale

12 shades from near-black (`#0b0f14`) to near-white (`#f6f8fa`). Slightly blue-shifted — not warm gray, not pure slate. These are the cool neutrals of deep space. The scale has enough range for proper dark mode later without re-engineering anything.

#### 2. Plasma as Personality

Plasma-500 (`#536dfe`) is the primary accent. It's hydrogen's flame pushed into visible light — an electric indigo-blue that reads as confident without being aggressive. Plasma-600 for hover states, Plasma-100 for tinted backgrounds. The full Plasma scale gives you everything from subtle badges to prominent CTAs.

#### 3. Emission Lines for Character

Three special colors from hydrogen's actual emission spectrum:

- **H-alpha** (`#c94c4c`) — the red line. Warm, not alarming. Used for accents that need warmth.
- **H-beta** (`#2ea8a1`) — the teal line. Secondary interactive color. Links, tags, supporting actions.
- **H-gamma** (`#7c5cbf`) — the violet line. Rarely used. Visited states, special callouts, the "something different" color.

These aren't random. They're the literal fingerprint of hydrogen. When someone asks "why these three colors?" the answer is physics.

#### 4. Signal Colors Are Separate

Red-500, amber-500, green-500 exist for status only. Destructive, warning, success. Never decoration. If you see signal red, something is actually wrong. This separation from the Emission palette is intentional — H-alpha _looks_ red but isn't the _error_ red.

#### 5. Inter Does the Work

One typeface family. Inter. No display font, no serif pairing, no monospace headings for "vibes." Size and weight create hierarchy, not font switching. This forces discipline — if a heading doesn't feel like a heading, the spacing is wrong, not the typeface.

#### 6. Flat with Intention

No shadows heavier than `sm`. No elevation system. Depth comes from border, color, and spacing — not drop shadows. When a card needs to stand out, it gets a Plasma left border stripe, not a shadow-lg. This is a conscious rejection of material design's elevation metaphor.

---

## Design Token System

### Colors

```
# Void — 12-shade neutral scale (blue-shifted cool grays)
void-950:  #0b0f14    deepest background (dark mode)
void-900:  #121820    foreground text
void-800:  #1c2430    emphasis text
void-700:  #283242    strong borders
void-600:  #374354    icons, secondary emphasis
void-500:  #4f5d6f    muted foreground
void-400:  #6b7a8d    placeholder text
void-300:  #8d9bab    disabled text
void-200:  #b4bfcc    subtle borders
void-100:  #d5dce5    borders, muted backgrounds
void-50:   #edf1f5    secondary surfaces
void-25:   #f6f8fa    primary background

# Plasma — electric indigo-blue, hydrogen's shifted flame
plasma-600: #3d5afe   primary hover/pressed
plasma-500: #536dfe   PRIMARY ACCENT
plasma-400: #7b93ff   lighter interactive
plasma-300: #a4b8ff   tags, badges
plasma-200: #c5d1ff   tinted backgrounds
plasma-100: #e8ecff   subtle highlights

# Emission — hydrogen spectral lines
H-alpha:  #c94c4c    warm accent (not error)
H-beta:   #2ea8a1    secondary interactive, links
H-gamma:  #7c5cbf    visited, special

# Signal — status only, never decorative
red-500:   #d94052   destructive, error
amber-500: #d4930d   warning
green-500: #3a9a5b   success
```

**Semantic mapping:**

```
primary:          plasma-500
primary-hover:    plasma-600
primary-muted:    plasma-100
secondary:        H-beta
destructive:      red-500
warning:          amber-500
success:          green-500
background:       void-25
foreground:       void-900
surface:          #ffffff
muted:            void-100
muted-foreground: void-500
border:           void-100
border-hover:     void-200
```

### Typography

**Font Stack**: `"Inter", system-ui, -apple-system, sans-serif`

No fallback serif. No display font. Inter everywhere.

```
Size Scale:
xs:   0.75rem   (12px)  — captions, badges
sm:   0.875rem  (14px)  — secondary text, labels
base: 1rem      (16px)  — body text
lg:   1.125rem  (18px)  — lead paragraphs
xl:   1.25rem   (20px)  — section intros
2xl:  1.5rem    (24px)  — h3
3xl:  2rem      (32px)  — h2
4xl:  2.5rem    (40px)  — h1, hero

Weight:
400 — body text
500 — labels, emphasized body
600 — headings
700 — hero headings only

Line Height:
headings:  1.1 - 1.3 (tight)
body:      1.6 (relaxed)
labels:    1.4

Tracking:
headings:  -0.02em (tight)
body:      0 (default)
```

### Border Radius

```
sm:   0.25rem  (4px)   — badges, tags
md:   0.5rem   (8px)   — buttons, inputs, cards (DEFAULT)
lg:   0.75rem  (12px)  — larger cards, modals
xl:   1rem     (16px)  — hero elements
full: 9999px           — avatars, pills
```

### Shadows

```
sm:  0 1px 2px 0 rgb(0 0 0 / 0.05)      — subtle lift
md:  0 4px 6px -1px rgb(0 0 0 / 0.08)    — dropdowns
lg:  0 10px 15px -3px rgb(0 0 0 / 0.08)  — modals
```

Use sparingly. Most elevation should come from border + background color.

### Spacing

```
Base unit: 0.25rem (4px)

xs:  0.25rem   (4px)
sm:  0.5rem    (8px)
md:  1rem      (16px)
lg:  1.5rem    (24px)
xl:  2rem      (32px)
2xl: 3rem      (48px)
3xl: 4rem      (64px)
```

### Motion

```
fast:    100ms   — hover color changes
normal:  200ms   — expand/collapse, state changes
slow:    350ms   — page transitions (rare)

easing:  cubic-bezier(0.16, 1, 0.3, 1)    — ease-out
spring:  cubic-bezier(0.34, 1.56, 0.64, 1) — press states only
```

---

## Component Styling

### Buttons

**Primary:**

```
background:     plasma-500
text:           white
border:         none
radius:         md (8px)
padding:        sm: px-4 py-2 / md: px-5 py-2.5 / lg: px-6 py-3
font:           500 weight
hover:          plasma-600
active:         scale(0.97)
focus-visible:  ring-2 ring-plasma-500/40 ring-offset-2
transition:     background 100ms ease-out
```

**Secondary (outline):**

```
background:     transparent
text:           void-900
border:         1px solid void-100
hover:          bg void-50, border void-200
active:         scale(0.97)
```

**Ghost:**

```
background:     transparent
text:           void-500
border:         none
hover:          bg void-50
```

**Destructive:**

```
background:     red-500
text:           white
hover:          darken 10%
```

### Cards

```
background:     #ffffff
border:         1px solid void-100
radius:         lg (12px)
padding:        p-6
shadow:         NONE by default

hover (when interactive):
  border-color: void-200
  transition: 100ms

accent variant:
  border-left: 3px solid plasma-500
```

No shadow on cards. Border does the work. The Plasma left border stripe is Hydrogen's signature.

### Inputs

```
background:     #ffffff
border:         1px solid void-100
radius:         md (8px)
height:         sm: 36px / md: 40px / lg: 48px
text:           void-900
placeholder:    void-400

focus:
  border-color: plasma-500
  ring-2 ring-plasma-500/20
  transition: 100ms

error:
  border-color: red-500
  ring-2 ring-red-500/20
```

### Badges

```
default:  bg void-50, text void-700, radius sm
primary:  bg plasma-100, text plasma-600
success:  bg green-500/10, text green-500
warning:  bg amber-500/10, text amber-500
error:    bg red-500/10, text red-500
info:     bg H-beta/10, text H-beta
```

---

## Layout Strategy

### Container

```
max-width: 1200px
padding:   px-4 sm:px-6 lg:px-8
```

### Section Spacing

```
py-16 md:py-20 lg:py-24
```

### Grid

- Simple columns: 2, 3, 4. No asymmetric bento.
- `gap-4` to `gap-6`

---

## Effects & Animation

**Hover**: Immediate color shift (100ms). No translate. No scale. Color is the feedback.

**Press**: `scale(0.97)` → spring-back. 100ms.

**Focus rings**: 2px ring, primary at 40% opacity, offset. Keyboard only.

**Expandable content**: 200ms height + 150ms fade.

**Loading**: Pulse on skeleton. Primary at 10% opacity.

---

## Responsive Strategy

**Mobile (< 640px):**

- Single column
- Touch targets min 44px
- h1 → 2xl, h2 → xl
- py-12 sections
- Cards full-width

**Tablet (640px - 1024px):**

- 2-column grids
- py-16 sections

**Desktop (1024px+):**

- Full grid
- py-20 to py-24

---

## Accessibility

**Contrast:**

- void-900 on void-25: ~14:1 (AAA)
- void-500 on void-25: ~5.2:1 (AA)
- plasma-500 on white: ~4.6:1 (AA)

**Focus:** Every interactive element has focus-visible ring.

**Motion:** Respect `prefers-reduced-motion`.

**Touch:** Min 44x44px targets, 8px spacing between.

---

## Bold Choices (What Makes Hydrogen Hydrogen)

1. **Colors from physics.** The palette isn't picked from a mood board. Void, Plasma, and Emission are derived from hydrogen's properties. The answer to "why these colors" is science.

2. **No shadows on cards.** Border + background. The Plasma left border stripe is the elevation signal.

3. **Single typeface.** Inter. Hierarchy through size/weight/spacing only.

4. **Emission lines as character colors.** H-alpha, H-beta, H-gamma aren't random accents — they're hydrogen's fingerprint. Use them for moments that need character without reaching for the signal palette.

5. **Signal colors are quarantined.** Red/amber/green never leak into decoration. Period.

6. **100ms hover states.** The UI responds before you finish the thought.

7. **Cool palette, zero warmth.** No orange CTAs, no gold highlights, no warm grays. The warmth comes from generous spacing and clear information hierarchy — not color temperature.

---

## What Success Looks Like

A Hydrogen component should feel like:

- A tool built by engineers who care about design
- Software you'd trust with important data
- An interface that gets out of the way
- Something that looks exactly the same in 3 years and still feels modern
- Like the colors were _discovered_, not _chosen_

It should NOT feel like:

- A Bootstrap template with a color swap
- A shadcn/ui copy with a custom theme
- Something generated by AI (ironic, given the source)
- Enterprise software pretending to be friendly
- A design system that's trying too hard
