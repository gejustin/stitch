/**
 * storybook-config.ts — Generates .storybook/ config files for dist/.
 *
 * Pure functions: target dirs → config file strings.
 * Written to dist root so `cd dist && bun install && bun run storybook` works.
 */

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

/** Generate storybook.css — dark background for Hydrogen stories. */
export function generateStorybookCSS(): string {
  return `/* Force dark background for Hydrogen stories */
body,
.sb-show-main,
.docs-story {
  background: #0A0A0F !important;
  color: #E8E8F0;
  font-family: "DM Sans", sans-serif;
}
`;
}

// ─── .storybook/preview-head.html ────────────────────────────────

/** Generate preview-head.html — Google Fonts for Hydrogen typography. */
export function generateStorybookPreviewHead(): string {
  return `<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,300;1,9..40,400&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
`;
}

// ─── package.json ────────────────────────────────────────────────

/** Generate dist/package.json with Storybook + React + Tailwind deps. */
export function generateStorybookPackageJson(): string {
  return JSON.stringify(
    {
      name: "@stitch-ds/preview",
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
