export function parseRunningTotal(line: string, results: number[]): number | null {
  const s = line.trim().toLowerCase();
  if (results.length === 0) return null;

  if (/^(total|sum)$/.test(s))         return results.reduce((a, b) => a + b, 0);
  if (/^(average|avg|mean)$/.test(s))  return results.reduce((a, b) => a + b, 0) / results.length;
  if (/^(count)$/.test(s))             return results.length;
  if (/^(min|minimum)$/.test(s))       return Math.min(...results);
  if (/^(max|maximum)$/.test(s))       return Math.max(...results);

  let m = s.match(/^(?:sum|total)\s+of\s+last\s+(\d+)$/);
  if (m) return results.slice(-parseInt(m[1])).reduce((a, b) => a + b, 0);

  m = s.match(/^(?:average|avg|mean)\s+of\s+last\s+(\d+)$/);
  if (m) {
    const slice = results.slice(-parseInt(m[1]));
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  }

  return null;
}
