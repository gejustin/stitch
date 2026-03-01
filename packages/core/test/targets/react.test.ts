import { describe, expect, mock, test } from "bun:test";
import {
  generateBarrelExport,
  generateMasterBarrel,
  generatePackageJson,
  generateReactComponent,
  generateRootBarrel,
  generateUnifiedPackageJson,
  generateUtilsFile,
  toKebabCase,
} from "../../src/targets/react";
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
} from "../../src/types";

// ─── Fixtures ──────────────────────────────────────────────────

function makeComponent(
  overrides: Partial<ParsedComponent> = {},
): ParsedComponent {
  return {
    name: "Button",
    description: "A clickable button",
    tokens: { uses: ["colors.primary", "spacing.md"] },
    specHash: "abc123",
    sourcePath: "/specs/button.yaml",
    ...overrides,
  };
}

function makeTokens(): ResolvedTokens {
  return {
    flat: { "colors.primary": "#3b82f6" },
    references: {},
    hash: "tokens-hash",
  };
}

function makeTemplate(): PromptTemplate {
  return {
    version: "1.0",
    target: "react",
    model: "claude-sonnet-4-20250514",
    content: "Generate a React component",
    contentHash: "prompt-hash",
  };
}

function makeConfig(): TargetConfig {
  return {
    output: "dist/react",
    options: { styling: "cva+tailwind", typescript: "strict" },
  };
}

function makeReporter(): ProgressReporter {
  return {
    update: mock(() => {}),
    streaming: mock(() => {}),
    warn: mock(() => {}),
  };
}

function makeResult(
  overrides: Partial<GenerationResult> = {},
): GenerationResult {
  return {
    component: "Button",
    status: "succeeded",
    code: "export function Button() { return <button />; }",
    retries: 0,
    usage: { inputTokens: 100, outputTokens: 200 },
    ...overrides,
  };
}

// ─── toKebabCase ───────────────────────────────────────────────

describe("toKebabCase", () => {
  test("simple: Button → button", () => {
    expect(toKebabCase("Button")).toBe("button");
  });

  test("compound: ComboBox → combo-box", () => {
    expect(toKebabCase("ComboBox")).toBe("combo-box");
  });

  test("consecutive uppercase: HTMLElement → html-element", () => {
    expect(toKebabCase("HTMLElement")).toBe("html-element");
  });

  test("all caps: URL → url", () => {
    expect(toKebabCase("URL")).toBe("url");
  });

  test("mixed: DataTable → data-table", () => {
    expect(toKebabCase("DataTable")).toBe("data-table");
  });
});

// ─── generateReactComponent ────────────────────────────────────

describe("generateReactComponent", () => {
  test("delegates to AI service with correct request shape", async () => {
    const component = makeComponent();
    const tokens = makeTokens();
    const template = makeTemplate();
    const config = makeConfig();
    const deps: DependencyInterface[] = [
      {
        componentName: "Icon",
        propsInterface: "interface IconProps { name: string }",
        exportedNames: ["Icon"],
      },
    ];
    const result = makeResult();
    const reporter = makeReporter();

    let capturedRequest: GenerationRequest | undefined;
    const aiService: AIGenerationService = {
      generate: mock(async (req: GenerationRequest) => {
        capturedRequest = req;
        return result;
      }),
      generateBatch: mock(async () => []),
    };

    const signal = new AbortController().signal;

    await generateReactComponent(
      component,
      tokens,
      "@theme { --color-primary: #3b82f6; }",
      template,
      config,
      deps,
      aiService,
      "cache-key-123",
      signal,
      reporter,
    );

    expect(aiService.generate).toHaveBeenCalledTimes(1);
    expect(capturedRequest).toBeDefined();
    expect(capturedRequest?.component).toBe(component);
    expect(capturedRequest?.resolvedTokens).toBe(tokens);
    expect(capturedRequest?.themeBlock).toBe(
      "@theme { --color-primary: #3b82f6; }",
    );
    expect(capturedRequest?.promptTemplate).toBe(template);
    expect(capturedRequest?.targetConfig).toBe(config);
    expect(capturedRequest?.dependencies).toBe(deps);
    expect(capturedRequest?.cacheKey).toBe("cache-key-123");
  });

  test("returns AI service result unchanged", async () => {
    const expected = makeResult({ retries: 2 });
    const aiService: AIGenerationService = {
      generate: mock(async () => expected),
      generateBatch: mock(async () => []),
    };
    const signal = new AbortController().signal;

    const actual = await generateReactComponent(
      makeComponent(),
      makeTokens(),
      "",
      makeTemplate(),
      makeConfig(),
      [],
      aiService,
      "key",
      signal,
      makeReporter(),
    );

    expect(actual).toBe(expected);
  });
});

// ─── generateBarrelExport ──────────────────────────────────────

describe("generateBarrelExport", () => {
  test("simple name: Button → exports from ./button", () => {
    const result = generateBarrelExport("Button");
    expect(result).toContain('export { Button } from "./button"');
  });

  test("compound name: ComboBox → exports from ./combo-box", () => {
    const result = generateBarrelExport("ComboBox");
    expect(result).toContain('export { ComboBox } from "./combo-box"');
  });

  test("includes type export for Props", () => {
    const result = generateBarrelExport("Button");
    expect(result).toContain('export type { ButtonProps } from "./button"');
  });
});

// ─── generateUtilsFile ─────────────────────────────────────────

describe("generateUtilsFile", () => {
  test("contains cn function", () => {
    const result = generateUtilsFile();
    expect(result).toContain("export function cn(");
    expect(result).toContain("twMerge(clsx(inputs))");
  });

  test("imports clsx and twMerge", () => {
    const result = generateUtilsFile();
    expect(result).toContain('from "clsx"');
    expect(result).toContain('from "tailwind-merge"');
  });
});

// ─── generateMasterBarrel ──────────────────────────────────────

describe("generateMasterBarrel", () => {
  test("exports all components alphabetically", () => {
    const result = generateMasterBarrel(["Card", "Button", "ComboBox"]);
    const lines = result.trim().split("\n");
    expect(lines[0]).toContain('export * from "./button"');
    expect(lines[1]).toContain('export * from "./card"');
    expect(lines[2]).toContain('export * from "./combo-box"');
  });

  test("empty array → empty string", () => {
    const result = generateMasterBarrel([]);
    expect(result).toBe("");
  });
});

// ─── generatePackageJson ───────────────────────────────────────

describe("generatePackageJson", () => {
  test("valid JSON with correct peer deps", () => {
    const result = generatePackageJson("my-ds");
    const parsed = JSON.parse(result);
    expect(parsed.name).toBe("my-ds-react");
    expect(parsed.version).toBe("0.1.0");
    expect(parsed.type).toBe("module");
    expect(parsed.main).toBe("index.ts");
    expect(parsed.peerDependencies.react).toBe(">=19.0.0");
    expect(parsed.peerDependencies["class-variance-authority"]).toBe("^0.7.0");
    expect(parsed.peerDependencies.clsx).toBe("^2.1.0");
    expect(parsed.peerDependencies["tailwind-merge"]).toBe("^3.0.0");
  });
});

// ─── generateUnifiedPackageJson ─────────────────────────────────

describe("generateUnifiedPackageJson", () => {
  test("without storybook — peer deps only, main points to src", () => {
    const result = generateUnifiedPackageJson("hydrogen-react", "src", false);
    const parsed = JSON.parse(result);
    expect(parsed.name).toBe("hydrogen-react");
    expect(parsed.main).toBe("src/index.ts");
    expect(parsed.peerDependencies.react).toBe(">=19.0.0");
    expect(parsed.scripts).toBeUndefined();
    expect(parsed.devDependencies).toBeUndefined();
  });

  test("with storybook — includes scripts, deps, and devDeps", () => {
    const result = generateUnifiedPackageJson("hydrogen-react", "src", true);
    const parsed = JSON.parse(result);
    expect(parsed.name).toBe("hydrogen-react");
    expect(parsed.main).toBe("src/index.ts");
    expect(parsed.scripts.storybook).toBe("storybook dev -p 6006");
    expect(parsed.dependencies.react).toBe("^19.0.0");
    expect(parsed.devDependencies.storybook).toBe("^10.2.0");
    expect(parsed.peerDependencies.react).toBe(">=19.0.0");
  });
});

// ─── generateRootBarrel ────────────────────────────────────────

describe("generateRootBarrel", () => {
  test("exports from components and lib/utils", () => {
    const result = generateRootBarrel(["Button", "Card"]);
    expect(result).toContain('export * from "./components"');
    expect(result).toContain('export { cn } from "./lib/utils"');
  });
});
