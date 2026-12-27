import { useRef, useEffect, useCallback, useImperativeHandle, forwardRef, useState } from 'react';
import { isTauri } from '../useStoragePath';
import LineOverlay from './LineOverlay';

const LINE_HEIGHT = 20;
const PAD_TOP = 28;
const PAD_LEFT = 24;
const PAD_RIGHT = 140; // space for result annotations

export interface ScratchpadHandle {
  selectRange: (offset: number, length: number) => void;
}

interface Props {
  content: string;
  fontSize: number;
  onChange: (v: string) => void;
  onTimerStart: (seconds: number, label: string) => void;
  onToggleLine: (lineIndex: number) => void;
}

const Scratchpad = forwardRef<ScratchpadHandle, Props>(function Scratchpad({ content, fontSize, onChange, onTimerStart, onToggleLine }, ref) {
  const FONT_SIZE = fontSize;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    selectRange(offset: number, length: number) {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(offset, offset + length);
      // Scroll the selection into view
      const linesBefore = el.value.slice(0, offset).split('\n').length - 1;
      el.scrollTop = linesBefore * LINE_HEIGHT;
    },
  }));

  // Focus on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const [ocrStatus, setOcrStatus] = useState<'idle' | 'processing'>('idle');

  const insertTextAtCursor = useCallback((text: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const { selectionStart, selectionEnd, value } = el;
    const newVal = value.slice(0, selectionStart) + text + value.slice(selectionEnd);
    onChange(newVal);
    requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = selectionStart + text.length;
    });
  }, [onChange]);

  const runOcr = useCallback(async (file: File) => {
    if (!isTauri) return;
    setOcrStatus('processing');
    try {
      const { invoke } = await import('@tauri-apps/api/tauri');
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      // Convert to base64
      let binary = '';
      bytes.forEach(b => { binary += String.fromCharCode(b); });
      const b64 = btoa(binary);
      const text: string = await invoke('ocr_image_base64', { data: b64 });
      if (text.trim()) insertTextAtCursor(text.trim());
    } catch (err) {
      console.error('OCR failed:', err);
    } finally {
      setOcrStatus('idle');
    }
  }, [insertTextAtCursor]);

  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imageItem = items.find(it => it.type.startsWith('image/'));
    if (!imageItem) return; // let default paste handle text
    e.preventDefault();
    const file = imageItem.getAsFile();
    if (file) runOcr(file);
  }, [runOcr]);

  const handleDrop = useCallback((e: React.DragEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.dataTransfer.files);
    const imageFile = files.find(f => f.type.startsWith('image/'));
    if (!imageFile) return;
    e.preventDefault();
    runOcr(imageFile);
  }, [runOcr]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Tab → insert 2 spaces
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart, selectionEnd, value } = el;
      const newVal = value.slice(0, selectionStart) + '  ' + value.slice(selectionEnd);
      onChange(newVal);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = selectionStart + 2;
      });
      return;
    }

  }, [onChange]);

  const sharedStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    padding: `${PAD_TOP}px ${PAD_RIGHT}px 80px ${PAD_LEFT}px`,
    fontSize: FONT_SIZE,
    lineHeight: `${LINE_HEIGHT}px`,
    fontFamily: 'var(--mono)',
    fontWeight: 300,
    letterSpacing: '0.01em',
  };

  const groups = [
    {
      label: 'Math',
      items: [
        ['1 200 * 3.5', 'arithmetic'],
        ['x = 500', 'assign variable'],
        ['50% of 200', 'percentage'],
        ['total / average', 'running total'],
        ['100 usd to eur', 'unit convert'],
        ['today + 10 days', 'date math'],
      ],
    },
    {
      label: 'Pads',
      items: [
        ['⌘T', 'new pad'],
        ['⌘W', 'close pad'],
        ['⌘[ / ⌘]', 'prev / next pad'],
        ['⌘1–9', 'jump to pad'],
        ['⌘F', 'search pads'],
        ['⌘+ / ⌘−', 'font size'],
      ],
    },
    {
      label: 'Content',
      items: [
        ['# heading', 'section divider'],
        ['timer 25m', 'countdown timer'],
        ['timer pomo', 'pomodoro (25 min)'],
        ['list', 'checklist mode'],
        ['⌘F', 'search pads'],
        ['⌘E', 'export pad'],
      ],
    },
  ];

  return (
    <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
      {/* Shortcut hint — shown on empty pad */}
      {content === '' && (
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', flexDirection: 'column',
          justifyContent: 'center', alignItems: 'center',
          pointerEvents: 'none', zIndex: 0,
          padding: '0 32px',
        }}>
          <div style={{
            color: 'var(--text3)',
            fontFamily: 'var(--mono)',
            fontSize: 11,
            letterSpacing: '0.03em',
            width: '100%',
            maxWidth: 480,
          }}>
            <div style={{ marginBottom: 16, fontSize: 12, color: 'var(--text2)', opacity: 0.5 }}>
              Start typing…
            </div>
            <div style={{ display: 'flex', gap: 24 }}>
              {groups.map(group => (
                <div key={group.label} style={{ flex: 1 }}>
                  <div style={{
                    fontSize: 10, letterSpacing: '0.08em', opacity: 0.5,
                    marginBottom: 8, textTransform: 'uppercase',
                  }}>
                    {group.label}
                  </div>
                  {group.items.map(([shortcut, desc]) => (
                    <div key={shortcut} style={{
                      display: 'flex', justifyContent: 'space-between',
                      gap: 8, marginBottom: 5, lineHeight: '16px',
                    }}>
                      <span style={{
                        color: 'var(--text2)', opacity: 0.7,
                        fontFamily: 'var(--mono)', flexShrink: 0,
                      }}>{shortcut}</span>
                      <span style={{ opacity: 0.4, textAlign: 'right' }}>{desc}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Textarea — where the user types */}
      {ocrStatus === 'processing' && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 10,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.4)',
          fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text2)',
          letterSpacing: '0.05em',
          pointerEvents: 'none',
        }}>
          Reading text from image…
        </div>
      )}

      <textarea
        ref={textareaRef}
        value={content}
        onChange={e => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onDrop={handleDrop}
        onDragOver={e => e.preventDefault()}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        style={{
          ...sharedStyle,
          width: '100%',
          height: '100%',
          color: 'var(--text)',
          caretColor: 'var(--accent)',
          resize: 'none',
          zIndex: 1,
          background: 'transparent',
          overflowY: 'auto',
          wordBreak: 'break-word',
          whiteSpace: 'pre-wrap',
        }}
      />

      {/* Overlay — renders math results, timer buttons, section lines */}
      <div style={{ ...sharedStyle, zIndex: 2, pointerEvents: 'none', overflow: 'hidden' }}>
        <LineOverlay
          content={content}
          lineHeight={LINE_HEIGHT}
          paddingTop={PAD_TOP}
          fontSize={FONT_SIZE}
          onTimerStart={onTimerStart}
          onToggleLine={onToggleLine}
        />
      </div>
    </div>
  );
});

export default Scratchpad;
