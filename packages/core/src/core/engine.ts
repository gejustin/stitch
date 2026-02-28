/**
 * engine.ts — Stitch compilation orchestrator.
 *
 * 9-step pipeline: parse → resolve tokens → generate token output →
 * build dep graph → load prompt → compile (level-by-level parallel) →
 * write files → build summary → return.
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPromptTemplate } from "../ai/prompts.js";
import { AIService, type AIServiceConfig } from "../ai/service.js";
import { extractPropsInterface } from "../ai/validate.js";
import {
  generateBarrelExport,
  generateMasterBarrel,
  generatePackageJson,
  generateReactComponent,
  generateRootBarrel,
  generateUtilsFile,
  toKebabCase,
} from "../targets/react.js";
import type {
  AIGenerationService,
  CompileRequest,
  CompileResult,
  CompileSummary,
  DependencyInterface,
  EngineEvent,
  FileOutput,
  ParsedComponent,
  PromptTemplate,
  ResolvedTokens,
  StatusResult,
  StitchConfig,
  StitchError,
  TargetConfig,
  ValidationSummary,
} from "../types.js";
import { CacheStore, computeCacheKey } from "./cache.js";
import { buildDependencyGraph } from "./deps.js";
import { hash, hashObject } from "./hasher.js";
import { parseSpecs } from "./parser.js";
import { StateManager } from "./state.js";
import { generateCSS, generateTailwindTheme, resolveTokens } from "./tokens.js";

// Works in both Bun and Node.js ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── Types ─────────────────────────────────────────────────────

type EventHandler = (event: EngineEvent) => void;

export interface EngineOptions {
  concurrency?: number;
  force?: boolean;
  dryRun?: boolean;
  timeout?: number;
  aiApiKey?: string;
  /** Injected AI service — bypasses creating real AIService. Testing boundary. */
  aiService?: AIGenerationService;
  /** Override state directory. Defaults to <rootDir>/.stitch */
  stateDir?: string;
  /** Override cache directory. Defaults to <stateDir>/cache */
  cacheDir?: string;
  /** Override prompt template path. */
  promptPath?: string;
}

// ─── StitchEngine ──────────────────────────────────────────────

export class StitchEngine {
  private readonly config: StitchConfig;
  private readonly concurrency: number;
  private readonly force: boolean;
  private readonly dryRun: boolean;
  private readonly timeout: number;
  private readonly aiService: AIGenerationService;
  private readonly stateManager: StateManager;
  private readonly cacheStore: CacheStore;
  private readonly promptPath: string;

  private readonly handlers = new Map<string, EventHandler[]>();

  constructor(config: StitchConfig, options?: EngineOptions) {
    this.config = config;
    this.concurrency = options?.concurrency ?? 8;
    this.force = options?.force ?? false;
    this.dryRun = options?.dryRun ?? false;
    this.timeout = options?.timeout ?? 180;

    const stateDir = options?.stateDir ?? join(config.rootDir, ".stitch");
    const cacheDir = options?.cacheDir ?? join(stateDir, "cache");

    this.stateManager = new StateManager(stateDir);
    this.cacheStore = new CacheStore(cacheDir);

    // Resolve prompt from stitch package (this file's location), not user's project
    const packageRoot = join(__dirname, "..", "..");
    this.promptPath =
      options?.promptPath ?? join(packageRoot, "prompts", "react.md");

    if (options?.aiService) {
      this.aiService = options.aiService;
    } else {
      // Config-first resolution: config.ai > env vars > defaults
      const aiConfig = config.ai;
      const isVertex =
        aiConfig?.provider === "vertex" ||
        (!aiConfig &&
          (process.env["ANTHROPIC_VERTEX_PROJECT_ID"] ||
            process.env["GOOGLE_CLOUD_PROJECT"]));

      const model = aiConfig?.model ?? "claude-sonnet-4-6";
      const apiKey =
        options?.aiApiKey ?? process.env["ANTHROPIC_API_KEY"] ?? "";

      const serviceConfig: AIServiceConfig = {
        apiKey,
        model,
        maxRetries: 3,
        timeout: this.timeout * 1000,
        concurrency: this.concurrency,
      };

      if (isVertex) {
        serviceConfig.vertex = {
          projectId:
            aiConfig?.project ??
            process.env["ANTHROPIC_VERTEX_PROJECT_ID"] ??
            process.env["GOOGLE_CLOUD_PROJECT"] ??
            "",
          region: aiConfig?.region ?? process.env["CLOUD_ML_REGION"] ?? "",
        };
      }

      this.aiService = new AIService(serviceConfig);
    }
  }

  /** Subscribe to engine events */
  on(type: EngineEvent["type"] | "*", handler: EventHandler): void {
    const existing = this.handlers.get(type) ?? [];
    existing.push(handler);
    this.handlers.set(type, existing);
  }

  private emit(event: EngineEvent): void {
    const specific = this.handlers.get(event.type) ?? [];
    const wildcard = this.handlers.get("*") ?? [];
    for (const handler of specific) handler(event);
    for (const handler of wildcard) handler(event);
  }

  /** Run the compilation pipeline */
  async compile(request: CompileRequest): Promise<CompileSummary> {
    const startTime = Date.now();
    const force = request.force ?? this.force;
    const isDryRun = request.dryRun ?? this.dryRun;
    const targetName = request.target ?? "react";
    const targetConfig = this.config.targets[targetName];

    if (!targetConfig) {
      return {
        results: [],
        duration: Date.now() - startTime,
        totals: { succeeded: 0, failed: 0, cached: 0, locked: 0, skipped: 0 },
      };
    }

    // 1. PARSE SPECS
    const { tokens: tokenFiles, components: allComponents } = await parseSpecs(
      this.config,
    );

    // Filter to single component if specified
    let components = allComponents;
    if (request.component) {
      components = allComponents.filter((c) => c.name === request.component);
    }

    this.emit({
      type: "build:start",
      components: components.length,
      targets: [targetName],
    });

    // 2. RESOLVE TOKENS
    const tokensStart = Date.now();
    const resolvedTokens = resolveTokens(tokenFiles);
    const tokensDuration = Date.now() - tokensStart;

    this.emit({
      type: "tokens:resolved",
      count: Object.keys(resolvedTokens.flat).length,
      duration: tokensDuration,
    });

    // 3. GENERATE TOKEN OUTPUT
    const tokensCSSContent = generateCSS(resolvedTokens);
    const tailwindCSSContent = generateTailwindTheme(resolvedTokens);

    // 4. BUILD DEPENDENCY GRAPH
    const graph = buildDependencyGraph(components);

    // 5. LOAD PROMPT TEMPLATE + OPTIONAL DESIGN PROMPT
    const promptTemplate = await loadPromptTemplate(this.promptPath);
    const themeBlock = tailwindCSSContent;
    let designPrompt: string | undefined;
    if (this.config.prompt && existsSync(this.config.prompt)) {
      designPrompt = await readFile(this.config.prompt, "utf-8");
    }

    // 6. DETERMINE WORK + GENERATE (level by level)
    const allResults: CompileResult[] = [];
    const dependencyInterfaces = new Map<string, DependencyInterface>();

    for (const level of graph.levels) {
      const levelResults = await Promise.all(
        level.map((component) =>
          this.compileComponent(
            component,
            targetName,
            targetConfig,
            resolvedTokens,
            themeBlock,
            promptTemplate,
            dependencyInterfaces,
            force,
            designPrompt,
          ),
        ),
      );

      // Extract interfaces from generated code for next level
      for (const result of levelResults) {
        if (result.status === "succeeded" && result.files?.[0]) {
          const iface = extractPropsInterface(
            result.files[0].content,
            result.component,
          );
          if (iface) {
            dependencyInterfaces.set(result.component, {
              componentName: result.component,
              propsInterface: iface,
              exportedNames: [result.component],
            });
          }
        }
      }

      allResults.push(...levelResults);
    }

    // 7. WRITE FILES (unless dryRun)
    if (!isDryRun) {
      await this.writeOutputFiles(
        allResults,
        targetConfig,
        targetName,
        tokensCSSContent,
        tailwindCSSContent,
        components,
      );
    }

    // 8. BUILD SUMMARY
    const totals = {
      succeeded: 0,
      failed: 0,
      cached: 0,
      locked: 0,
      skipped: 0,
    };

    for (const r of allResults) {
      totals[r.status]++;
    }

    const duration = Date.now() - startTime;

    this.emit({ type: "build:done", results: allResults, duration });

    // 9. RETURN
    return { results: allResults, duration, totals };
  }

  /** Get current component status */
  async status(): Promise<StatusResult> {
    const buildState = await this.stateManager.load();
    const { components } = await parseSpecs(this.config);

    const result: StatusResult = { components: [] };

    for (const comp of components) {
      const compState = buildState.components[comp.name];
      const targets: StatusResult["components"][number]["targets"] = [];

      for (const targetName of Object.keys(this.config.targets)) {
        const ts = compState?.targets[targetName];
        const specChanged = compState
          ? compState.specHash !== comp.specHash
          : true;
        const cached = ts ? await this.cacheStore.has(ts.cacheKey) : false;

        const targetEntry: StatusResult["components"][number]["targets"][number] =
          {
            target: targetName,
            locked: ts?.locked ?? false,
            cached,
            specChanged,
          };
        if (ts?.compiledAt !== undefined)
          targetEntry.compiledAt = ts.compiledAt;
        targets.push(targetEntry);
      }

      result.components.push({ name: comp.name, targets });
    }

    return result;
  }

  /** Validate specs without generating */
  async validate(): Promise<ValidationSummary> {
    const errors: ValidationSummary["errors"] = [];
    const warnings: ValidationSummary["warnings"] = [];

    let tokenCount = 0;
    let componentCount = 0;

    try {
      const { tokens, components } = await parseSpecs(this.config);
      tokenCount = tokens.length;
      componentCount = components.length;

      // Try resolving tokens — catches circular refs, unknown refs
      resolveTokens(tokens);
    } catch (err) {
      const error = err as Error & {
        code?: string;
        severity?: string;
        sourcePath?: string;
      };
      const diagError: StitchError = {
        code:
          (error.code as ValidationSummary["errors"][number]["code"]) ?? "S001",
        severity: "fatal",
        message: error.message,
      };
      if (error.sourcePath !== undefined)
        diagError.sourcePath = error.sourcePath;
      errors.push(diagError);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      specs: { tokens: tokenCount, components: componentCount },
    };
  }

  // ─── Private ──────────────────────────────────────────────

  private async compileComponent(
    component: ParsedComponent,
    targetName: string,
    targetConfig: TargetConfig,
    resolvedTokens: ResolvedTokens,
    themeBlock: string,
    promptTemplate: PromptTemplate,
    dependencyInterfaces: Map<string, DependencyInterface>,
    force: boolean,
    designPrompt?: string,
  ): Promise<CompileResult> {
    const compStart = Date.now();

    this.emit({
      type: "component:start",
      component: component.name,
      target: targetName,
    });

    // a. Compute cache key
    const depHashes = this.getDependencyHashes(component, dependencyInterfaces);
    const cacheKey = computeCacheKey({
      specHash: component.specHash,
      tokensHash: resolvedTokens.hash,
      promptHash: promptTemplate.contentHash,
      modelId: promptTemplate.model,
      configHash: hashObject(targetConfig),
      depHashes,
    });

    // b. Check locked (unless force)
    if (!force) {
      const locked = await this.stateManager.isLocked(
        component.name,
        targetName,
      );
      if (locked) {
        const result: CompileResult = {
          component: component.name,
          target: targetName,
          status: "locked",
          duration: Date.now() - compStart,
        };
        this.emit({
          type: "component:done",
          component: component.name,
          target: targetName,
          result,
        });
        return result;
      }
    }

    // c. Check cache (unless force)
    if (!force) {
      const cached = await this.cacheStore.get(cacheKey);
      if (cached) {
        const result: CompileResult = {
          component: component.name,
          target: targetName,
          status: "cached",
          files: cached.files,
          duration: Date.now() - compStart,
        };
        this.emit({
          type: "component:done",
          component: component.name,
          target: targetName,
          result,
        });
        return result;
      }
    }

    // d/e. Generate via React target
    const deps = this.resolveDependencies(component, dependencyInterfaces);

    const controller = new AbortController();
    const timeoutMs = this.timeout * 1000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const genResult = await generateReactComponent(
        component,
        resolvedTokens,
        themeBlock,
        promptTemplate,
        targetConfig,
        deps,
        this.aiService,
        cacheKey,
        controller.signal,
        {
          update: () => {},
          streaming: () => {},
          warn: () => {},
        },
        designPrompt,
      );

      clearTimeout(timer);

      if (genResult.status === "failed") {
        const result: CompileResult = {
          component: component.name,
          target: targetName,
          status: "failed",
          duration: Date.now() - compStart,
        };
        if (genResult.error !== undefined) result.error = genResult.error;
        if (genResult.retries !== undefined) result.retries = genResult.retries;
        this.emit({
          type: "component:done",
          component: component.name,
          target: targetName,
          result,
        });
        return result;
      }

      // f. Build file outputs
      const kebab = toKebabCase(component.name);
      const componentPath = `components/${kebab}/${kebab}.tsx`;
      const barrelPath = `components/${kebab}/index.ts`;

      const componentContent = genResult.code ?? "";
      const barrelContent = generateBarrelExport(component.name);

      const files: FileOutput[] = [
        {
          path: componentPath,
          content: componentContent,
          hash: hash(componentContent),
        },
        {
          path: barrelPath,
          content: barrelContent,
          hash: hash(barrelContent),
        },
      ];

      const result: CompileResult = {
        component: component.name,
        target: targetName,
        status: "succeeded",
        files,
        retries: genResult.retries,
        duration: Date.now() - compStart,
      };

      // g. Write to cache
      await this.cacheStore.set(cacheKey, files);

      // Update state
      await this.stateManager.withLock(async (state) => {
        if (!state.components[component.name]) {
          state.components[component.name] = {
            specHash: component.specHash,
            targets: {},
          };
        }
        const compState = state.components[component.name];
        if (compState) {
          compState.specHash = component.specHash;
          compState.targets[targetName] = {
            outputHash: hash(componentContent),
            cacheKey,
            locked: false,
            compiledAt: new Date().toISOString(),
          };
        }
      });

      this.emit({
        type: "component:done",
        component: component.name,
        target: targetName,
        result,
      });

      return result;
    } catch (err) {
      clearTimeout(timer);
      const result: CompileResult = {
        component: component.name,
        target: targetName,
        status: "failed",
        error: {
          code: "A002",
          severity: "component",
          message: err instanceof Error ? err.message : String(err),
        },
        duration: Date.now() - compStart,
      };
      this.emit({
        type: "component:done",
        component: component.name,
        target: targetName,
        result,
      });
      return result;
    }
  }

  private getDependencyHashes(
    component: ParsedComponent,
    dependencyInterfaces: Map<string, DependencyInterface>,
  ): string[] {
    const uses = component.composition?.components.uses ?? [];
    const hashes: string[] = [];
    for (const dep of uses) {
      const iface = dependencyInterfaces.get(dep);
      if (iface) {
        hashes.push(hash(iface.propsInterface));
      }
    }
    return hashes;
  }

  private resolveDependencies(
    component: ParsedComponent,
    dependencyInterfaces: Map<string, DependencyInterface>,
  ): DependencyInterface[] {
    const uses = component.composition?.components.uses ?? [];
    const deps: DependencyInterface[] = [];
    for (const depName of uses) {
      const iface = dependencyInterfaces.get(depName);
      if (iface) deps.push(iface);
    }
    return deps;
  }

  private async writeOutputFiles(
    results: CompileResult[],
    targetConfig: TargetConfig,
    _targetName: string,
    tokensCSSContent: string,
    tailwindCSSContent: string,
    _components: ParsedComponent[],
  ): Promise<void> {
    const outputDir = targetConfig.output;

    // Write component files
    const succeededNames: string[] = [];
    for (const result of results) {
      if (
        (result.status === "succeeded" || result.status === "cached") &&
        result.files
      ) {
        succeededNames.push(result.component);
        for (const file of result.files) {
          await this.writeFileIfChanged(
            join(outputDir, file.path),
            file.content,
          );
        }
      }
    }

    // Token files
    await this.writeFileIfChanged(
      join(outputDir, "tokens", "tokens.css"),
      tokensCSSContent,
    );
    await this.writeFileIfChanged(
      join(outputDir, "tokens", "tailwind.css"),
      tailwindCSSContent,
    );

    // Utility file
    await this.writeFileIfChanged(
      join(outputDir, "lib", "utils.ts"),
      generateUtilsFile(),
    );

    // Master barrel — all succeeded/cached components
    await this.writeFileIfChanged(
      join(outputDir, "components", "index.ts"),
      generateMasterBarrel(succeededNames),
    );

    // Root barrel
    await this.writeFileIfChanged(
      join(outputDir, "index.ts"),
      generateRootBarrel(succeededNames),
    );

    // Package.json
    await this.writeFileIfChanged(
      join(outputDir, "package.json"),
      generatePackageJson(),
    );
  }

  private async writeFileIfChanged(
    filePath: string,
    content: string,
  ): Promise<void> {
    const dir = dirname(filePath);
    if (!existsSync(dir)) {
      await mkdir(dir, { recursive: true });
    }

    // Check if content changed
    if (existsSync(filePath)) {
      const existing = await readFile(filePath, "utf-8");
      if (existing === content) return;
    }

    await writeFile(filePath, content, "utf-8");
  }
}
