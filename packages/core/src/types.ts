/**
 * types.ts — Single source of truth for all shared types.
 * Every module imports from here. This file imports from nothing.
 *
 * Canonical source: SPEC.md section 4.2
 */

// ─── Spec Types ────────────────────────────────────────────────

/** Parsed component spec from YAML. Immutable after parsing. */
export interface ParsedComponent {
  /** PascalCase component name */
  name: string;
  /** Prose — design intent, not implementation */
  description: string;
  /** Storybook folder grouping (e.g., Forms, Layout, Feedback) */
  category?: string | undefined;
  /** Token references used by this component */
  tokens: { uses: string[] };
  /** Variant name → prose description */
  variants?: Record<string, string> | undefined;
  /** Size name → prose description */
  sizes?: Record<string, string> | undefined;
  /** Behavioral requirements as prose */
  behavior?: string[] | undefined;
  /** Named insertion points */
  slots?: Record<string, SlotDef> | undefined;
  /** Compound component structure */
  composition?: CompositionDef | undefined;
  /** Accessibility requirements */
  accessibility?: AccessibilityDef | undefined;
  /** Default variant and size selections */
  defaults?: DefaultsDef | undefined;
  /** Typed prop definitions for the component API surface */
  props?: Record<string, PropDef> | undefined;
  /** SHA-256 of normalized source YAML */
  specHash: string;
  /** Absolute file path for error reporting */
  sourcePath: string;
}

export interface SlotDef {
  position?: "leading" | "trailing" | "overlay";
  required?: boolean;
  description: string;
}

export interface CompositionDef {
  /** Prose — component tree description */
  structure: string;
  /** Sub-component dependencies (PascalCase names) */
  components: { uses: string[] };
  /** Internal state definitions */
  state?: Record<string, StateDef>;
}

export interface StateDef {
  /** Type as string: "boolean", "string", "number", "string | string[] | null" */
  type: string;
  initial?: unknown;
  description: string;
}

export interface AccessibilityDef {
  "touch-target"?: string;
  contrast?: string;
  /** Key→action mappings for keyboard interaction */
  keyboard?: Record<string, string>;
  /** WAI-ARIA design pattern name (e.g., "Combobox", "Tablist") */
  pattern?: string;
  /** Prose — ARIA implementation guidance */
  aria?: string;
}

export interface DefaultsDef {
  variant?: string;
  size?: string;
}

export interface PropDef {
  type: string;
  description: string;
  default?: unknown;
  required?: boolean;
}

// ─── Token Types ───────────────────────────────────────────────

/** Parsed token file from YAML */
export interface TokenFile {
  /** Category namespace: "colors", "spacing", etc. */
  category: string;
  /** Raw primitive values */
  primitive: Record<string, TokenValue>;
  /** Semantic references to primitives */
  semantic: Record<string, TokenValue>;
  /** Absolute file path for error reporting */
  sourcePath: string;
}

/** A token value: simple string/number or composite (typography) */
export type TokenValue = string | number | CompositeToken;

/** Composite token with multiple sub-properties (e.g., typography) */
export interface CompositeToken {
  family?: string;
  size?: string;
  weight?: string | number;
  "line-height"?: string | number;
  "letter-spacing"?: string;
  [key: string]: string | number | undefined;
}

/** Fully resolved tokens with elided tier names */
export interface ResolvedTokens {
  /** Elided paths → resolved values. e.g., "colors.primary" → "#3b82f6" */
  flat: Record<string, string | number>;
  /** Elided paths → original reference string. For CSS var() chaining. */
  references: Record<string, string>;
  /** SHA-256 of all resolved values (deterministic) */
  hash: string;
}

// ─── Config Types ──────────────────────────────────────────────

export type AIProvider = "anthropic" | "vertex";

export interface AIConfig {
  provider: AIProvider;
  model: string;
  region?: string;
  project?: string;
}

export interface StitchConfig {
  name: string;
  version: string;
  /** Prose — design system personality */
  description?: string | undefined;
  /** Path to token specs directory */
  tokens: string;
  /** Path to component specs directory */
  components: string;
  /** Target configurations */
  targets: Record<string, TargetConfig>;
  /** Absolute path to design system prompt file. Injected into AI context. */
  prompt?: string | undefined;
  /** AI provider configuration. Overrides env vars when present. */
  ai?: AIConfig | undefined;
  /** Absolute path to project root (resolved at load time) */
  rootDir: string;
}

export interface TargetConfig {
  /** Output directory — library source (components, tokens, barrels) */
  output: string;
  /** Package root (package.json, .storybook/). Defaults to dirname(output). */
  package?: string | undefined;
  /** Published package name. Defaults to {configName}-{targetName}. */
  packageName?: string | undefined;
  options?:
    | {
        styling?: "cva+tailwind";
        typescript?: "strict";
        storybook?: boolean;
        /** Pixels per rem for unit conversion (default: 16) — Figma target */
        remBase?: number;
        /** Figma target mode */
        mode?: "tokens-only" | "full";
      }
    | undefined;
}

// ─── Target Generator Types ────────────────────────────────────

/** Context passed to a target's generate() method */
export interface GenerationContext {
  component: ParsedComponent;
  resolvedTokens: ResolvedTokens;
  themeBlock: string;
  promptTemplate: PromptTemplate;
  targetConfig: TargetConfig;
  dependencies: DependencyInterface[];
  aiService: AIGenerationService;
  cacheKey: string;
  signal: AbortSignal;
  reporter: ProgressReporter;
  designPrompt?: string | undefined;
}

/** A compilation target. Registered in engine, not dynamically loaded. */
export interface TargetGenerator {
  /** Target identifier */
  name: string;
  /** Whether this target uses AI generation (false = deterministic only) */
  requiresAI: boolean;
  /** Generate a single component. Called per-component in dependency order. */
  generate(ctx: GenerationContext): Promise<GenerationResult>;
  /** Deterministic scaffold files (barrels, package.json, config). Called once after all components. */
  scaffold(
    succeededNames: string[],
    config: StitchConfig,
    targetConfig: TargetConfig,
  ): FileOutput[];
  /** Token output files (CSS, Tailwind, Figma variables). Called once after token resolution. */
  generateTokenOutput(
    tokens: ResolvedTokens,
    config: StitchConfig,
    targetConfig: TargetConfig,
  ): FileOutput[];
}

// ─── Build Types ───────────────────────────────────────────────

export type ComponentStatus =
  | "succeeded"
  | "failed"
  | "cached"
  | "locked"
  | "skipped";

export interface CompileResult {
  component: string;
  target: string;
  status: ComponentStatus;
  files?: FileOutput[] | undefined;
  duration?: number | undefined;
  error?: StitchError | undefined;
  retries?: number | undefined;
  /** AI token usage for this component (only for generated components) */
  usage?: TokenUsage | undefined;
}

export interface FileOutput {
  /** Relative to output dir */
  path: string;
  content: string;
  /** Content hash — computed by engine, NOT target */
  hash: string;
}

export interface CompileRequest {
  /** Compile specific target only */
  target?: string;
  /** Compile specific component only (enables streaming) */
  component?: string;
  /** Bypass cache + locks */
  force?: boolean;
  /** Report changes without writing */
  dryRun?: boolean;
  /** Max parallel AI requests */
  concurrency?: number;
  /** Per-component AI timeout in seconds */
  timeout?: number;
  /** Skip post-generation typecheck */
  noValidate?: boolean;
}

export interface CompileSummary {
  results: CompileResult[];
  duration: number;
  totals: {
    succeeded: number;
    failed: number;
    cached: number;
    locked: number;
    skipped: number;
  };
  /** Aggregate AI token usage across all generated components */
  usage?: TokenUsage | undefined;
}

// ─── Cache Types ───────────────────────────────────────────────

export interface CacheEntry {
  cacheKey: string;
  files: FileOutput[];
  createdAt: string;
}

/**
 * Cache key inputs. Engine computes, AI service receives.
 *
 * sha256(specHash + resolvedTokens.hash + promptContentHash
 *        + modelId + targetConfigHash + dependencyOutputHashes[])
 */
export interface CacheKeyInputs {
  specHash: string;
  tokensHash: string;
  promptHash: string;
  modelId: string;
  configHash: string;
  depHashes: string[];
}

// ─── State Types ───────────────────────────────────────────────

// V1 types — kept for migration only
export interface BuildStateV1 {
  version: 1;
  lastCompile?: string;
  components: Record<string, ComponentStateV1>;
}

export interface ComponentStateV1 {
  specHash: string;
  targets: Record<string, TargetStateV1>;
}

export interface TargetStateV1 {
  outputHash: string;
  cacheKey: string;
  locked: boolean;
  lockedAt?: string | undefined;
  lockedBy?: string | undefined;
  compiledAt: string;
}

// V2 types — current
export type ArtifactKind = "component" | "stories";

export interface ArtifactState {
  hash: string;
  locked: boolean;
  lockedAt?: string | undefined;
}

export interface BuildState {
  version: 2;
  lastCompile?: string;
  components: Record<string, ComponentState>;
}

export interface ComponentState {
  specHash: string;
  targets: Record<string, TargetState>;
}

export interface TargetState {
  artifacts: Record<ArtifactKind, ArtifactState>;
  cacheKey: string;
  history: string[];
  compiledAt: string;
}

// ─── Event Types ───────────────────────────────────────────────

export type EngineEvent =
  | { type: "build:start"; components: number; targets: string[] }
  | { type: "tokens:resolved"; count: number; duration: number }
  | { type: "component:start"; component: string; target: string }
  | { type: "component:validating"; component: string; target: string }
  | {
      type: "component:retry";
      component: string;
      target: string;
      attempt: number;
      error: string;
    }
  | {
      type: "component:done";
      component: string;
      target: string;
      result: CompileResult;
    }
  | {
      type: "component:streaming";
      component: string;
      target: string;
      chunk: string;
    }
  | { type: "build:done"; results: CompileResult[]; duration: number };

// ─── Error Types ───────────────────────────────────────────────

export type ErrorSeverity = "fatal" | "component" | "target" | "warning";

export interface StitchError {
  code: StitchErrorCode;
  severity: ErrorSeverity;
  message: string;
  sourcePath?: string | undefined;
  line?: number | undefined;
  column?: number | undefined;
  suggestion?: string | undefined;
}

export type StitchErrorCode =
  // Schema
  | "S001" // schema violation
  | "S002" // unknown token reference
  | "S003" // circular reference
  | "S004" // config error
  // Validation
  | "V001" // TypeScript validation failed
  | "V002" // props mismatch
  | "V003" // missing variant in output
  // AI
  | "A001" // AI timeout
  | "A002" // AI API error
  | "A003" // retry exhausted
  | "A004" // batch timeout
  // State
  | "X001" // state lock conflict
  | "X002" // state corrupted
  | "X003" // output write failed
  | "X004" // rollback not found
  | "X005"; // export corrupted

// ─── AI Types ──────────────────────────────────────────────────

export interface AIGenerationService {
  /** Single component, real-time (Messages API, streaming) */
  generate(
    request: GenerationRequest,
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult>;

  /** Multiple components, parallel Messages API calls */
  generateBatch(
    requests: GenerationRequest[],
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult[]>;
}

export interface GenerationRequest {
  component: ParsedComponent;
  resolvedTokens: ResolvedTokens;
  /** Generated @theme CSS for prompt */
  themeBlock: string;
  promptTemplate: PromptTemplate;
  targetConfig: TargetConfig;
  /** Sub-component interfaces for compound components */
  dependencies: DependencyInterface[];
  /** Engine-computed cache key */
  cacheKey: string;
  /** Optional design system prompt (markdown). Injected into AI context. */
  designPrompt?: string | undefined;
}

export interface GenerationResult {
  component: string;
  status: "succeeded" | "failed";
  /** Generated TSX (single file) */
  code?: string;
  /** AI-generated Storybook story (CSF3) */
  storyCode?: string;
  error?: StitchError;
  retries: number;
  usage: TokenUsage;
  /** Target-specific file outputs. If provided, engine uses these directly. */
  files?: FileOutput[];
}

export interface DependencyInterface {
  componentName: string;
  /** TypeScript interface as string */
  propsInterface: string;
  exportedNames: string[];
}

export interface ProgressReporter {
  update(message: string): void;
  streaming(chunk: string): void;
  warn(message: string): void;
}

export interface PromptTemplate {
  /** Template version string */
  version: string;
  /** Target this template is for */
  target: string;
  /** Model this template is optimized for */
  model: string;
  /** Full template content (markdown) */
  content: string;
  /** SHA-256 of content — part of cache key */
  contentHash: string;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens?: number;
  cacheReadTokens?: number;
}

// ─── Status Types ──────────────────────────────────────────────

export interface StatusResult {
  components: Array<{
    name: string;
    targets: Array<{
      target: string;
      artifacts: Record<ArtifactKind, { locked: boolean }>;
      cached: boolean;
      compiledAt?: string | undefined;
      specChanged: boolean;
    }>;
  }>;
}

// ─── Export/Import Types ──────────────────────────────────────

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  project: string;
  state: BuildState;
  artifacts: Record<string, Record<string, ExportArtifact[]>>;
}

export interface ExportArtifact {
  kind: ArtifactKind;
  path: string;
  content: string;
  hash: string;
}

export interface RollbackResult {
  component: string;
  target: string;
  restoredCacheKey: string;
  files: FileOutput[];
}

export interface ValidationSummary {
  valid: boolean;
  errors: StitchError[];
  warnings: StitchError[];
  specs: { tokens: number; components: number };
}
