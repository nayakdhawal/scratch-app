export function parseNaturalLanguage(line: string, vars: Record<string, number>): number | null {
  const s = line.trim().toLowerCase();

  const num = (tok: string): number => {
    const t = tok.replace(/,/g, '').trim();
    if (vars[t] !== undefined) return vars[t];
    const n = parseFloat(t);
    if (!isNaN(n)) return n;
    throw new Error('not a number');
  };

  let m = s.match(/^([\d,\.]+)\s*%\s*of\s+([\w,\.]+)$/);
  if (m) return num(m[1]) / 100 * num(m[2]);

  m = s.match(/^what\s+is\s+([\d,\.]+)\s*%\s*of\s+([\w,\.]+)\??$/);
  if (m) return num(m[1]) / 100 * num(m[2]);

  m = s.match(/^(?:split|divide)\s+([\w,\.]+)\s+(?:by|between|among)\s+([\w,\.]+)$/);
  if (m) return num(m[1]) / num(m[2]);

  m = s.match(/^([\w,\.]+)\s+(?:split|divided)\s+(?:by\s+)?([\w,\.]+)(?:\s+ways?)?$/);
  if (m) return num(m[1]) / num(m[2]);

  m = s.match(/^(double|twice)\s+([\w,\.]+)$/);
  if (m) return num(m[2]) * 2;

  m = s.match(/^triple\s+([\w,\.]+)$/);
  if (m) return num(m[1]) * 3;

  m = s.match(/^half\s+(?:of\s+)?([\w,\.]+)$/);
  if (m) return num(m[1]) / 2;

  m = s.match(/^quarter\s+(?:of\s+)?([\w,\.]+)$/);
  if (m) return num(m[1]) / 4;

  m = s.match(/^([\w,\.]+)\s+times\s+([\w,\.]+)$/);
  if (m) return num(m[1]) * num(m[2]);

  m = s.match(/^([\w,\.]+)\s+plus\s+([\w,\.]+)$/);
  if (m) return num(m[1]) + num(m[2]);

  m = s.match(/^([\w,\.]+)\s+minus\s+([\w,\.]+)$/);
  if (m) return num(m[1]) - num(m[2]);

  m = s.match(/^([\d,\.]+)\s*percent$/);
  if (m) return num(m[1]) / 100;

  m = s.match(/^discount\s+([\w,\.]+)\s+by\s+([\d,\.]+)\s*%$/);
  if (m) { const base = num(m[1]); return base - base * num(m[2]) / 100; }

  m = s.match(/^(?:increase|raise|add)\s+([\w,\.]+)\s+by\s+([\d,\.]+)\s*%$/);
  if (m) { const base = num(m[1]); return base + base * num(m[2]) / 100; }

  m = s.match(/^add\s+([\d,\.]+)\s*%\s+to\s+([\w,\.]+)$/);
  if (m) { const base = num(m[2]); return base + base * num(m[1]) / 100; }

  m = s.match(/^([\w,\.]+)\s+squared$/);
  if (m) { const v = num(m[1]); return v * v; }

  m = s.match(/^([\w,\.]+)\s+cubed$/);
  if (m) { const v = num(m[1]); return v * v * v; }

  return null;
}
