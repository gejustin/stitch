/**
 * components.ts — Component YAML templates for stitch init.
 */

export const BUTTON_YAML = `name: Button
description: >
  Primary interactive element for actions and commands. Supports visual variants
  for action hierarchy, three sizes, icon slot, and loading state.

category: Actions

tokens:
  uses:
    - colors.primary
    - colors.primary-hover
    - colors.destructive
    - colors.foreground
    - colors.muted-foreground
    - colors.surface-elevated
    - colors.surface-hover
    - colors.border
    - spacing.sm
    - spacing.md
    - borders.radius
    - shadows.focus
    - motion.hover

variants:
  primary: "Solid primary background, white text."
  secondary: "Elevated surface background with border."
  outline: "Transparent background, primary text, border."
  ghost: "Transparent background, no border. Background fills on hover."
  destructive: "Destructive color background, white text."

sizes:
  sm: "Compact — smaller padding and font."
  md: "Default — standard padding and font."
  lg: "Prominent — larger padding and font."

behavior:
  - "Loading state replaces content with a spinner, maintains button width"
  - "Disabled state at reduced opacity with pointer-events none"
  - "Inline-flex display with center alignment and gap between icon and text"

slots:
  icon:
    description: "Icon element rendered before text content"
    position: leading

accessibility:
  touch-target: "Minimum 44px touch target"
  contrast: "4.5:1 text contrast on all variant backgrounds"
  keyboard:
    Enter: "Trigger click"
    Space: "Trigger click"
  aria: "Uses native button element. Loading state adds aria-busy."
`;

export const BADGE_YAML = `name: Badge
description: >
  Small label for status, categories, or counts. Supports color variants
  and optional dismiss action.

category: Data Display

tokens:
  uses:
    - colors.primary
    - colors.destructive
    - colors.warning
    - colors.success
    - colors.foreground
    - colors.muted-foreground
    - colors.surface-elevated
    - colors.border
    - spacing.xs
    - spacing.sm
    - borders.radius-pill

variants:
  default: "Subtle surface background with border."
  primary: "Primary color background, white text."
  destructive: "Destructive color background, white text."
  warning: "Warning color background."
  success: "Success color background."
  outline: "Transparent background with border."

sizes: {}

behavior:
  - "Inline-flex display, vertically centered"
  - "Truncates text with ellipsis when content overflows"

accessibility:
  contrast: "4.5:1 text contrast on all variant backgrounds"
`;

export const CARD_YAML = `name: Card
description: >
  Container for grouping related content. Supports header, body, and footer
  sections via compound composition.

category: Layout

tokens:
  uses:
    - colors.background
    - colors.foreground
    - colors.heading
    - colors.muted-foreground
    - colors.border
    - colors.surface
    - colors.surface-elevated
    - spacing.md
    - spacing.lg
    - borders.radius-card
    - shadows.element

variants:
  default: "Surface background with subtle shadow and border."
  outlined: "Transparent background with border only."
  elevated: "Elevated surface with larger shadow, no border."

sizes:
  sm: "Compact padding."
  md: "Default padding."
  lg: "Spacious padding."

composition:
  structure: "Card > CardHeader + CardContent + CardFooter"
  components:
    uses: []
  state: {}

behavior:
  - "Overflow hidden to clip child content at border radius"
  - "CardHeader, CardContent, CardFooter are optional — use any combination"

accessibility:
  aria: "Use semantic HTML (article or section) when card represents a standalone unit"
`;

export const INPUT_YAML = `name: Input
description: >
  Text input field with label, optional description, and error state.
  Supports leading/trailing icon slots.

category: Forms

tokens:
  uses:
    - colors.foreground
    - colors.muted-foreground
    - colors.border
    - colors.border-subtle
    - colors.primary
    - colors.destructive
    - colors.surface
    - colors.surface-elevated
    - spacing.sm
    - spacing.md
    - borders.radius-input
    - borders.width
    - borders.width-focus
    - shadows.focus
    - motion.hover

variants: {}

sizes:
  sm: "Compact height and font."
  md: "Default height and font."
  lg: "Taller height and larger font."

behavior:
  - "Border color changes to primary on focus"
  - "Error state shows destructive border color and error message below"
  - "Disabled state at reduced opacity"
  - "Placeholder text uses muted-foreground color"

slots:
  leading:
    description: "Icon or prefix element inside the input, before text"
    position: leading
  trailing:
    description: "Icon or suffix element inside the input, after text"
    position: trailing

accessibility:
  keyboard:
    Tab: "Focus input"
  aria: "Associates label via htmlFor/id. Error message linked with aria-describedby."
  contrast: "4.5:1 for input text, 3:1 for placeholder"
`;

export const TABS_YAML = `name: Tabs
description: >
  Navigation between related content panels. Two visual styles: underline
  (minimal with indicator line) and pill/segmented (contained with
  elevated active state). Controlled or uncontrolled.

category: Navigation

tokens:
  uses:
    - colors.primary
    - colors.foreground
    - colors.heading
    - colors.muted-foreground
    - colors.surface
    - colors.surface-elevated
    - colors.border
    - colors.border-subtle
    - borders.radius
    - borders.radius-pill
    - shadows.element
    - motion.toggle

variants:
  underline: "Bottom border line on tab list. Active tab has 2px primary bottom border. Text goes from muted to heading color."
  pill: "Dark pill container background. Active tab gets elevated surface background with subtle shadow. Rounded segments."

sizes:
  sm: "Tab text 13px, padding 6px 12px."
  md: "Tab text 14px, padding 8px 16px."

behavior:
  - "TabList: flex container with gap-0 for pill, gap-4 for underline"
  - "Underline: TabList has 1px bottom border. Active indicator is 2px absolute bottom in primary color."
  - "Pill: TabList has surface background, padding 4px, border-radius-pill"
  - "Pill active: elevated background, element shadow, radius-pill"
  - "Transition on color, background, border with motion.toggle timing"
  - "TabPanel renders below TabList with padding-top 16px"
  - "Supports value/onValueChange (controlled) or defaultValue (uncontrolled)"

composition:
  structure: "Tabs > TabList > Tab* + TabPanel*"
  components:
    uses:
      - TabList
      - Tab
      - TabPanel
  state:
    activeTab:
      type: string
      initial: ""
      description: "Currently active tab value"

accessibility:
  keyboard:
    ArrowLeft: "Move to previous tab"
    ArrowRight: "Move to next tab"
    Home: "Move to first tab"
    End: "Move to last tab"
    Enter: "Activate focused tab"
    Space: "Activate focused tab"
  aria: "TabList has role=tablist. Tab has role=tab with aria-selected. TabPanel has role=tabpanel with aria-labelledby."
`;

export const ALERT_YAML = `name: Alert
description: >
  Contextual message for system feedback. Uses translucent signal-color
  backgrounds with matching borders and icons. Supports title, description,
  and dismissible close button.

category: Feedback

tokens:
  uses:
    - colors.primary
    - colors.destructive
    - colors.warning
    - colors.success
    - colors.info
    - colors.foreground
    - colors.heading
    - colors.muted-foreground
    - colors.border
    - borders.radius
    - motion.hover

variants:
  info: "Translucent blue background, blue border, blue icon and title."
  success: "Translucent green background, green border, green icon and title."
  warning: "Translucent amber background, amber border, amber icon and title."
  error: "Translucent red background, red border, red icon and title."

sizes: {}

behavior:
  - "Rounded rectangle with border-radius token"
  - "Padding 16px"
  - "Flex layout: icon (20px, variant color) + content (flex-1) + optional close button"
  - "Title: weight 600, variant signal color"
  - "Description: weight 400, foreground color, margin-top 4px"
  - "Close button: muted-foreground, hover to foreground"
  - "Optional onDismiss prop controls close button visibility"
  - "Each variant provides a default icon (info circle, check circle, warning triangle, x circle)"

slots:
  icon:
    description: "Custom icon overriding the default variant icon"
    position: leading

accessibility:
  contrast: "4.5:1 text on translucent backgrounds"
  keyboard:
    Enter: "Activate close button"
    Space: "Activate close button"
  aria: "role=alert for error/warning, role=status for info/success. Close button has aria-label."
`;
