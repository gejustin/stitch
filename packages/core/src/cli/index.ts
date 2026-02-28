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

import { Command } from "commander";

const program = new Command()
  .name("stitch")
  .description("Design engine. Specs in, code out.")
  .version("0.1.0");

// ─── Commands ──────────────────────────────────────────────────
// Each .action() dynamically imports its module on invoke only.

program
  .command("init [name]")
  .description("Scaffold a new Stitch design system")
  .option("--force", "overwrite existing files")
  .option("--no-interactive", "skip interactive prompts, use templates only")
  .action(async (name: string | undefined, opts) => {
    const { initAction } = await import("./commands/init.js");
    await initAction(name, opts);
  });

program
  .command("compile")
  .description("Compile specs into code")
  .option("--target <name>", "single target")
  .option("--component <name>", "single component (enables streaming)")
  .option("--force", "ignore cache + locks")
  .option("--dry-run", "show what would change")
  .option("--concurrency <n>", "max parallel AI requests", "8")
  .option("--verbose", "full component list even for large builds")
  .option("--json", "NDJSON streaming events")
  .option("--no-validate", "skip post-generation typecheck")
  .option("--timeout <seconds>", "per-component AI timeout", "180")
  .action(async (opts) => {
    const { compileAction } = await import("./commands/compile.js");
    await compileAction(opts);
  });

program
  .command("status")
  .description("Show component build status")
  .option("--target <name>", "filter by target")
  .option("--json", "output as JSON")
  .action(async (opts) => {
    const { statusAction } = await import("./commands/status.js");
    await statusAction(opts);
  });

program
  .command("lock <component>")
  .description("Lock a component — skip on recompile")
  .option("--target <name>", "lock for specific target only")
  .option("--artifact <kind>", "lock specific artifact: component | stories")
  .option("--all", "lock all targets")
  .action(async (component: string, opts) => {
    const { lockAction } = await import("./commands/lock.js");
    await lockAction(component, opts);
  });

program
  .command("unlock <component>")
  .description("Unlock a component — include in next compile")
  .option("--target <name>", "unlock for specific target only")
  .option("--artifact <kind>", "unlock specific artifact: component | stories")
  .option("--all", "unlock all targets")
  .action(async (component: string, opts) => {
    const { unlockAction } = await import("./commands/lock.js");
    await unlockAction(component, opts);
  });

program
  .command("rollback <component>")
  .description("Restore previous generation from history")
  .option("--target <name>", "target to rollback", "react")
  .option("--dry-run", "show what would be restored without writing")
  .action(async (component: string, opts) => {
    const { rollbackAction } = await import("./commands/rollback.js");
    await rollbackAction(component, opts);
  });

// State has subcommands — register parent, import lazily per subaction
const stateCmd = program.command("state").description("Manage build state");

stateCmd
  .command("export")
  .description("Export state + artifacts to a portable bundle")
  .option("--output <path>", "output file path", "stitch-export.json")
  .option("--component <name>", "export specific component only")
  .action(async (opts) => {
    const { stateExportAction } = await import("./commands/state.js");
    await stateExportAction(opts);
  });

stateCmd
  .command("import <path>")
  .description("Import state + artifacts from an export bundle")
  .option("--component <name>", "import specific component only")
  .option("--force", "overwrite locked components")
  .action(async (path: string, opts) => {
    const { stateImportAction } = await import("./commands/state.js");
    await stateImportAction(path, opts);
  });

program
  .command("validate")
  .description("Validate specs and tokens without compiling")
  .option("--json", "output as JSON")
  .action(async (opts) => {
    const { validateAction } = await import("./commands/validate.js");
    await validateAction(opts);
  });

program.parse();
