# Design Prompt Research: Optimal Format for AI Component Generation

## Context

The "design prompt" (`stitch/prompt.md`) is a user-authored markdown file injected into every AI component generation call. It sits in **Block 2** of the system prompt, between the role block and the react template. The AI sees, in order:

1. **Role block** (ROLE_BLOCK in prompts.ts) -- 3 lines, framework + constraints
2. **Design prompt** (this file) -- `## Design System\n{content}`
3. **React template** (prompts/react.md) -- component pattern, rules, code examples
4. **Resolved tokens + @theme CSS** -- concrete values + Tailwind mapping
5. **Storybook instructions** (if enabled)
6. **Target config** -- output path, styling, typescript (cached)

Per-component, the **user message** contains: spec name, description, token references, variants, sizes, behavior, slots, composition, accessibility, dependency interfaces, and retry context.

---

## Question 1: What sections have the highest signal?

### Comparison: generic template vs. Hydrogen prompt

The generic `designPromptTemplate()` fallback (from init.ts) has 3 sections:

- **Aesthetic** -- "Clean, modern, professional" (vacuous)
- **Token System** -- lists token names (duplicates what the resolved tokens block already provides)
- **Component Guidelines** -- "use cva", "import cn" (duplicates the react.md template verbatim)

Hydrogen adds 4 sections:

- **Visual Identity** -- concrete color philosophy, surface layering rules, translucency rules for signal colors
- **Typography** -- specific font pairings, weights, letter-spacing, size rationale
- **Interaction Signatures** -- glow-on-hover, press scale, focus ring recipe, input focus recipe, hover elevation, transition speeds
- **Component Patterns** -- radius scale, border rules, per-component visual recipes

### Verdict

**Hydrogen's additions are the entire value.** The generic template is ~100% noise -- every line either duplicates the system prompt or says nothing actionable. The high-signal sections in ranked order:

1. **Interaction Signatures** -- highest impact. These are the behaviors the AI cannot infer from tokens alone. Glow shadows, scale transforms, focus ring recipes, transition curves -- this is what makes components feel like they belong to the same family. Without this, the AI generates generic focus rings and hover states that feel disconnected.

2. **Visual Identity** -- the "rules" layer. Surface layering order, translucency rules for signal colors, text hierarchy. These are constraints that apply across every component. The AI uses these to make consistent decisions when the spec doesn't explicitly say "use 10% opacity red background."

3. **Component Patterns** -- the "defaults" layer. Radius scale, border conventions, per-component-type recipes. These reduce variant-level verbosity in YAML specs because the AI can infer "cards use 16px radius" from the prompt instead of needing it in every card spec.

4. **Typography** -- moderate signal. Font pairings and weight rules matter but overlap heavily with typography tokens. The value-add is the _rationale_ (serif warmth in dark environment) and the non-tokenized details (letter-spacing per context, when to use mono).

### What adds zero signal

- Token name lists. The resolved tokens are injected as a separate block with concrete values. Repeating names in prose adds nothing.
- Framework instructions. "Use cva", "import cn", "use React.ComponentProps" -- all in react.md already.
- Vague aesthetic adjectives. "Clean and modern" provides no constraint the AI can act on.

---

## Question 2: What level of specificity is optimal?

### The spectrum

```
Vague                                                          Concrete
"clean and modern"  →  "dark theme, blue accent"  →  "8px radius, 2px borders, Inter 14px"
```

### Finding

The optimal specificity is **concrete rules, not concrete pixel values**. The pixel values already live in tokens. The prompt should express the _design logic_ that connects those tokens.

Bad: `"Border radius is 10px"` -- duplicated from tokens, fragile if tokens change.

Good: `"Three radius tiers: small (inputs, buttons), medium (cards, modals), full (pills, badges). Never mix tiers on the same component."` -- teaches the AI _when_ to use each radius, which no token value can express.

Bad: `"Use #4D9EFF for primary"` -- already in resolved tokens.

Good: `"Signal colors are always translucent. Backgrounds at ~10% opacity, borders at ~20%, text at full saturation. Never opaque colored backgrounds."` -- a rule the AI applies across every variant of every signal-color component.

**The sweet spot is: specific enough that two different AI calls would produce visually compatible components, abstract enough that changing a token value doesn't require editing the prompt.**

Concrete CSS recipes (like the focus ring `0 0 0 2px [void], 0 0 0 4px [plasma-500]`) are an exception -- they're high signal because they describe a pattern the AI would otherwise invent differently each time. These are fine to include as long as they reference token names, not raw hex.

---

## Question 3: Should the prompt teach token usage syntax?

### No. The react.md template already handles this.

The react.md template has an extensive `## Token Usage` section with correct/incorrect examples:

```tsx
// Correct
className = "bg-primary text-foreground border-border";
className = "bg-[var(--color-plasma-500)] text-[var(--color-void-900)]";

// Wrong
className = "bg-[#536dfe] text-[#121820] rounded-[8px]";
```

Plus rule #7 is explicitly about CSS custom properties for all token values.

**The design prompt should describe the aesthetic intent and interaction patterns. The react.md template teaches the mechanical "how to use tokens in code." Duplicating token usage syntax in the design prompt wastes context window and creates two sources of truth.**

The one exception: if the design system has a distinctive _pattern_ that goes beyond token reference syntax (e.g., "always combine border-color transition with box-shadow transition on inputs"), that belongs in the design prompt as a design rule, not a code instruction.

---

## Question 4: Do Tailwind v4 pattern references help?

### They over-constrain and belong in the template, not the prompt.

The react.md template already shows `@theme` variable patterns. Adding Tailwind-specific syntax to the design prompt:

- Couples the prompt to a specific styling target (what if someone adds a CSS Modules target later?)
- Duplicates the template
- Clutters the aesthetic/design intent with implementation details

**The design prompt should be target-agnostic.** It describes _what the design looks like and how it behaves_. The target template (react.md) translates that into framework-specific code patterns.

Example of what NOT to put in the design prompt:

```
Use `text-[var(--color-foreground)]` for body text
```

What to put instead:

```
Body text uses the foreground color. Secondary text uses muted-foreground. Headings use the heading color (near-white).
```

The AI has the resolved tokens, the @theme block, and the react.md rules. It can figure out the Tailwind class from those three inputs.

---

## Question 5: Design prompt vs. system prompt boundary

### Current system prompt structure

```
Block 1: ROLE_BLOCK       -- "You are generating React components..." (3 lines)
Block 2: Design prompt     -- user-authored, per-project
Block 3: react.md template -- component pattern, rules, code examples
Block 4: Tokens + @theme   -- resolved values
Block 5: Storybook rules   -- (if enabled)
Block 6: Target config     -- output path, options
```

### The boundary

| System prompt (prompts.ts + react.md)                | Design prompt (user's prompt.md)                           |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| Framework mechanics (React 19, CVA, cn)              | Visual identity (color philosophy, surface rules)          |
| Code patterns (component template, compound pattern) | Typography rationale (font pairings, weight rules)         |
| Token usage syntax (var(), @theme mapping)           | Interaction signatures (hover, focus, press recipes)       |
| Validation rules (exports, strict TS, no deps)       | Component pattern conventions (radius tiers, border rules) |
| Quality checklist (all variants, a11y, className)    | Aesthetic constraints ("never opaque signal backgrounds")  |

**Rule of thumb: if it applies to ALL design systems using Stitch, it goes in the system prompt. If it's specific to THIS design system's visual language, it goes in the design prompt.**

The ROLE_BLOCK is currently too thin (3 lines). Consider moving the "No Additional Dependencies" rule and the quality checklist from react.md into the role block, since those are universal constraints. But that's a separate refactor -- the design prompt research question is just: where does the user's content go?

Answer: the design prompt is the "brand voice" layer. Everything about visual identity, interaction feel, and component conventions that makes Hydrogen look like Hydrogen (not generic shadcn).

---

## Question 6: Should the prompt include example code snippets?

### No, with one narrow exception.

Including full component code in the design prompt creates several problems:

1. **Rote copying.** The AI pattern-matches heavily on examples in system prompts. A Button example in the design prompt will cause every component to look structurally like that Button.
2. **Context window waste.** A single component is 80-150 lines. Two examples burn 200-300 tokens of context that could be interaction rules.
3. **Staleness.** If the example code drifts from the template rules (react.md), the AI gets contradictory signals.
4. **The template already has code.** react.md includes the component pattern, compound component pattern, and token usage examples.

**The narrow exception: CSS recipe snippets for distinctive interactions.**

This is acceptable:

```
Focus rings: `ring-2 ring-offset-2 ring-[var(--color-primary)] ring-offset-[var(--color-background)]`
```

This is not acceptable:

```tsx
function Button({ variant, size, className, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
```

The first is a design recipe (3 tokens of context, high signal). The second is a code pattern (react.md already teaches this).

---

## Question 7: What sections are pure noise?

### Sections the AI ignores or that duplicate existing context

1. **Token name lists.** The resolved tokens block (Block 4) already provides `colors.primary=#4D9EFF`, `borders.radius=10px`, etc. Listing token names in the design prompt just adds noise. The AI already has the concrete values.

2. **"Use cva for variant management."** Said three times: ROLE_BLOCK, react.md rule #5, react.md code example. Adding it to the design prompt is a fourth.

3. **"Import cn from ../../lib/utils."** In the react.md component pattern template already.

4. **Generic adjectives without constraints.** "Professional", "modern", "clean" -- the AI cannot translate these into consistent visual decisions. They sound meaningful to humans but provide zero constraint to the model.

5. **"All interactive elements must have focus-visible styles."** This is in the react.md quality checklist. Design prompt should describe _what_ the focus style looks like, not _that_ it should exist.

---

## Recommended Prompt Structure

### Section order and rationale

```markdown
# {System Name}

{One sentence: mood + core principle. Not adjectives -- a design philosophy.}

## Visual Identity

{Surface layering rules, color usage philosophy, translucency/opacity rules.
Concrete constraints the AI applies to every component.}

## Typography

{Font pairing rationale, weight rules, when to use each family.
Non-tokenized details: letter-spacing, text-transform, size context.}

## Interaction Signatures

{THE MOST IMPORTANT SECTION.
Hover, focus, press, transition recipes.
Named patterns the AI can reference: "glow-on-hover", "press feedback".
CSS recipe fragments for distinctive effects.}

## Component Conventions

{Radius tiers, border rules, density/spacing philosophy.
Per-component-type patterns ONLY when they establish system-wide conventions.
NOT per-variant specs -- those go in YAML.}
```

### What to exclude

- Token name lists (injected separately as resolved values)
- Framework/code instructions (in react.md template)
- Token usage syntax (in react.md template)
- Tailwind-specific patterns (in react.md template)
- Full code examples (in react.md template)
- Generic aesthetic adjectives without constraints
- Anything that says "must" about code structure (that's the template's job)

### Optimal length

**200-400 words.** Hydrogen's prompt is ~380 words and covers everything needed. The generic template is ~180 words and says almost nothing. The sweet spot is dense, prescriptive prose -- not bullet point padding.

---

## Draft Optimal Prompt Template

This is the structure the `init-gen` AI should target when generating a design prompt. The placeholders show what kind of content goes in each section.

```markdown
# {System Name}

{One-sentence design philosophy. Not "clean and modern" -- a specific point of view.
Example: "Dark-first system built on elemental clarity. Every token earns its place through function."}

## Visual Identity

- **Surface model.** {How backgrounds layer: darkest to lightest, or lightest with elevation shadows, etc. Name the tiers.}
- **Accent usage.** {Primary color role. When to use it at full saturation vs. muted. Hover state color shift direction.}
- **Signal colors.** {How success/warning/error/info colors are applied. Opacity rules for bg/border/text. Critical constraint: e.g., "never opaque colored backgrounds."}
- **Text hierarchy.** {Which color for headings, body, secondary, muted. Not the hex values -- the role of each tier.}

## Typography

- **Headings:** {Font family, weight, letter-spacing character. e.g., "Serif, 400 weight, tight tracking. Never bold."}
- **Body and UI:** {Font family, base size rationale, weight range.}
- **Labels and code:** {Mono usage context. Text-transform rules. Size conventions.}

## Interaction Signatures

- **Hover.** {Primary interaction pattern. e.g., "Glow shadow on primary buttons. Border lighten on cards. Background fill on ghost elements."}
- **Press.** {Active state feedback. e.g., "scale(0.97) transform. Fast, physical."}
- **Focus.** {Focus ring recipe using token names. e.g., "2px offset ring in primary color: ring-2 ring-offset-2 ring-primary ring-offset-background."}
- **Input focus.** {Border + shadow recipe for form elements.}
- **Transitions.** {Speed tiers and curve. e.g., "Fast (100ms) for micro-interactions. Normal (200ms) for state changes. Ease-out."}

## Component Conventions

- **Border radius tiers.** {When to use each radius token. e.g., "small for inputs/buttons, card for containers, pill for badges/tags."}
- **Borders.** {Width, style, color sourcing rules. e.g., "1px solid, always use border tokens. Never raw gray."}
- **Density.** {Spacing philosophy. e.g., "Generous padding. 16-24px container padding. 8-12px element gaps."}
- **Cards.** {Container pattern if the system has a distinctive one. Section separators, accent variants.}
```

---

## Recommendations for init-gen

### What the AI should generate

The `generateDesignPrompt` function in init-gen.ts should produce content matching the 4-section structure above. The system prompt for init-gen should:

1. **Require the 4 sections** (Visual Identity, Typography, Interaction Signatures, Component Conventions) and refuse to add others.
2. **Demand concrete constraints, not adjectives.** The current init-gen system prompt says "concrete values where possible" -- strengthen this to "every bullet must contain a constraint the component generator can enforce."
3. **Ban token name lists.** The current prompt says "explain semantic token names -- copy from reference below" which produces the exact noise we're trying to eliminate. Remove this instruction entirely.
4. **Ban framework instructions.** The current prompt has no guard against "use cva" leaking in. Add: "Do not include framework, code pattern, or import instructions. This prompt describes visual design, not code structure."
5. **Set a word budget.** "200-400 words. Dense, prescriptive prose. No filler."

### What should be hardcoded template (not AI-generated)

The following sections from the current `designPromptTemplate()` fallback should be deleted entirely, not generated:

- **Token System section** -- completely redundant with resolved tokens block
- **Component Guidelines section** -- completely redundant with react.md template

If there's no AI available during init, the fallback template should be a skeleton with TODO markers, not fake content:

```markdown
# {name}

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
- **Focus.** {TODO: Focus ring style.}
- **Transitions.** {TODO: Speed and easing curve.}

## Component Conventions

- **Border radius tiers.** {TODO: When to use each radius token.}
- **Borders.** {TODO: Width, style, color sourcing.}
- **Density.** {TODO: Spacing philosophy -- tight, comfortable, generous?}
```

This is better than "Clean, modern, professional" because it tells the user exactly what the AI needs from them, and it won't produce worse output than having nothing at all (a TODO-filled prompt will cause the AI to make reasonable defaults rather than being anchored to meaningless adjectives).

### Init-gen system prompt changes

Current `DESIGN_PROMPT_SYSTEM` issues:

1. Asks for "Aesthetic" section -- rename to "Visual Identity" and require constraints not vibes
2. Asks for "Token System" section -- delete entirely
3. Says "copy from reference below" for token names -- delete
4. Asks for "Component Guidelines" -- rename to "Component Conventions" and ban code/framework content
5. Missing: interaction signatures are not called out as a required section

Recommended replacement structure for the init-gen system prompt's section requirements:

```
DESIGN PROMPT -- exactly these 4 sections:
1. Visual Identity (surface model, accent usage, signal color rules, text hierarchy)
2. Typography (font pairings, weight rules, letter-spacing, when to use mono)
3. Interaction Signatures (hover, press, focus, input focus, transitions)
4. Component Conventions (radius tiers, border rules, density/spacing)

Constraints:
- Every bullet must contain a visual or behavioral constraint. No adjectives without rules.
- Do NOT list token names. Resolved tokens are injected separately.
- Do NOT include code patterns, framework instructions, or import paths.
- 200-400 words total. Dense and prescriptive.
```

---

## Summary

The design prompt's job is narrow and specific: describe the visual language and interaction feel that makes this design system recognizable. It is NOT a code generation guide, NOT a token reference, NOT a framework tutorial. Those concerns are already handled by the react.md template, resolved tokens block, and role block respectively.

The highest-ROI content is **interaction signatures** -- the hover/focus/press/transition recipes that the AI cannot derive from tokens alone. The second highest is **visual identity constraints** -- the rules about surface layering, translucency, and color usage that apply across every component.

Everything currently in the generic template is noise. Replace it with the 4-section structure or a TODO skeleton.
