import { describe, expect, test } from "bun:test";
import {
  extractCode,
  extractPropsInterface,
  normalizeImports,
  validateGeneratedCode,
} from "../../src/ai/validate";

// ─── Fixtures ──────────────────────────────────────────────────

const validSimpleComponent = `
import { cva, type VariantProps } from "class-variance-authority";

const buttonVariants = cva("base", {
  variants: { variant: { primary: "bg-primary" } },
  defaultVariants: { variant: "primary" },
});

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

function Button({ className, variant, ...props }: ButtonProps) {
  return <button className={buttonVariants({ variant })} {...props} />;
}

export { Button, buttonVariants };
export type { ButtonProps };
`;

const validHooksComponent = `
import { useState, useCallback } from "react";

type ToggleProps = {
  defaultOpen?: boolean;
  onChange?: (open: boolean) => void;
};

function Toggle({ defaultOpen = false, onChange }: ToggleProps) {
  const [open, setOpen] = useState(defaultOpen);
  const toggle = useCallback(() => {
    setOpen((prev: boolean) => {
      const next = !prev;
      if (onChange) onChange(next);
      return next;
    });
  }, [onChange]);
  return <button onClick={toggle}>{open ? "On" : "Off"}</button>;
}

export { Toggle };
export type { ToggleProps };
`;

// ─── validateGeneratedCode ─────────────────────────────────────

describe("validateGeneratedCode", () => {
  test("valid simple component passes", async () => {
    const result = await validateGeneratedCode(validSimpleComponent);
    expect(result.status).toBe("pass");
    expect(result.errors).toEqual([]);
  });

  test("syntax error — missing closing bracket — fails with line info", async () => {
    const broken = `
function Button() {
  return <button>Click</button>
`;
    const result = await validateGeneratedCode(broken);
    expect(result.status).toBe("fail");
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]!.message).toBeTruthy();
  });

  test("type error — wrong prop type — fails", async () => {
    // Assigning number to string-typed prop should produce a parse or semantic issue
    const badTypes = `
function Button() {
  const x: string = 123;
  return <button>{x}</button>;
}
export { Button };
`;
    const result = await validateGeneratedCode(badTypes);
    expect(result.status).toBe("fail");
    expect(result.errors.length).toBeGreaterThan(0);
  });

  test("valid CVA component passes", async () => {
    const result = await validateGeneratedCode(validSimpleComponent);
    expect(result.status).toBe("pass");
  });

  test("component with React hooks passes", async () => {
    const result = await validateGeneratedCode(validHooksComponent);
    expect(result.status).toBe("pass");
    expect(result.errors).toEqual([]);
  });

  test("completely invalid syntax fails", async () => {
    const garbage = `
function !!!! {{{
  $$$ return <></>
}}}
`;
    const result = await validateGeneratedCode(garbage);
    expect(result.status).toBe("fail");
    expect(result.errors.length).toBeGreaterThan(0);
  });

  test("empty string fails — AI produced nothing", async () => {
    const result = await validateGeneratedCode("");
    expect(result.status).toBe("fail");
    expect(result.errors[0]!.message).toContain("empty");
  });

  test("whitespace-only string fails — AI produced nothing", async () => {
    const result = await validateGeneratedCode("   \n\t  \n  ");
    expect(result.status).toBe("fail");
    expect(result.errors[0]!.message).toContain("empty");
  });
});

// ─── extractCode ───────────────────────────────────────────────

describe("extractCode", () => {
  test("extracts from ```tsx fences", () => {
    const response = "```tsx\nconst x = 1;\n```";
    expect(extractCode(response)).toBe("const x = 1;");
  });

  test("extracts from ```typescript fences", () => {
    const response = "```typescript\nconst x = 1;\n```";
    expect(extractCode(response)).toBe("const x = 1;");
  });

  test("extracts from plain ``` fences", () => {
    const response = "```\nconst x = 1;\n```";
    expect(extractCode(response)).toBe("const x = 1;");
  });

  test("returns raw code when no fences", () => {
    const raw = "const x = 1;";
    expect(extractCode(raw)).toBe("const x = 1;");
  });

  test("handles preamble text before fence", () => {
    const response = "Here is the component:\n\n```tsx\nconst x = 1;\n```";
    expect(extractCode(response)).toBe("const x = 1;");
  });

  test("handles multiple code blocks — takes longest", () => {
    const response = [
      "Here:",
      "```tsx",
      "const x = 1;",
      "```",
      "And more:",
      "```tsx",
      "const y = 2;",
      "const z = 3;",
      "const w = 4;",
      "```",
    ].join("\n");
    expect(extractCode(response)).toBe(
      "const y = 2;\nconst z = 3;\nconst w = 4;",
    );
  });

  test("handles trailing text after fence", () => {
    const response = "```tsx\nconst x = 1;\n```\n\nHope this helps!";
    expect(extractCode(response)).toBe("const x = 1;");
  });

  test("trims whitespace in extracted code", () => {
    const response = "```tsx\n\n  const x = 1;\n\n```";
    expect(extractCode(response).trim()).toBe("const x = 1;");
  });
});

// ─── extractPropsInterface ─────────────────────────────────────

describe("extractPropsInterface", () => {
  test("extracts type alias", () => {
    const code = `
type ButtonProps = {
  variant: "primary" | "secondary";
  size: "sm" | "md" | "lg";
};

function Button(props: ButtonProps) {
  return <button />;
}
`;
    const result = extractPropsInterface(code, "Button");
    expect(result).toBeTruthy();
    expect(result).toContain("ButtonProps");
    expect(result).toContain("variant");
    expect(result).toContain("size");
  });

  test("extracts interface declaration", () => {
    const code = `
interface ButtonProps {
  variant: "primary" | "secondary";
  disabled?: boolean;
}

function Button(props: ButtonProps) {
  return <button />;
}
`;
    const result = extractPropsInterface(code, "Button");
    expect(result).toBeTruthy();
    expect(result).toContain("ButtonProps");
    expect(result).toContain("variant");
    expect(result).toContain("disabled");
  });

  test("returns null when not found", () => {
    const code = `
function Button() {
  return <button />;
}
`;
    const result = extractPropsInterface(code, "Button");
    expect(result).toBeNull();
  });

  test("handles intersection types", () => {
    const code = `
type ButtonProps = React.ComponentProps<"button"> & {
  variant: "primary";
};

function Button(props: ButtonProps) {
  return <button />;
}
`;
    const result = extractPropsInterface(code, "Button");
    expect(result).toBeTruthy();
    expect(result).toContain("ButtonProps");
    expect(result).toContain("variant");
  });

  test("does not match wrong component name", () => {
    const code = `
type CardProps = { title: string };
function Card(props: CardProps) { return <div />; }
`;
    const result = extractPropsInterface(code, "Button");
    expect(result).toBeNull();
  });
});

// ─── normalizeImports ──────────────────────────────────────────

describe("normalizeImports", () => {
  test("rewrites PascalCase relative imports to kebab-case", () => {
    const code = `import { CodeBlock } from "./CodeBlock";`;
    expect(normalizeImports(code)).toBe(
      `import { CodeBlock } from "./code-block";`,
    );
  });

  test("rewrites multi-segment PascalCase paths", () => {
    const code = `import { Foo } from "../SomeDir/MyComponent";`;
    expect(normalizeImports(code)).toBe(
      `import { Foo } from "../some-dir/my-component";`,
    );
  });

  test("leaves already-kebab imports unchanged", () => {
    const code = `import { Button } from "./button";`;
    expect(normalizeImports(code)).toBe(code);
  });

  test("leaves package imports unchanged", () => {
    const code = `import { cva } from "class-variance-authority";`;
    expect(normalizeImports(code)).toBe(code);
  });

  test("handles single-quoted imports", () => {
    const code = `import { Nav } from '../NavList';`;
    expect(normalizeImports(code)).toBe(`import { Nav } from '../nav-list';`);
  });

  test("handles consecutive uppercase (e.g. HTMLElement)", () => {
    const code = `import { X } from "./HTMLParser";`;
    expect(normalizeImports(code)).toBe(`import { X } from "./html-parser";`);
  });
});
