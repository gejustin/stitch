/**
 * react.ts — React target module.
 *
 * AI-delegated component generation + deterministic scaffolding files.
 * Barrel exports, utils, package.json — all pure string functions.
 */

import type {
  AIGenerationService,
  DependencyInterface,
  GenerationRequest,
  GenerationResult,
  ParsedComponent,
  ProgressReporter,
  PromptTemplate,
  ResolvedTokens,
  TargetConfig,
} from "../types.js";

// ─── AI-Delegated Generation ───────────────────────────────────

/** Assemble a GenerationRequest and delegate to AI service. Thin wrapper. */
export async function generateReactComponent(
  component: ParsedComponent,
  tokens: ResolvedTokens,
  themeBlock: string,
  template: PromptTemplate,
  targetConfig: TargetConfig,
  dependencies: DependencyInterface[],
  aiService: AIGenerationService,
  cacheKey: string,
  signal: AbortSignal,
  reporter: ProgressReporter,
  designPrompt?: string,
): Promise<GenerationResult> {
  const request: GenerationRequest = {
    component,
    resolvedTokens: tokens,
    themeBlock,
    promptTemplate: template,
    targetConfig,
    dependencies,
    cacheKey,
  };
  if (designPrompt) {
    request.designPrompt = designPrompt;
  }
  return aiService.generate(request, signal, reporter);
}

// ─── Deterministic Generators ──────────────────────────────────

/** Generate index.ts barrel for a single component directory. */
export function generateBarrelExport(componentName: string): string {
  const kebab = toKebabCase(componentName);
  return [
    `export { ${componentName} } from "./${kebab}";`,
    `export type { ${componentName}Props } from "./${kebab}";`,
    "",
  ].join("\n");
}

/** Generate lib/utils.ts — the cn() utility (shadcn/ui pattern). */
export function generateUtilsFile(): string {
  return `import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
\treturn twMerge(clsx(inputs));
}
`;
}

/** Generate components/index.ts re-exporting all components, sorted alphabetically. */
export function generateMasterBarrel(componentNames: string[]): string {
  if (componentNames.length === 0) return "";

  const sorted = [...componentNames].sort((a, b) =>
    toKebabCase(a).localeCompare(toKebabCase(b)),
  );

  return `${sorted.map((name) => `export * from "./${toKebabCase(name)}";`).join("\n")}\n`;
}

/** Generate package.json for library-only output (no storybook). */
export function generatePackageJson(configName: string): string {
  return JSON.stringify(
    {
      name: `${configName}-react`,
      version: "0.1.0",
      type: "module",
      main: "index.ts",
      peerDependencies: {
        react: ">=19.0.0",
        "class-variance-authority": "^0.7.0",
        clsx: "^2.1.0",
        "tailwind-merge": "^3.0.0",
      },
    },
    null,
    "\t",
  );
}

/** Generate unified package.json — library + storybook in one package root.
 *  `srcRelative` is the relative path from package root to library source (e.g., "src"). */
export function generateUnifiedPackageJson(
  packageName: string,
  srcRelative: string,
  hasStorybook: boolean,
): string {
  if (hasStorybook) {
    return JSON.stringify(
      {
        name: packageName,
        version: "0.1.0",
        type: "module",
        main: `${srcRelative}/index.ts`,
        scripts: {
          storybook: "storybook dev -p 6006",
          "build-storybook": "storybook build",
        },
        peerDependencies: {
          react: ">=19.0.0",
          "class-variance-authority": "^0.7.0",
          clsx: "^2.1.0",
          "tailwind-merge": "^3.0.0",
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

  return JSON.stringify(
    {
      name: packageName,
      version: "0.1.0",
      type: "module",
      main: `${srcRelative}/index.ts`,
      peerDependencies: {
        react: ">=19.0.0",
        "class-variance-authority": "^0.7.0",
        clsx: "^2.1.0",
        "tailwind-merge": "^3.0.0",
      },
    },
    null,
    "\t",
  );
}

/** Generate dist/react/index.ts — root barrel. */
export function generateRootBarrel(_componentNames: string[]): string {
  return [
    'export * from "./components";',
    'export { cn } from "./lib/utils";',
    "",
  ].join("\n");
}

// ─── Utilities ─────────────────────────────────────────────────

/** PascalCase → kebab-case. Handles consecutive uppercase (HTMLElement → html-element). */
export function toKebabCase(name: string): string {
  return name
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();
}
