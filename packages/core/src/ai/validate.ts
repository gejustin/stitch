/**
 * validate.ts — Validation gate for AI-generated component code.
 *
 * Phase 1: Parse TSX via ts.createSourceFile (syntax check)
 * Phase 2: Typecheck via in-memory TS program with ambient declarations
 *
 * Also: code extraction from AI responses, props interface extraction.
 */

import { createRequire } from "node:module";
import path from "node:path";
import type TS from "typescript";

const require = createRequire(import.meta.url);

// Lazy-load typescript (23MB) — only needed for validation + props extraction
let _ts: typeof TS | undefined;
function getTS(): typeof TS {
  if (!_ts) _ts = require("typescript") as typeof TS;
  return _ts;
}

// ─── Types ─────────────────────────────────────────────────────

export interface ValidationResult {
  status: "pass" | "fail";
  errors: ValidationError[];
}

export interface ValidationError {
  message: string;
  line?: number | undefined;
  column?: number | undefined;
}

// ─── Ambient Declarations ──────────────────────────────────────
// CVA + CN are Stitch-specific stubs — not worth installing full types

const AMBIENT_CVA = `
declare module "class-variance-authority" {
  export function cva(base: string | string[], config?: any): (...args: any[]) => string;
  export type VariantProps<T extends (...args: any[]) => any> = any;
}
`;

const AMBIENT_CN = `
declare function cn(...inputs: any[]): string;

declare module "../../lib/utils" {
  export function cn(...inputs: any[]): string;
}
`;

// ─── Resolve @types/react from tool's own node_modules ────────

function resolveToolNodeModules(): string | null {
  try {
    const reactPkgPath = require.resolve("@types/react/package.json");
    // @types/react/package.json → go up 3 levels to node_modules
    return path.resolve(path.dirname(reactPkgPath), "..", "..");
  } catch {
    return null;
  }
}

// ─── validateGeneratedCode ─────────────────────────────────────

export async function validateGeneratedCode(
  code: string,
): Promise<ValidationResult> {
  // Empty/whitespace-only code = AI produced nothing useful → reject
  if (code.trim().length === 0) {
    return {
      status: "fail",
      errors: [{ message: "generated code is empty" }],
    };
  }

  const ts = getTS();
  const errors: ValidationError[] = [];

  // Phase 1: Parse syntax
  const sourceFile = ts.createSourceFile(
    "generated.tsx",
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

  // Collect parse diagnostics from the source file
  const parseDiags = (
    sourceFile as unknown as { parseDiagnostics?: TS.Diagnostic[] }
  ).parseDiagnostics;
  if (parseDiags && parseDiags.length > 0) {
    for (const diag of parseDiags) {
      const pos =
        diag.start != null
          ? sourceFile.getLineAndCharacterOfPosition(diag.start)
          : null;
      errors.push({
        message: ts.flattenDiagnosticMessageText(diag.messageText, "\n"),
        line: pos ? pos.line + 1 : undefined,
        column: pos ? pos.character + 1 : undefined,
      });
    }
    return { status: "fail", errors };
  }

  // Phase 2: Typecheck via in-memory program
  const nodeModulesPath = resolveToolNodeModules();
  if (!nodeModulesPath) {
    // @types/react not available — syntax passed, skip typecheck
    return { status: "pass", errors: [] };
  }
  const ambientCode = [AMBIENT_CVA, AMBIENT_CN].join("\n");
  const utilsModule = `export function cn(...inputs: any[]): string { return ""; }`;

  // Place generated file at a depth where ../../lib/utils resolves correctly
  const files: Record<string, string> = {
    "/ambient.d.ts": ambientCode,
    "/src/components/generated/generated.tsx": code,
    "/src/lib/utils.ts": utilsModule,
  };

  const compilerOptions: TS.CompilerOptions = {
    strict: true,
    noEmit: true,
    jsx: ts.JsxEmit.ReactJSX,
    jsxImportSource: "react",
    target: ts.ScriptTarget.Latest,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    esModuleInterop: true,
    skipLibCheck: true,
    typeRoots: [path.join(nodeModulesPath, "@types")],
    types: ["react"],
  };

  const host = ts.createCompilerHost(compilerOptions);
  const originalGetSourceFile = host.getSourceFile.bind(host);
  const originalFileExists = host.fileExists.bind(host);
  const originalReadFile = host.readFile.bind(host);

  host.getSourceFile = (fileName, languageVersion) => {
    if (files[fileName]) {
      return ts.createSourceFile(
        fileName,
        files[fileName],
        languageVersion,
        true,
        fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      );
    }
    return originalGetSourceFile(fileName, languageVersion);
  };

  host.fileExists = (fileName) => {
    if (files[fileName]) return true;
    return originalFileExists(fileName);
  };

  host.readFile = (fileName) => {
    if (files[fileName]) return files[fileName];
    return originalReadFile(fileName);
  };

  // Module resolution: real @types/react for react imports, in-memory for stubs
  host.resolveModuleNames = (moduleNames, containingFile) => {
    return moduleNames.map((name) => {
      // Handle ../../lib/utils, ../lib/utils, ./lib/utils etc.
      if (name.includes("lib/utils")) {
        return {
          resolvedFileName: "/src/lib/utils.ts",
          isExternalLibraryImport: false,
        } as TS.ResolvedModule;
      }
      // Handle class-variance-authority via ambient stub
      if (name === "class-variance-authority") {
        return {
          resolvedFileName: "/ambient.d.ts",
          isExternalLibraryImport: true,
        } as TS.ResolvedModule;
      }
      // Resolve react and react/* from real @types/react
      if (name === "react" || name.startsWith("react/")) {
        const resolved = ts.resolveModuleName(
          name,
          containingFile,
          compilerOptions,
          {
            fileExists: originalFileExists,
            readFile: originalReadFile,
          },
        );
        if (resolved.resolvedModule) {
          return resolved.resolvedModule;
        }
      }
      // Fallback: let real TS resolution handle imports from node_modules files
      // (e.g. @types/react/jsx-runtime.d.ts imports "./" → index.d.ts, csstype, etc.)
      if (containingFile.includes("node_modules")) {
        const resolved = ts.resolveModuleName(
          name,
          containingFile,
          compilerOptions,
          {
            fileExists: originalFileExists,
            readFile: originalReadFile,
          },
        );
        if (resolved.resolvedModule) {
          return resolved.resolvedModule;
        }
      }
      return undefined as unknown as TS.ResolvedModule;
    });
  };

  const program = ts.createProgram(
    ["/ambient.d.ts", "/src/components/generated/generated.tsx"],
    compilerOptions,
    host,
  );

  const generatedFile = program.getSourceFile(
    "/src/components/generated/generated.tsx",
  );
  if (!generatedFile) {
    errors.push({ message: "Failed to create source file for typechecking" });
    return { status: "fail", errors };
  }

  const syntacticDiags = program.getSyntacticDiagnostics(generatedFile);
  const semanticDiags = program.getSemanticDiagnostics(generatedFile);
  const allDiags = [...syntacticDiags, ...semanticDiags];

  for (const diag of allDiags) {
    const pos =
      diag.start != null && diag.file
        ? diag.file.getLineAndCharacterOfPosition(diag.start)
        : null;
    errors.push({
      message: ts.flattenDiagnosticMessageText(diag.messageText, "\n"),
      line: pos ? pos.line + 1 : undefined,
      column: pos ? pos.character + 1 : undefined,
    });
  }

  return {
    status: errors.length === 0 ? "pass" : "fail",
    errors,
  };
}

// ─── extractCode ───────────────────────────────────────────────

/** Extract all fenced code blocks from an AI response. */
function extractAllBlocks(response: string): string[] {
  const fencePattern =
    /```(?:tsx|typescript|ts|jsx|javascript|js)?\s*\n([\s\S]*?)```/g;
  const blocks: string[] = [];

  let match = fencePattern.exec(response);
  while (match !== null) {
    const captured = match[1];
    if (captured !== undefined) {
      blocks.push(captured.trimEnd());
    }
    match = fencePattern.exec(response);
  }

  return blocks;
}

/** Returns true if a code block is a Storybook story file. */
function isStoryBlock(code: string): boolean {
  return code.includes("@storybook/react");
}

export function extractCode(response: string): string {
  const blocks = extractAllBlocks(response);

  if (blocks.length === 0) {
    return response;
  }

  // Filter out story blocks before taking longest
  const componentBlocks = blocks.filter((b) => !isStoryBlock(b));

  // If all blocks are stories, fall back to all blocks
  const candidates = componentBlocks.length > 0 ? componentBlocks : blocks;

  let longest = candidates[0] ?? "";
  for (const block of candidates) {
    if (block.length > longest.length) {
      longest = block;
    }
  }

  return longest;
}

// ─── extractStoryCode ──────────────────────────────────────────

/** Extract the Storybook story code block from an AI response. */
export function extractStoryCode(response: string): string | null {
  const blocks = extractAllBlocks(response);
  const storyBlocks = blocks.filter((b) => isStoryBlock(b));

  if (storyBlocks.length === 0) return null;

  // Take the longest story block
  let longest = storyBlocks[0] ?? "";
  for (const block of storyBlocks) {
    if (block.length > longest.length) {
      longest = block;
    }
  }

  return longest;
}

// ─── normalizeImports ──────────────────────────────────────────

/**
 * Rewrite relative import paths from PascalCase to kebab-case.
 * AI often generates `import { CodeBlock } from "./CodeBlock"` but files
 * are saved as `code-block.tsx`. This deterministic post-processing catches it.
 */
export function normalizeImports(code: string): string {
  // Match: from "./SomeThing" or from '../SomeThing'
  return code.replace(
    /(from\s+['"])(\.\.?\/)((?:[A-Za-z0-9][-A-Za-z0-9]*\/)*[A-Za-z][-A-Za-z0-9]*)(['"])/g,
    (
      _match,
      prefix: string,
      dotSlash: string,
      importPath: string,
      quote: string,
    ) => {
      // Split on / to handle paths like "../code-block/CodeBlock"
      const segments = importPath.split("/");
      const normalized = segments.map((seg) => toKebab(seg)).join("/");
      return `${prefix}${dotSlash}${normalized}${quote}`;
    },
  );
}

/** PascalCase/camelCase → kebab-case. Lightweight version for imports. */
function toKebab(s: string): string {
  return s
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();
}

// ─── extractPropsInterface ─────────────────────────────────────

export function extractPropsInterface(
  code: string,
  componentName: string,
): string | null {
  const ts = getTS();
  const targetName = `${componentName}Props`;

  const sourceFile = ts.createSourceFile(
    "extract.tsx",
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

  for (const statement of sourceFile.statements) {
    // Type alias: type ButtonProps = ...
    if (
      ts.isTypeAliasDeclaration(statement) &&
      statement.name.text === targetName
    ) {
      return code.slice(statement.getStart(sourceFile), statement.getEnd());
    }

    // Interface: interface ButtonProps { ... }
    if (
      ts.isInterfaceDeclaration(statement) &&
      statement.name.text === targetName
    ) {
      return code.slice(statement.getStart(sourceFile), statement.getEnd());
    }
  }

  return null;
}
