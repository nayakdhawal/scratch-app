const WARN_LINES = 500;
const WARN_BYTES = 50_000;

interface Props {
  charCount: number;
  lineCount: number;
  lastSaved: Date | null;
  padIndex: number;
  padCount: number;
}

export default function StatusBar({ charCount, lineCount, lastSaved, padIndex, padCount }: Props) {
  const saved = lastSaved
    ? lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  const isLarge = lineCount >= WARN_LINES || charCount >= WARN_BYTES;
  const sizeWarning = isLarge
    ? lineCount >= WARN_LINES
      ? `${lineCount} lines — consider splitting into a new pad`
      : `${(charCount / 1024).toFixed(0)} KB — consider splitting into a new pad`
    : null;

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      padding: '5px 20px',
      borderTop: '1px solid var(--border)',
      fontFamily: 'var(--mono)',
      fontSize: 11,
      color: 'var(--text3)',
      letterSpacing: '0.06em',
      userSelect: 'none',
      flexShrink: 0,
    }}>
      <span style={{ color: isLarge ? 'var(--error)' : undefined }}>{lineCount} ln</span>
      <span>{charCount} ch</span>
      {padCount > 1 && <span>{padIndex + 1}/{padCount}</span>}
      {sizeWarning && (
        <span style={{ color: 'var(--error)', opacity: 0.8 }} title={sizeWarning}>
          ⚠ large pad
        </span>
      )}
      <div style={{ flex: 1 }} />
      {saved && <span style={{ opacity: 0.6 }}>saved {saved}</span>}
    </div>
  );
}
