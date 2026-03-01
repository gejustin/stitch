import { describe, expect, test } from "bun:test";
import type {
  BuildState,
  CacheKeyInputs,
  ComponentStatus,
  CompositeToken,
  DefaultsDef,
  EngineEvent,
  ErrorSeverity,
  ParsedComponent,
  PropDef,
  StitchConfig,
  StitchErrorCode,
  TokenFile,
  TokenValue,
} from "../src/types";

describe("types", () => {
  test("ParsedComponent satisfies shape", () => {
    const component: ParsedComponent = {
      name: "Button",
      description: "A button",
      tokens: { uses: ["colors.primary"] },
      specHash: "abc123",
      sourcePath: "/path/to/button.yaml",
    };
    expect(component.name).toBe("Button");
  });

  test("ParsedComponent with all optional fields", () => {
    const component: ParsedComponent = {
      name: "Combobox",
      description: "A combobox",
      tokens: { uses: ["colors.primary"] },
      variants: { default: "Standard", multi: "Multiple selection" },
      sizes: { sm: "Small", md: "Medium" },
      behavior: ["Type to filter"],
      slots: {
        children: { required: true, description: "Content" },
        icon: { position: "leading", description: "Icon" },
      },
      composition: {
        structure: "Root wraps everything",
        components: { uses: ["Input", "Tag"] },
        state: {
          open: {
            type: "boolean",
            initial: false,
            description: "Dropdown visible",
          },
        },
      },
      accessibility: {
        "touch-target": "44x44",
        contrast: "4.5:1",
        keyboard: { "Enter/Space": "Select", Tab: "Exit" },
        pattern: "Combobox",
        aria: "role=combobox",
      },
      defaults: { variant: "default", size: "md" },
      props: {
        onSelect: {
          type: "(value: string) => void",
          description: "Selection callback",
        },
        placeholder: {
          type: "string",
          default: "Search...",
          description: "Placeholder text",
        },
      },
      specHash: "def456",
      sourcePath: "/path/to/combobox.yaml",
    };
    expect(component.composition?.components.uses).toEqual(["Input", "Tag"]);
    expect(component.defaults?.variant).toBe("default");
    expect(component.defaults?.size).toBe("md");
    expect(component.props?.["onSelect"]?.type).toBe("(value: string) => void");
    expect(component.props?.["placeholder"]?.default).toBe("Search...");
    expect(component.accessibility?.pattern).toBe("Combobox");
    expect(component.accessibility?.keyboard?.["Enter/Space"]).toBe("Select");
  });

  test("DefaultsDef shape", () => {
    const defaults: DefaultsDef = { variant: "primary", size: "md" };
    expect(defaults.variant).toBe("primary");
    expect(defaults.size).toBe("md");
  });

  test("PropDef shape", () => {
    const prop: PropDef = {
      type: "boolean",
      description: "Loading state",
      default: false,
      required: false,
    };
    expect(prop.type).toBe("boolean");
    expect(prop.default).toBe(false);
  });

  test("TokenFile with primitive and semantic", () => {
    const tokens: TokenFile = {
      category: "colors",
      primitive: { "blue-500": "#3b82f6" },
      semantic: { primary: "{colors.primitive.blue-500}" },
      sourcePath: "/tokens/colors.yaml",
    };
    expect(tokens.category).toBe("colors");
  });

  test("CompositeToken for typography", () => {
    const token: CompositeToken = {
      family: "Inter",
      size: "2.5rem",
      weight: 700,
      "line-height": 1.1,
      "letter-spacing": "-0.02em",
    };
    expect(token.weight).toBe(700);
  });

  test("TokenValue union accepts all types", () => {
    const str: TokenValue = "#3b82f6";
    const num: TokenValue = 16;
    const composite: TokenValue = { family: "Inter", size: "1rem" };
    expect(str).toBe("#3b82f6");
    expect(num).toBe(16);
    expect((composite as CompositeToken).family).toBe("Inter");
  });

  test("ComponentStatus discriminated union", () => {
    const statuses: ComponentStatus[] = [
      "succeeded",
      "failed",
      "cached",
      "locked",
      "skipped",
    ];
    expect(statuses).toHaveLength(5);
  });

  test("StitchErrorCode covers all categories", () => {
    const codes: StitchErrorCode[] = [
      "S001",
      "S002",
      "S003",
      "S004",
      "V001",
      "V002",
      "V003",
      "A001",
      "A002",
      "A003",
      "A004",
      "X001",
      "X002",
      "X003",
      "X004",
      "X005",
    ];
    expect(codes).toHaveLength(16);
  });

  test("EngineEvent discriminated union narrows", () => {
    const event: EngineEvent = {
      type: "build:start",
      components: 5,
      targets: ["react"],
    };
    if (event.type === "build:start") {
      expect(event.components).toBe(5);
    }

    const done: EngineEvent = {
      type: "component:done",
      component: "Button",
      target: "react",
      result: {
        component: "Button",
        target: "react",
        status: "succeeded",
      },
    };
    if (done.type === "component:done") {
      expect(done.result.status).toBe("succeeded");
    }
  });

  test("BuildState v2 shape", () => {
    const state: BuildState = {
      version: 2,
      lastCompile: "2026-02-27T00:00:00Z",
      components: {
        Button: {
          specHash: "abc",
          targets: {
            react: {
              artifacts: {
                component: {
                  hash: "def",
                  locked: true,
                  lockedAt: "2026-02-27T00:00:00Z",
                },
                stories: { hash: "ghi", locked: false },
              },
              cacheKey: "jkl",
              history: [],
              compiledAt: "2026-02-27T00:00:00Z",
            },
          },
        },
      },
    };
    expect(state.version).toBe(2);
    expect(
      state.components["Button"]!.targets["react"]!.artifacts.component.locked,
    ).toBe(true);
  });

  test("CacheKeyInputs shape", () => {
    const inputs: CacheKeyInputs = {
      specHash: "a",
      tokensHash: "b",
      promptHash: "c",
      modelId: "claude-sonnet-4-6",
      configHash: "d",
      depHashes: ["e", "f"],
    };
    expect(inputs.depHashes).toHaveLength(2);
  });

  test("ErrorSeverity values", () => {
    const severities: ErrorSeverity[] = [
      "fatal",
      "component",
      "target",
      "warning",
    ];
    expect(severities).toHaveLength(4);
  });

  test("StitchConfig shape", () => {
    const config: StitchConfig = {
      name: "acme-ds",
      version: "0.1.0",
      description: "A design system",
      tokens: "specs/tokens/",
      components: "specs/components/",
      targets: {
        react: {
          output: "dist/react/",
          options: { styling: "cva+tailwind", typescript: "strict" },
        },
      },
      rootDir: "/project",
    };
    expect(config.targets["react"]!.options?.styling).toBe("cva+tailwind");
  });
});
