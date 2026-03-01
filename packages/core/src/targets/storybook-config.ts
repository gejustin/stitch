/**
 * storybook-config.ts — Generates .storybook/ config files for dist/.
 *
 * Pure functions: target dirs → config file strings.
 * Written to dist root so `cd dist && bun install && bun run storybook` works.
 */

import type { CompositeToken, ResolvedTokens } from "../types.js";

// ─── Token Extraction ──────────────────────────────────────────

/** Generic neutral defaults when tokens aren't available */
const FALLBACK: StorybookThemeTokens = {
  background: "#1a1a1a",
  foreground: "#e5e5e5",
  fontFamily: "system-ui, sans-serif",
};

interface StorybookThemeTokens {
  background: string;
  foreground: string;
  fontFamily: string;
}

/** Extract storybook-relevant values from resolved tokens, with neutral fallbacks. */
export function extractStorybookTokens(
  tokens?: ResolvedTokens,
): StorybookThemeTokens {
  if (!tokens) return { ...FALLBACK };

  const flat = tokens.flat;

  const background =
    asString(flat["colors.surface"]) ??
    asString(flat["colors.background"]) ??
    FALLBACK.background;

  const foreground =
    asString(flat["colors.foreground"]) ??
    asString(flat["colors.heading"]) ??
    FALLBACK.foreground;

  // Typography body can be a composite token or a simple string
  const bodyToken = flat["typography.body"];
  let fontFamily = FALLBACK.fontFamily;
  if (typeof bodyToken === "string") {
    fontFamily = bodyToken;
  } else if (bodyToken && typeof bodyToken === "object") {
    const composite = bodyToken as unknown as CompositeToken;
    if (composite.family) fontFamily = composite.family;
  }

  return { background, foreground, fontFamily };
}

function asString(val: string | number | undefined): string | undefined {
  if (typeof val === "string") return val;
  return undefined;
}

// ─── CSS Sanitization ─────────────────────────────────────────

/**
 * Sanitize a token value for safe CSS interpolation.
 * Strips characters that could break out of a CSS rule context.
 */
export function sanitizeCSSValue(value: string): string {
  return value.replace(/[;{}<>]/g, "");
}

// ─── .storybook/main.ts ─────────────────────────────────────────

/** Generate .storybook/main.ts with Tailwind vite plugin + stories glob. */
export function generateStorybookMain(targetDirs: string[]): string {
  const globs = targetDirs
    .map((dir) => `"../${dir}/components/**/*.stories.tsx"`)
    .join(", ");

  return `import type { StorybookConfig } from "@storybook/react-vite";
import tailwindcss from "@tailwindcss/vite";
import { createRequire } from "module";
import path from "path";

const require = createRequire(import.meta.url);

const config: StorybookConfig = {
  stories: [${globs}],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  viteFinal(config) {
    config.plugins = [...(config.plugins ?? []), tailwindcss()];
    // Bypass Storybook's React externals proxy — it doesn't re-export
    // all React 19 APIs (createContext, use). Resolve React directly.
    config.resolve = {
      ...config.resolve,
      alias: {
        ...(config.resolve?.alias ?? {}),
        react: path.dirname(require.resolve("react/package.json")),
        "react-dom": path.dirname(require.resolve("react-dom/package.json")),
      },
    };
    return config;
  },
};

export default config;
`;
}

// ─── .storybook/preview.ts ──────────────────────────────────────

/** Generate .storybook/preview.ts — imports tailwind CSS + dark theme. */
export function generateStorybookPreview(firstTargetDir: string): string {
  return `import type { Preview } from "@storybook/react";
import "../${firstTargetDir}/tokens/tailwind.css";
import "./storybook.css";

const preview: Preview = {
  parameters: {
    backgrounds: { disable: true },
    layout: "centered",
  },
};

export default preview;
`;
}

// ─── .storybook/storybook.css ────────────────────────────────────

/** Generate storybook.css — themed background from resolved tokens. */
export function generateStorybookCSS(tokens?: ResolvedTokens): string {
  const t = extractStorybookTokens(tokens);
  // Sanitize token values before CSS interpolation to prevent injection
  const bg = sanitizeCSSValue(t.background);
  const fg = sanitizeCSSValue(t.foreground);
  const font = sanitizeCSSValue(t.fontFamily);
  return `/* Storybook theme — extracted from design tokens */
body,
.sb-show-main,
.docs-story {
  background: ${bg} !important;
  color: ${fg};
  font-family: ${font.includes(",") ? font : `"${font}", sans-serif`};
}
`;
}

// ─── .storybook/preview-head.html ────────────────────────────────

/** Generate preview-head.html — Google Fonts link for token font families. */
export function generateStorybookPreviewHead(tokens?: ResolvedTokens): string {
  const t = extractStorybookTokens(tokens);
  // Only generate a Google Fonts link if font isn't a system/generic font
  const isSystemFont =
    t.fontFamily.startsWith("system-ui") ||
    t.fontFamily === "sans-serif" ||
    t.fontFamily === "serif" ||
    t.fontFamily === "monospace";

  if (isSystemFont) return "";

  // Extract primary font family name (first entry before comma)
  const primary = t.fontFamily.split(",")[0]!.trim().replace(/"/g, "");
  const encoded = encodeURIComponent(primary);
  return `<link href="https://fonts.googleapis.com/css2?family=${encoded}:wght@300;400;500;600;700&display=swap" rel="stylesheet">\n`;
}

// ─── package.json ────────────────────────────────────────────────

/** Generate dist/package.json with Storybook + React + Tailwind deps. */
export function generateStorybookPackageJson(configName: string): string {
  return JSON.stringify(
    {
      name: `${configName}-preview`,
      version: "0.1.0",
      private: true,
      type: "module",
      scripts: {
        storybook: "storybook dev -p 6006",
        "build-storybook": "storybook build",
      },
      dependencies: {
        react: "^19.0.0",
        "react-dom": "^19.0.0",
        "class-variance-authority": "^0.7.0",
        clsx: "^2.1.0",
        "tailwind-merge": "^3.0.0",
      },
      devDependencies: {
        "@storybook/react": "^10.2.0",
        "@storybook/react-vite": "^10.2.0",
        storybook: "^10.2.0",
        tailwindcss: "^4.0.0",
        "@tailwindcss/vite": "^4.0.0",
        typescript: "^5.7.0",
        "@types/react": "^19.0.0",
        "@types/react-dom": "^19.0.0",
        vite: "^6.0.0",
      },
    },
    null,
    "\t",
  );
}
