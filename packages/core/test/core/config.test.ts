import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadConfig } from "../../src/core/config";

const VALID_CONFIG = `
name: "acme-design-system"
version: "0.1.0"
description: |
  Professional but not sterile.
tokens: specs/tokens/
components: specs/components/
targets:
  react:
    output: dist/react/
    options:
      styling: cva+tailwind
      typescript: strict
`;

const MINIMAL_CONFIG = `
name: "minimal"
version: "1.0.0"
tokens: tokens/
components: components/
targets:
  react:
    output: out/
`;

let tmpDir: string;

beforeEach(() => {
  tmpDir = join(
    import.meta.dir,
    ".tmp",
    `config-test-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  mkdirSync(tmpDir, { recursive: true });
});

afterEach(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

function writeConfig(content: string, dir?: string): void {
  writeFileSync(join(dir ?? tmpDir, "stitch.config.yaml"), content);
}

describe("loadConfig", () => {
  test("loads valid config with all fields", async () => {
    writeConfig(VALID_CONFIG);
    const config = await loadConfig(tmpDir);

    expect(config.name).toBe("acme-design-system");
    expect(config.version).toBe("0.1.0");
    expect(config.description).toContain("Professional");
    expect(config.targets["react"]).toBeDefined();
    expect(config.targets["react"]!.options?.styling).toBe("cva+tailwind");
    expect(config.targets["react"]!.options?.typescript).toBe("strict");
  });

  test("resolves all paths to absolute", async () => {
    writeConfig(VALID_CONFIG);
    const config = await loadConfig(tmpDir);
    const abs = resolve(tmpDir);

    expect(config.tokens).toBe(join(abs, "specs/tokens/"));
    expect(config.components).toBe(join(abs, "specs/components/"));
    expect(config.targets["react"]!.output).toBe(join(abs, "dist/react/"));
  });

  test("sets rootDir to absolute path of root", async () => {
    writeConfig(VALID_CONFIG);
    const config = await loadConfig(tmpDir);

    expect(config.rootDir).toBe(resolve(tmpDir));
  });

  test("description is optional", async () => {
    writeConfig(MINIMAL_CONFIG);
    const config = await loadConfig(tmpDir);

    expect(config.name).toBe("minimal");
    expect(config.description).toBeUndefined();
  });

  test("tokens defaults to stitch/tokens/ when omitted", async () => {
    writeConfig(`
name: "defaults-test"
version: "1.0.0"
targets:
  react:
    output: out/
`);
    const config = await loadConfig(tmpDir);
    const abs = resolve(tmpDir);

    expect(config.tokens).toBe(join(abs, "stitch/tokens/"));
    expect(config.components).toBe(join(abs, "stitch/components/"));
  });

  test("explicit paths override defaults", async () => {
    writeConfig(MINIMAL_CONFIG);
    const config = await loadConfig(tmpDir);
    const abs = resolve(tmpDir);

    expect(config.tokens).toBe(join(abs, "tokens/"));
    expect(config.components).toBe(join(abs, "components/"));
  });

  test("throws S004 when config file missing", async () => {
    try {
      await loadConfig(tmpDir);
      expect(true).toBe(false); // should not reach
    } catch (e) {
      const err = e as { code: string; suggestion?: string };
      expect(err.code).toBe("S004");
      expect(err.suggestion).toContain("Create stitch.config.yaml");
    }
  });

  test("throws S004 on invalid YAML syntax", async () => {
    writeConfig("name: [\ninvalid yaml{{{\n  broken:");

    try {
      await loadConfig(tmpDir);
      expect(true).toBe(false);
    } catch (e) {
      const err = e as { code: string };
      expect(err.code).toBe("S004");
    }
  });

  test("throws S001 when required fields missing", async () => {
    writeConfig(`
name: "test"
version: "1.0.0"
`);
    try {
      await loadConfig(tmpDir);
      expect(true).toBe(false);
    } catch (e) {
      const err = e as { code: string; message: string };
      expect(err.code).toBe("S001");
      expect(err.message).toMatch(/tokens|components|targets/i);
    }
  });

  test("throws S001 on invalid target config", async () => {
    writeConfig(`
name: "test"
version: "1.0.0"
tokens: t/
components: c/
targets:
  react:
    notAField: true
`);
    try {
      await loadConfig(tmpDir);
      expect(true).toBe(false);
    } catch (e) {
      const err = e as { code: string };
      expect(err.code).toBe("S001");
    }
  });

  test("throws S001 when targets is empty object", async () => {
    writeConfig(`
name: "test"
version: "1.0.0"
tokens: t/
components: c/
targets: {}
`);
    try {
      await loadConfig(tmpDir);
      expect(true).toBe(false);
    } catch (e) {
      const err = e as { code: string };
      expect(err.code).toBe("S001");
    }
  });

  test("parses ai config block", async () => {
    writeConfig(`
name: "test"
version: "1.0.0"
tokens: t/
components: c/
targets:
  react:
    output: out/
ai:
  provider: vertex
  model: claude-sonnet-4-6
  region: us-central1
  project: my-project
`);
    const config = await loadConfig(tmpDir);

    expect(config.ai).toBeDefined();
    expect(config.ai?.provider).toBe("vertex");
    expect(config.ai?.model).toBe("claude-sonnet-4-6");
    expect(config.ai?.region).toBe("us-central1");
    expect(config.ai?.project).toBe("my-project");
  });

  test("ai config is optional", async () => {
    writeConfig(MINIMAL_CONFIG);
    const config = await loadConfig(tmpDir);

    expect(config.ai).toBeUndefined();
  });

  test("throws S001 on invalid ai provider", async () => {
    writeConfig(`
name: "test"
version: "1.0.0"
tokens: t/
components: c/
targets:
  react:
    output: out/
ai:
  provider: openai
  model: gpt-4
`);
    try {
      await loadConfig(tmpDir);
      expect(true).toBe(false);
    } catch (e) {
      const err = e as { code: string };
      expect(err.code).toBe("S001");
    }
  });

  test("resolves package field to absolute path", async () => {
    writeConfig(`
name: "test"
version: "1.0.0"
tokens: t/
components: c/
targets:
  react:
    output: packages/hydrogen/src
    package: packages/hydrogen
`);
    const config = await loadConfig(tmpDir);
    const abs = resolve(tmpDir);

    expect(config.targets["react"]!.output).toBe(
      join(abs, "packages/hydrogen/src"),
    );
    expect(config.targets["react"]!.package).toBe(
      join(abs, "packages/hydrogen"),
    );
  });

  test("resolves packageName from config", async () => {
    writeConfig(`
name: "test"
version: "1.0.0"
tokens: t/
components: c/
targets:
  react:
    output: out/
    packageName: my-custom-name
`);
    const config = await loadConfig(tmpDir);
    expect(config.targets["react"]!.packageName).toBe("my-custom-name");
  });

  test("package field is optional", async () => {
    writeConfig(MINIMAL_CONFIG);
    const config = await loadConfig(tmpDir);
    expect(config.targets["react"]!.package).toBeUndefined();
  });

  test("throws S001 when version format invalid", async () => {
    writeConfig(`
name: "test"
version: "not-semver"
tokens: t/
components: c/
targets:
  react:
    output: out/
`);
    try {
      await loadConfig(tmpDir);
      expect(true).toBe(false);
    } catch (e) {
      const err = e as { code: string };
      expect(err.code).toBe("S001");
    }
  });
});
