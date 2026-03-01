#!/usr/bin/env node
/**
 * index.ts — CLI entry point.
 *
 * Parses args via Commander, dispatches to commands.
 * No business logic lives here.
 *
 * Command modules are dynamically imported INSIDE each .action() handler
 * so that `stitch --help` doesn't pay the cost of loading AI SDK, etc.
 * Commander registers commands synchronously (.command/.description/.option),
 * but heavy module code only loads when that specific command is invoked.
 */

import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";

// Build guard — if running from dist/ and key modules are missing, bail early
const __dir = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(__dir, "commands"))) {
  console.error("Build output not found. Run `bun run build` first.");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const pkg = require("../../package.json") as { version: string };

const program = new Command()
  .name("stitch")
  .description("Design engine. Specs in, code out.")
  .version(pkg.version);

// ─── Commands ──────────────────────────────────────────────────
// Each .action() dynamically imports its module on invoke only.

program
  .command("init [name]")
  .description("Scaffold a new Stitch design system")
  .option("-f, --force", "overwrite existing files")
  .option("--no-interactive", "skip interactive prompts, use templates only")
  .action(async (name: string | undefined, opts) => {
    const { initAction } = await import("./commands/init.js");
    await initAction(name, opts);
  });

program
  .command("compile")
  .description("Compile specs into code")
  .option("-t, --target <name>", "single target")
  .option("-c, --component <name>", "single component (enables streaming)")
  .option("-f, --force", "ignore cache + locks")
  .option("-n, --dry-run", "show what would change")
  .option("--concurrency <n>", "max parallel AI requests", "8")
  .option("-v, --verbose", "full component list even for large builds")
  .option("-j, --json", "NDJSON streaming events")
  .option("--no-validate", "skip post-generation typecheck")
  .option("--timeout <seconds>", "per-component AI timeout", "180")
  .action(async (opts) => {
    const { compileAction } = await import("./commands/compile.js");
    await compileAction(opts);
  });

program
  .command("status")
  .description("Show component build status")
  .option("-t, --target <name>", "filter by target")
  .option("-j, --json", "output as JSON")
  .action(async (opts) => {
    const { statusAction } = await import("./commands/status.js");
    await statusAction(opts);
  });

program
  .command("lock [component]")
  .description("Lock a component — skip on recompile")
  .option("-t, --target <name>", "lock for specific target only")
  .option("--artifact <kind>", "lock specific artifact: component | stories")
  .option("-a, --all", "lock all components")
  .action(async (component: string | undefined, opts) => {
    const { lockAction } = await import("./commands/lock.js");
    await lockAction(component, opts);
  });

program
  .command("unlock [component]")
  .description("Unlock a component — include in next compile")
  .option("-t, --target <name>", "unlock for specific target only")
  .option("--artifact <kind>", "unlock specific artifact: component | stories")
  .option("-a, --all", "unlock all components")
  .action(async (component: string | undefined, opts) => {
    const { unlockAction } = await import("./commands/lock.js");
    await unlockAction(component, opts);
  });

program
  .command("rollback <component>")
  .description("Restore previous generation from history")
  .option("-t, --target <name>", "target to rollback", "react")
  .option("-n, --dry-run", "show what would be restored without writing")
  .option("-y, --yes", "skip confirmation prompt")
  .action(async (component: string, opts) => {
    const { rollbackAction } = await import("./commands/rollback.js");
    await rollbackAction(component, opts);
  });

// State has subcommands — register parent, import lazily per subaction
const stateCmd = program.command("state").description("Manage build state");

stateCmd
  .command("export")
  .description("Export state + artifacts to a portable bundle")
  .option("-o, --output <path>", "output file path", "stitch-export.json")
  .option("-c, --component <name>", "export specific component only")
  .action(async (opts) => {
    const { stateExportAction } = await import("./commands/state.js");
    await stateExportAction(opts);
  });

stateCmd
  .command("import <path>")
  .description("Import state + artifacts from an export bundle")
  .option("-c, --component <name>", "import specific component only")
  .option("-f, --force", "overwrite locked components")
  .action(async (path: string, opts) => {
    const { stateImportAction } = await import("./commands/state.js");
    await stateImportAction(path, opts);
  });

program
  .command("validate")
  .description("Validate specs and tokens without compiling")
  .option("-j, --json", "output as JSON")
  .action(async (opts) => {
    const { validateAction } = await import("./commands/validate.js");
    await validateAction(opts);
  });

program
  .command("playground")
  .description("Launch visual spec review workbench")
  .option("-p, --port <number>", "dev server port", "4400")
  .option("--no-open", "don't auto-open browser")
  .action(async (opts) => {
    const { playgroundAction } = await import("./commands/playground.js");
    await playgroundAction(opts);
  });

program.parse();
