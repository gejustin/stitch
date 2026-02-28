/**
 * exit-codes.ts — Shared CLI exit codes.
 *
 * All commands import from here instead of ad-hoc constants.
 */

export const ExitCode = {
  SUCCESS: 0,
  ERROR: 1,
  SPEC_ERROR: 2,
  CONFIG_ERROR: 3,
  SIGINT: 130,
} as const;

export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];
