// Shared types, constants, and core eval used by all parser modules

export const SECTION_RE = /^#{1,3}\s+.+/;
export const VAR_ASSIGN_RE = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/;
const VAR_NAME_RE = /\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g;

export type LineType =
  | 'text' | 'math' | 'math-error' | 'timer' | 'section'
  | 'var-assign' | 'date' | 'list-header' | 'list-item' | 'list-comment';

export interface ParsedLine {
  raw: string;
  type: LineType;
  result?: string;
  resultUnit?: string;
  varName?: string;
  timerSeconds?: number;
  timerLabel?: string;
  checked?: boolean;
}

export interface ParseResult {
  lines: ParsedLine[];
  listMode: boolean;
  listTitle?: string;
}

export function substituteVars(expr: string, vars: Record<string, number>): string {
  return expr.replace(VAR_NAME_RE, (match) => {
    if (match === 'x') return '*';
    return vars[match] !== undefined ? String(vars[match]) : match;
  });
}

export function evalMath(expr: string, vars: Record<string, number> = {}): number {
  let cleaned = substituteVars(expr, vars);
  cleaned = cleaned
    .replace(/\^/g, '**')
    .replace(/(\d)\s*%(?!\s*\d)/g, '$1/100')
    .replace(/(\d)\s*%\s*of\s*/gi, '$1/100*')
    .replace(/\bx\b/gi, '*')
    .replace(/÷/g, '/')
    .replace(/×/g, '*')
    .replace(/,/g, '')
    .trim();
  if (!/^[\d\s\+\-\*\/\.\(\)\%\*]+$/.test(cleaned)) throw new Error('unsupported');
  // eslint-disable-next-line no-new-func
  const result = new Function(`"use strict"; return (${cleaned})`)();
  if (typeof result !== 'number' || !isFinite(result)) throw new Error('invalid');
  return result;
}

export function formatResult(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString();
  return parseFloat(n.toPrecision(6)).toLocaleString(undefined, { maximumFractionDigits: 6 });
}
