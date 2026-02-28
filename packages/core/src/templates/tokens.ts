/**
 * tokens.ts — Default token YAML templates for stitch init.
 */

export const COLORS_YAML = `colors:
  primitive:
    gray-50: "#FAFAFA"
    gray-100: "#F5F5F5"
    gray-200: "#E5E5E5"
    gray-300: "#D4D4D4"
    gray-400: "#A3A3A3"
    gray-500: "#737373"
    gray-600: "#525252"
    gray-700: "#404040"
    gray-800: "#262626"
    gray-900: "#171717"
    gray-950: "#0A0A0A"
    blue-500: "#3B82F6"
    blue-600: "#2563EB"
    red-500: "#EF4444"
    red-600: "#DC2626"
    green-500: "#22C55E"
    amber-500: "#F59E0B"
    sky-500: "#0EA5E9"

  semantic:
    background: "{colors.primitive.gray-50}"
    foreground: "{colors.primitive.gray-900}"
    heading: "{colors.primitive.gray-950}"
    muted-foreground: "{colors.primitive.gray-500}"
    secondary-foreground: "{colors.primitive.gray-600}"
    primary: "{colors.primitive.blue-500}"
    primary-hover: "{colors.primitive.blue-600}"
    destructive: "{colors.primitive.red-500}"
    warning: "{colors.primitive.amber-500}"
    success: "{colors.primitive.green-500}"
    info: "{colors.primitive.sky-500}"
    surface: "{colors.primitive.gray-50}"
    surface-elevated: "{colors.primitive.gray-100}"
    surface-hover: "{colors.primitive.gray-200}"
    border: "{colors.primitive.gray-200}"
    border-subtle: "{colors.primitive.gray-100}"
`;

export const SPACING_YAML = `spacing:
  primitive:
    px: "1px"
    0.5: "0.125rem"
    1: "0.25rem"
    2: "0.5rem"
    3: "0.75rem"
    4: "1rem"
    5: "1.25rem"
    6: "1.5rem"
    8: "2rem"
    10: "2.5rem"
    12: "3rem"
    16: "4rem"

  semantic:
    xs: "{spacing.primitive.1}"
    sm: "{spacing.primitive.2}"
    md: "{spacing.primitive.4}"
    lg: "{spacing.primitive.6}"
    xl: "{spacing.primitive.8}"
    2xl: "{spacing.primitive.12}"
    3xl: "{spacing.primitive.16}"
`;

export const TYPOGRAPHY_YAML = `typography:
  primitive:
    sans: "Inter, system-ui, sans-serif"
    mono: "JetBrains Mono, monospace"
    size-xs: "0.75rem"
    size-sm: "0.875rem"
    size-base: "1rem"
    size-lg: "1.125rem"
    size-xl: "1.25rem"
    size-2xl: "1.5rem"
    size-3xl: "2rem"
    size-4xl: "2.5rem"

  semantic:
    display:
      family: "{typography.primitive.sans}"
      size: "{typography.primitive.size-4xl}"
      weight: 700
      line-height: 1.1
      letter-spacing: "-0.02em"
    heading:
      family: "{typography.primitive.sans}"
      size: "{typography.primitive.size-2xl}"
      weight: 600
      line-height: 1.25
      letter-spacing: "-0.01em"
    body:
      family: "{typography.primitive.sans}"
      size: "{typography.primitive.size-base}"
      weight: 400
      line-height: 1.6
    label:
      family: "{typography.primitive.sans}"
      size: "{typography.primitive.size-sm}"
      weight: 500
      line-height: 1.4
    code:
      family: "{typography.primitive.mono}"
      size: "{typography.primitive.size-sm}"
      weight: 400
      line-height: 1.6
`;

export const BORDERS_YAML = `borders:
  primitive:
    thin: "1px"
    medium: "2px"
    radius-sm: "4px"
    radius-md: "8px"
    radius-lg: "12px"
    radius-xl: "16px"
    radius-full: "9999px"

  semantic:
    width: "{borders.primitive.thin}"
    width-focus: "{borders.primitive.medium}"
    radius: "{borders.primitive.radius-md}"
    radius-card: "{borders.primitive.radius-lg}"
    radius-input: "{borders.primitive.radius-md}"
    radius-pill: "{borders.primitive.radius-full}"
`;

export const SHADOWS_YAML = `shadows:
  primitive:
    sm: "0 1px 2px rgba(0,0,0,0.05)"
    md: "0 4px 6px rgba(0,0,0,0.07)"
    lg: "0 10px 15px rgba(0,0,0,0.1)"
    ring: "0 0 0 2px"

  semantic:
    element: "{shadows.primitive.sm}"
    dropdown: "{shadows.primitive.lg}"
    button-glow: "{shadows.primitive.md}"
    focus: "{shadows.primitive.ring}"
`;

export const MOTION_YAML = `motion:
  primitive:
    fast: "150ms"
    normal: "200ms"
    slow: "300ms"
    ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
    ease-in-out: "cubic-bezier(0.45, 0, 0.55, 1)"

  semantic:
    hover: "{motion.primitive.fast}"
    toggle: "{motion.primitive.normal}"
    lift: "{motion.primitive.slow}"
    easing: "{motion.primitive.ease-out}"
`;
