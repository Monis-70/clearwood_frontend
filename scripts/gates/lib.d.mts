// Types for the plain-ESM gate helpers (lib.mjs), so typed tests can import them.
export interface Pattern {
  pattern: RegExp;
  why: string;
}
export interface Gate {
  id: string;
  title: string;
  check(files: string[]): { scanned: number; findings: string[] };
}
export const ROOT: string;
export const VENDORED: string;
export function repoFiles(): string[];
export function read(file: string): string;
export function isTestFile(file: string): boolean;
export function isCode(file: string): boolean;
export function isCommentLine(line: string): boolean;
export function scan(
  file: string,
  patterns: Pattern[],
  options?: { skipComments?: boolean },
): string[];
