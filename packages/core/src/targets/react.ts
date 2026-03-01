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

/** Generate dist/react/package.json. */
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
