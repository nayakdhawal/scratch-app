const TIMER_RE = /^timer\s+(pomo|pomodoro|\d+(?::\d+)?(?:m|min|s|sec|h|hr)?)\s*$/i;

export function parseTimerLine(line: string): { label: string; seconds: number } | null {
  const m = line.match(TIMER_RE);
  if (!m) return null;
  const val = m[1].toLowerCase();

  if (val === 'pomo' || val === 'pomodoro') return { label: 'Pomodoro', seconds: 25 * 60 };

  if (val.includes(':')) {
    const parts = val.split(':').map(Number);
    return { label: val, seconds: parts.length === 2 ? parts[0] * 60 + parts[1] : 0 };
  }

  const numMatch = val.match(/^(\d+(?:\.\d+)?)(m|min|s|sec|h|hr)?$/);
  if (!numMatch) return null;
  const n = parseFloat(numMatch[1]);
  const unit = numMatch[2] ?? 'm';
  let seconds = 0;
  if (unit.startsWith('h')) seconds = n * 3600;
  else if (unit.startsWith('s')) seconds = n;
  else seconds = n * 60;
  const label = unit === 'm' || unit === 'min' ? `${n} min` : unit.startsWith('h') ? `${n} hr` : `${n} sec`;
  return { label, seconds: Math.round(seconds) };
}
