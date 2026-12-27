export type { LineType, ParsedLine, ParseResult } from './parser/core';
export { evalMath, formatResult } from './parser/core';

import { SECTION_RE, VAR_ASSIGN_RE, evalMath, formatResult, ParsedLine, ParseResult } from './parser/core';
import { parseTimerLine } from './parser/timer';
import { parseDateMath } from './parser/dateMath';
import { parseUnitConversion } from './parser/units';
import { parseCurrency } from './parser/currency';
export { loadExchangeRates } from './parser/currency';
import { parseNaturalLanguage } from './parser/naturalLang';
import { parseRunningTotal } from './parser/totals';

const LIST_TRIGGER_RE = /^list(?::\s*(.+))?$/i;

function parseLine(raw: string, vars: Record<string, number>, results: number[]): ParsedLine {
  const trimmed = raw.trim();

  if (SECTION_RE.test(trimmed)) return { raw, type: 'section' };

  const timer = parseTimerLine(trimmed);
  if (timer) return { raw, type: 'timer', timerSeconds: timer.seconds, timerLabel: timer.label };

  try {
    const dr = parseDateMath(trimmed);
    if (dr !== null) {
      if (dr.numeric !== undefined) results.push(dr.numeric);
      return { raw, type: 'date', result: dr.result };
    }
  } catch { /* not date math */ }

  try {
    const fx = parseCurrency(trimmed);
    if (fx !== null) {
      results.push(fx.result);
      return { raw, type: 'math', result: formatResult(fx.result), resultUnit: fx.label };
    }
  } catch { /* not a currency conversion */ }

  try {
    const uc = parseUnitConversion(trimmed);
    if (uc !== null) {
      results.push(uc.result);
      return { raw, type: 'math', result: formatResult(uc.result), resultUnit: uc.label };
    }
  } catch { /* not a unit conversion */ }

  try {
    const rt = parseRunningTotal(trimmed, results);
    if (rt !== null) {
      results.push(rt);
      return { raw, type: 'math', result: formatResult(rt) };
    }
  } catch { /* not a running total */ }

  const assignMatch = trimmed.match(VAR_ASSIGN_RE);
  if (assignMatch) {
    const [, name, expr] = assignMatch;
    try {
      const val = evalMath(expr, vars);
      vars[name] = val;
      results.push(val);
      return { raw, type: 'var-assign', varName: name, result: formatResult(val) };
    } catch {
      return { raw, type: 'math-error', result: '?' };
    }
  }

  for (const pat of [/^(.+?)\s*=\s*$/, /^=\s*(.+)$/]) {
    const m = trimmed.match(pat);
    if (m) {
      try {
        const val = evalMath(m[1], vars);
        results.push(val);
        return { raw, type: 'math', result: formatResult(val) };
      } catch {
        return { raw, type: 'math-error', result: '?' };
      }
    }
  }

  try {
    const nl = parseNaturalLanguage(trimmed, vars);
    if (nl !== null) {
      results.push(nl);
      return { raw, type: 'math', result: formatResult(nl) };
    }
  } catch { /* not natural language */ }

  const autoMathRe = /^[\d\s\+\-\*\/\.\(\),\^x×÷%]+$/;
  const hasKnownVar = Object.keys(vars).some(v => new RegExp(`\\b${v}\\b`).test(trimmed));
  const looksLikeMath = autoMathRe.test(trimmed) && trimmed.length > 1 && /\d/.test(trimmed) && /[\+\-\*\/\^x×÷]/.test(trimmed);

  if (looksLikeMath || hasKnownVar) {
    try {
      const val = evalMath(trimmed, vars);
      results.push(val);
      return { raw, type: 'math', result: formatResult(val) };
    } catch { /* fall through */ }
  }

  return { raw, type: 'text' };
}

export function parseContent(content: string): ParseResult {
  const rawLines = content.split('\n');
  const listMatch = rawLines[0]?.trim().match(LIST_TRIGGER_RE);

  if (listMatch) {
    return {
      lines: rawLines.map((raw, i) => {
        if (i === 0) return { raw, type: 'list-header' };
        const trimmed = raw.trim();
        if (trimmed === '') return { raw, type: 'text' };
        if (trimmed.startsWith('//')) return { raw, type: 'list-comment' };
        if (SECTION_RE.test(trimmed)) return { raw, type: 'section' };
        return { raw, type: 'list-item', checked: /\s\/x\s*$/i.test(raw) };
      }),
      listMode: true,
      listTitle: listMatch[1]?.trim(),
    };
  }

  const vars: Record<string, number> = {};
  const results: number[] = [];
  return { lines: rawLines.map(line => parseLine(line, vars, results)), listMode: false };
}
