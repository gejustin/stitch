import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { parse as parseYaml } from "yaml";
import type {
  AIConfig,
  ErrorSeverity,
  StitchConfig,
  StitchError,
  StitchErrorCode,
  TargetConfig,
} from "../types.js";

const require = createRequire(import.meta.url);
const configSchema = require("../../schemas/config.schema.json");

const CONFIG_FILENAME = "stitch.config.yaml";

function makeError(
  code: StitchErrorCode,
  severity: ErrorSeverity,
  message: string,
  opts?: {
    suggestion?: string | undefined;
    sourcePath?: string | undefined;
    line?: number | undefined;
  },
): StitchError {
  const error: StitchError = { code, severity, message };
  if (opts?.sourcePath !== undefined) error.sourcePath = opts.sourcePath;
  if (opts?.line !== undefined) error.line = opts.line;
  if (opts?.suggestion !== undefined) error.suggestion = opts.suggestion;
  return error;
}

export async function loadConfig(root: string): Promise<StitchConfig> {
  const absRoot = resolve(root);
  const configPath = join(absRoot, CONFIG_FILENAME);

  // 1. Check file exists
  if (!existsSync(configPath)) {
    throw makeError("S004", "fatal", `Config file not found: ${configPath}`, {
      suggestion: "Create stitch.config.yaml in your project root",
    });
  }

  // 2. Read + parse YAML
  const raw = readFileSync(configPath, "utf-8");
  let parsed: unknown;
  try {
    parsed = parseYaml(raw);
  } catch (err) {
    const yamlErr = err as { message?: string; linePos?: [{ line: number }] };
    const line = yamlErr.linePos?.[0]?.line;
    throw makeError(
      "S004",
      "fatal",
      `Invalid YAML in ${configPath}${line ? ` at line ${line}` : ""}: ${yamlErr.message ?? "parse error"}`,
      { sourcePath: configPath, line },
    );
  }

  // 3. Validate against schema
  const ajv = new Ajv2020({ allErrors: true });
  const validate = ajv.compile(configSchema);
  if (!validate(parsed)) {
    const errors = validate.errors ?? [];
    const details = errors
      .map((e) => `${e.instancePath || "/"}: ${e.message}`)
      .join("; ");
    throw makeError(
      "S001",
      "fatal",
      `Config schema validation failed: ${details}`,
      {
        sourcePath: configPath,
      },
    );
  }

  const data = parsed as {
    name: string;
    version: string;
    description?: string;
    tokens?: string;
    components?: string;
    targets: Record<
      string,
      { output: string; options?: Record<string, string> }
    >;
    prompt?: string;
    ai?: AIConfig;
  };

  // 4. Resolve paths + build typed config (default: stitch/tokens/, stitch/components/)
  const config: StitchConfig = {
    name: data.name,
    version: data.version,
    description: data.description,
    tokens: join(absRoot, data.tokens ?? "stitch/tokens/"),
    components: join(absRoot, data.components ?? "stitch/components/"),
    targets: Object.fromEntries(
      Object.entries(data.targets).map(([name, target]) => {
        const tc: TargetConfig = { output: join(absRoot, target.output) };
        if (target.options) {
          tc.options =
            target.options as StitchConfig["targets"][string]["options"];
        }
        return [name, tc];
      }),
    ),
    ai: data.ai,
    rootDir: absRoot,
  };
  if (data.prompt) {
    config.prompt = join(absRoot, data.prompt);
  }

  return config;
}
