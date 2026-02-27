/**
 * validate.ts — Validation gate for AI-generated component code.
 *
 * Phase 1: Parse TSX via ts.createSourceFile (syntax check)
 * Phase 2: Typecheck via in-memory TS program with ambient declarations
 *
 * Also: code extraction from AI responses, props interface extraction.
 */

import ts from "typescript";
import type { ParsedComponent } from "../types.js";

// ─── Types ─────────────────────────────────────────────────────

export interface ValidationResult {
	status: "pass" | "fail";
	errors: ValidationError[];
}

export interface ValidationError {
	message: string;
	line?: number;
	column?: number;
}

// ─── Ambient Declarations ──────────────────────────────────────

const AMBIENT_REACT = `
declare namespace React {
  type ReactNode = string | number | boolean | null | undefined | ReactElement | ReactNode[];
  type ReactElement = { type: any; props: any; key: any };
  type ComponentType<P = {}> = (props: P) => ReactNode;
  type ComponentProps<T extends keyof JSX.IntrinsicElements | ComponentType<any>> =
    T extends keyof JSX.IntrinsicElements ? JSX.IntrinsicElements[T] :
    T extends ComponentType<infer P> ? P : never;
  type Ref<T> = { current: T } | ((instance: T | null) => void) | null;
  type RefObject<T> = { current: T };
  type SyntheticEvent<T = Element> = { target: T; currentTarget: T; preventDefault(): void; stopPropagation(): void; nativeEvent: Event; [key: string]: any };
  type MouseEvent<T = Element> = SyntheticEvent<T> & { clientX: number; clientY: number; button: number; [key: string]: any };
  type KeyboardEvent<T = Element> = SyntheticEvent<T> & { key: string; code: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; [key: string]: any };
  type ChangeEvent<T = Element> = SyntheticEvent<T> & { target: T & { value: string } };
  type FocusEvent<T = Element> = SyntheticEvent<T>;
  type FormEvent<T = Element> = SyntheticEvent<T>;
  type HTMLAttributes<T> = {
    className?: string;
    id?: string;
    style?: Record<string, string | number>;
    children?: ReactNode;
    role?: string;
    tabIndex?: number;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    "aria-describedby"?: string;
    "aria-disabled"?: boolean;
    "aria-busy"?: boolean;
    "aria-hidden"?: boolean;
    "aria-expanded"?: boolean;
    "aria-controls"?: string;
    "aria-activedescendant"?: string;
    "aria-live"?: "polite" | "assertive" | "off";
    onClick?: (e: MouseEvent<T>) => void;
    onChange?: (e: ChangeEvent<T>) => void;
    onSubmit?: (e: FormEvent<T>) => void;
    onKeyDown?: (e: KeyboardEvent<T>) => void;
    onKeyUp?: (e: KeyboardEvent<T>) => void;
    onFocus?: (e: FocusEvent<T>) => void;
    onBlur?: (e: FocusEvent<T>) => void;
    onMouseDown?: (e: MouseEvent<T>) => void;
    onMouseUp?: (e: MouseEvent<T>) => void;
    onMouseEnter?: (e: MouseEvent<T>) => void;
    onMouseLeave?: (e: MouseEvent<T>) => void;
    ref?: Ref<T>;
    [key: string]: any;
  };
  type ButtonHTMLAttributes<T> = HTMLAttributes<T> & {
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
  };
  type InputHTMLAttributes<T> = HTMLAttributes<T> & {
    type?: string;
    value?: string | number;
    placeholder?: string;
    disabled?: boolean;
    readOnly?: boolean;
    autoComplete?: string;
    autoFocus?: boolean;
  };
  type TextareaHTMLAttributes<T> = HTMLAttributes<T> & {
    value?: string;
    placeholder?: string;
    disabled?: boolean;
    rows?: number;
  };
  type SelectHTMLAttributes<T> = HTMLAttributes<T> & {
    value?: string;
    disabled?: boolean;
    multiple?: boolean;
  };
  type CSSProperties = Record<string, string | number>;
  type EventHandler<E = SyntheticEvent> = (event: E) => void;
  type MouseEventHandler<T = Element> = EventHandler<MouseEvent<T>>;
  type KeyboardEventHandler<T = Element> = EventHandler<KeyboardEvent<T>>;
  type ChangeEventHandler<T = Element> = EventHandler<ChangeEvent<T>>;
  type FocusEventHandler<T = Element> = EventHandler<FocusEvent<T>>;
  type FormEventHandler<T = Element> = EventHandler<FormEvent<T>>;
  type ClipboardEventHandler<T = Element> = EventHandler<SyntheticEvent<T>>;
  type DragEventHandler<T = Element> = EventHandler<SyntheticEvent<T>>;
  type TouchEventHandler<T = Element> = EventHandler<SyntheticEvent<T>>;
  type PointerEventHandler<T = Element> = EventHandler<SyntheticEvent<T>>;
  type TransitionEventHandler<T = Element> = EventHandler<SyntheticEvent<T>>;
  type AnimationEventHandler<T = Element> = EventHandler<SyntheticEvent<T>>;
  type FC<P = {}> = (props: P) => ReactNode;
  type Context<T> = { Provider: ComponentType<{ value: T }>; Consumer: ComponentType<any> };
  function createElement(type: any, props?: any, ...children: any[]): ReactElement;
  function createContext<T>(defaultValue: T): Context<T>;
  function use<T>(context: Context<T>): T;
  function useState<T>(initial: T | (() => T)): [T, (v: T | ((prev: T) => T)) => void];
  function useRef<T>(initial: T): RefObject<T>;
  function useCallback<T extends (...args: any[]) => any>(fn: T, deps: any[]): T;
  function useEffect(fn: () => void | (() => void), deps?: any[]): void;
  function useMemo<T>(fn: () => T, deps: any[]): T;
  function useId(): string;
  function forwardRef<T, P = {}>(
    render: (props: P, ref: Ref<T>) => ReactNode
  ): (props: P & { ref?: Ref<T> }) => ReactNode;
}

declare namespace JSX {
  interface Element extends React.ReactElement {}
  interface IntrinsicElements {
    [elemName: string]: any;
  }
}
`;

const AMBIENT_CVA = `
declare module "class-variance-authority" {
  export function cva(base: string | string[], config?: any): (...args: any[]) => string;
  export type VariantProps<T extends (...args: any[]) => any> = any;
}
`;

const AMBIENT_REACT_MODULE = `
declare module "react" {
  export = React;
  export as namespace React;
}

declare module "react/jsx-runtime" {
  export function jsx(type: any, props: any, key?: any): React.ReactElement;
  export function jsxs(type: any, props: any, key?: any): React.ReactElement;
  export const Fragment: symbol;
}

declare module "react/jsx-dev-runtime" {
  export function jsxDEV(type: any, props: any, key?: any): React.ReactElement;
  export const Fragment: symbol;
}
`;

const AMBIENT_CN = `
declare function cn(...inputs: any[]): string;

declare module "../../lib/utils" {
  export function cn(...inputs: any[]): string;
}
`;

// ─── validateGeneratedCode ─────────────────────────────────────

export async function validateGeneratedCode(
	code: string,
	_component: ParsedComponent,
): Promise<ValidationResult> {
	// Empty code is trivially valid — nothing to parse
	if (code.trim().length === 0) {
		return { status: "pass", errors: [] };
	}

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
	const parseDiags = (sourceFile as unknown as { parseDiagnostics?: ts.Diagnostic[] })
		.parseDiagnostics;
	if (parseDiags && parseDiags.length > 0) {
		for (const diag of parseDiags) {
			const pos = diag.start != null ? sourceFile.getLineAndCharacterOfPosition(diag.start) : null;
			errors.push({
				message: ts.flattenDiagnosticMessageText(diag.messageText, "\n"),
				line: pos ? pos.line + 1 : undefined,
				column: pos ? pos.character + 1 : undefined,
			});
		}
		return { status: "fail", errors };
	}

	// Phase 2: Typecheck via in-memory program
	const ambientCode = [AMBIENT_REACT, AMBIENT_CVA, AMBIENT_REACT_MODULE, AMBIENT_CN].join("\n");

	const utilsModule = `export function cn(...inputs: any[]): string { return ""; }`;

	// Place generated file at a depth where ../../lib/utils resolves correctly
	const files: Record<string, string> = {
		"/ambient.d.ts": ambientCode,
		"/src/components/generated/generated.tsx": code,
		"/src/lib/utils.ts": utilsModule,
	};

	const compilerOptions: ts.CompilerOptions = {
		strict: true,
		noEmit: true,
		jsx: ts.JsxEmit.ReactJSX,
		jsxImportSource: "react",
		target: ts.ScriptTarget.Latest,
		module: ts.ModuleKind.ESNext,
		moduleResolution: ts.ModuleResolutionKind.Bundler,
		esModuleInterop: true,
		skipLibCheck: true,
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

	// Override module resolution so relative imports to lib/utils resolve
	host.resolveModuleNames = (moduleNames, containingFile) => {
		return moduleNames.map((name) => {
			// Handle ../../lib/utils, ../lib/utils, ./lib/utils etc.
			if (name.includes("lib/utils")) {
				return {
					resolvedFileName: "/src/lib/utils.ts",
					isExternalLibraryImport: false,
				} as ts.ResolvedModule;
			}
			// Handle class-variance-authority and other declared modules
			if (name === "class-variance-authority") {
				return {
					resolvedFileName: "/ambient.d.ts",
					isExternalLibraryImport: true,
				} as ts.ResolvedModule;
			}
			return undefined as unknown as ts.ResolvedModule;
		});
	};

	const program = ts.createProgram(
		["/ambient.d.ts", "/src/components/generated/generated.tsx"],
		compilerOptions,
		host,
	);

	const generatedFile = program.getSourceFile("/src/components/generated/generated.tsx");
	if (!generatedFile) {
		errors.push({ message: "Failed to create source file for typechecking" });
		return { status: "fail", errors };
	}

	const syntacticDiags = program.getSyntacticDiagnostics(generatedFile);
	const semanticDiags = program.getSemanticDiagnostics(generatedFile);
	const allDiags = [...syntacticDiags, ...semanticDiags];

	for (const diag of allDiags) {
		const pos =
			diag.start != null && diag.file ? diag.file.getLineAndCharacterOfPosition(diag.start) : null;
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

export function extractCode(response: string): string {
	// Match all code blocks: ```lang\n...\n``` or ```\n...\n```
	const fencePattern = /```(?:tsx|typescript|ts|jsx|javascript|js)?\s*\n([\s\S]*?)```/g;
	const blocks: string[] = [];

	let match = fencePattern.exec(response);
	while (match !== null) {
		blocks.push(match[1].trimEnd());
		match = fencePattern.exec(response);
	}

	if (blocks.length === 0) {
		// No fences — return as-is (assume raw code)
		return response;
	}

	// Take the longest block
	let longest = blocks[0];
	for (const block of blocks) {
		if (block.length > longest.length) {
			longest = block;
		}
	}

	return longest;
}

// ─── extractPropsInterface ─────────────────────────────────────

export function extractPropsInterface(code: string, componentName: string): string | null {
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
		if (ts.isTypeAliasDeclaration(statement) && statement.name.text === targetName) {
			return code.slice(statement.getStart(sourceFile), statement.getEnd());
		}

		// Interface: interface ButtonProps { ... }
		if (ts.isInterfaceDeclaration(statement) && statement.name.text === targetName) {
			return code.slice(statement.getStart(sourceFile), statement.getEnd());
		}
	}

	return null;
}
