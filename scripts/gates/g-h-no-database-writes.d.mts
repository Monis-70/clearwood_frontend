// Types for gate G-H (g-h-no-database-writes.mjs), so its test is typechecked.
import type { Gate, Pattern } from './lib.mjs';

export const PATTERNS: Pattern[];
export function databaseWrites(file: string, text: string): string[];
export const gate: Gate;
