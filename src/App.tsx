import React, { useEffect, useCallback, useRef, useState } from 'react';
import { usePads } from './usePads';
import { useTimer } from './useTimer';
import { useStoragePath, resolveStorageFolder, isTauri } from './useStoragePath';
import { loadExchangeRates } from './mathParser';
import Scratchpad, { ScratchpadHandle } from './components/Scratchpad';
import SearchBar from './components/SearchBar';
import TimerWidget from './components/TimerWidget';
import StatusBar from './components/StatusBar';
import SettingsModal from './components/SettingsModal';
import iconUrl from './assets/icon.svg';

const DEBOUNCE_MS = 500;
const SWIPE_THRESHOLD = 60;  // px of horizontal deltaX to trigger
const SWIPE_COOLDOWN  = 500; // ms before another swipe is accepted

export default function App() {
  const { customFolder, pickFolder, resetFolder } = useStoragePath();
  const [resolvedFolder, setResolvedFolder] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Load exchange rates once on startup (cached for 1 hour)
  useEffect(() => { loadExchangeRates(); }, []);

  // Resolve the actual folder path (default or custom) once on mount / when pref changes
  useEffect(() => {
    resolveStorageFolder().then(setResolvedFolder);
  }, [customFolder]);

  const { pads, activePad, activeId, setActiveId, updateContent, renamePad, newPad, closePad, goNext, goPrev, goToIndex } = usePads(resolvedFolder);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);
  const scratchpadRef = useRef<ScratchpadHandle>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { timer, startTimer, togglePause, stopTimer } = useTimer();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [fontSize, setFontSize] = React.useState(() => {
    try { return parseInt(localStorage.getItem('scratch-font-size') ?? '12', 10) || 12; }
    catch { return 12; }
  });
  const adjustFontSize = useCallback((delta: number) => {
    setFontSize(prev => {
      const next = Math.min(24, Math.max(9, prev + delta));
      try { localStorage.setItem('scratch-font-size', String(next)); } catch {}
      return next;
    });
  }, []);
  const resetFontSize = useCallback(() => {
    setFontSize(12);
    try { localStorage.setItem('scratch-font-size', '12'); } catch {}
  }, []);
  const lastSavedRef = useRef<Date | null>(null);
  const swipeCooldownRef = useRef(false);
  const swipeAccumRef = useRef(0);

  const handleChange = useCallback((val: string) => {
    updateContent(activeId, val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      lastSavedRef.current = new Date();
    }, DEBOUNCE_MS);
  }, [activeId, updateContent]);

  // Trackpad swipe navigation
  useEffect(() => {
    const handler = (e: WheelEvent) => {
      // Only act on predominantly horizontal swipes
      if (Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
      if (swipeCooldownRef.current) return;

      swipeAccumRef.current += e.deltaX;

      if (swipeAccumRef.current > SWIPE_THRESHOLD) {
        goNext();
        swipeAccumRef.current = 0;
        swipeCooldownRef.current = true;
        setTimeout(() => { swipeCooldownRef.current = false; }, SWIPE_COOLDOWN);
      } else if (swipeAccumRef.current < -SWIPE_THRESHOLD) {
        goPrev();
        swipeAccumRef.current = 0;
        swipeCooldownRef.current = true;
        setTimeout(() => { swipeCooldownRef.current = false; }, SWIPE_COOLDOWN);
      }
    };
    window.addEventListener('wheel', handler, { passive: true });
    return () => window.removeEventListener('wheel', handler);
  }, [goNext, goPrev]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      if (e.key === 'f') { e.preventDefault(); setShowSearch(s => !s); return; }
      if (e.key === 'e') { e.preventDefault(); handleExport(); return; }
      if (e.key === 't') { e.preventDefault(); newPad(); return; }
      if (e.key === 'w') { e.preventDefault(); closePad(activeId); return; }
      if (e.key === ']' || e.key === 'ArrowRight') { e.preventDefault(); goNext(); return; }
      if (e.key === '[' || e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); return; }
      if (e.key === '=' || e.key === '+') { e.preventDefault(); adjustFontSize(1); return; }
      if (e.key === '-') { e.preventDefault(); adjustFontSize(-1); return; }
      if (e.key === '0') { e.preventDefault(); resetFontSize(); return; }

      // Cmd+1..9 jump to pad
      const num = parseInt(e.key);
      if (!isNaN(num) && num >= 1 && num <= 9) { e.preventDefault(); goToIndex(num - 1); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [activeId, newPad, closePad, goNext, goPrev, goToIndex, adjustFontSize, resetFontSize]);

  const handleToggleLine = useCallback((lineIndex: number) => {
    const lines = activePad.content.split('\n');
    const line = lines[lineIndex];
    if (!line) return;
    if (/\s\/x\s*$/i.test(line)) {
      lines[lineIndex] = line.replace(/\s\/x\s*$/i, '');
    } else {
      lines[lineIndex] = line.trimEnd() + ' /x';
    }
    updateContent(activeId, lines.join('\n'));
  }, [activePad.content, activeId, updateContent]);

  const lineCount = activePad.content === '' ? 0 : activePad.content.split('\n').length;

  const handleExport = useCallback(async () => {
    if (!isTauri) return;
    const { save } = await import('@tauri-apps/api/dialog');
    const { writeTextFile } = await import('@tauri-apps/api/fs');
    const defaultName = (activePad.name || 'Untitled').replace(/[/\\:*?"<>|]/g, '-');
    const path = await save({
      defaultPath: `${defaultName}.txt`,
      filters: [
        { name: 'Text', extensions: ['txt'] },
        { name: 'Markdown', extensions: ['md'] },
      ],
    });
    if (path) await writeTextFile(path, activePad.content);
  }, [activePad]);

  const startEditingName = useCallback(() => {
    setNameInput(activePad.name ?? '');
    setEditingName(true);
    setTimeout(() => nameInputRef.current?.select(), 0);
  }, [activePad.name]);

  const commitName = useCallback(() => {
    renamePad(activeId, nameInput);
    setEditingName(false);
  }, [activeId, nameInput, renamePad]);

  const handleSelectMatch = useCallback((padId: string, offset: number, length: number) => {
    if (padId !== activeId) setActiveId(padId);
    // defer selection until after potential pad switch re-renders
    setTimeout(() => scratchpadRef.current?.selectRange(offset, length), 50);
  }, [activeId, setActiveId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)' }}>
      {/* Title bar — draggable centre, interactive ends */}
      <div
        style={{
          flexShrink: 0,
          height: 38,
          display: 'flex',
          alignItems: 'center',
          paddingLeft: 80,   /* clear macOS traffic lights */
          paddingRight: 12,
          borderBottom: '1px solid var(--border)',
          position: 'relative',
        }}
      >
        {/* Full-width drag region behind everything */}
        <div data-tauri-drag-region style={{ position: 'absolute', inset: 0 }} />

        {/* Pad name — centred, click to rename */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            position: 'relative',
          }}
        >
          <img
            src={iconUrl}
            width={14}
            height={14}
            style={{ opacity: 0.5, flexShrink: 0, pointerEvents: 'none' }}
          />
          {editingName ? (
            <input
              ref={nameInputRef}
              value={nameInput}
              onChange={e => setNameInput(e.target.value)}
              onBlur={commitName}
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); commitName(); }
                if (e.key === 'Escape') { setEditingName(false); }
              }}
              placeholder="Untitled"
              style={{
                fontSize: 13,
                fontFamily: 'var(--mono)',
                color: 'var(--text)',
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                borderRadius: 4,
                padding: '1px 6px',
                outline: 'none',
                width: 160,
                textAlign: 'center',
              }}
            />
          ) : (
            <button
              onClick={startEditingName}
              title="Click to rename pad"
              style={{
                fontSize: 13,
                fontFamily: 'var(--mono)',
                color: activePad.name ? 'var(--text2)' : 'var(--text3)',
                background: 'none',
                border: 'none',
                cursor: 'text',
                padding: '1px 6px',
                borderRadius: 4,
                userSelect: 'none',
                opacity: activePad.name ? 1 : 0.5,
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg2)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
            >
              {activePad.name || 'Untitled'}
            </button>
          )}
        </div>

        {/* Settings + pad controls — above the drag region */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, position: 'relative', zIndex: 1 }}>
          <button
            onClick={() => setShowSettings(true)}
            title="Settings"
            style={{
              width: 22, height: 22, borderRadius: 4,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 11, color: 'var(--text3)', border: 'none', cursor: 'pointer',
              background: 'none', marginRight: 2, flexShrink: 0, letterSpacing: '0.1em',
            }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--text2)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text3)')}
          >{'···'}</button>

          {/* Dot pad selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {pads.map((pad, i) => (
            <button
              key={pad.id}
              onClick={() => { setActiveId(pad.id); setEditingName(false); }}
              title={pad.name || `Pad ${i + 1}`}
              style={{
                width: pad.id === activeId ? 16 : 5,
                height: 5,
                borderRadius: 3,
                background: pad.id === activeId ? 'var(--accent2)' : 'var(--border2)',
                transition: 'all 0.2s',
                flexShrink: 0,
                border: 'none',
                cursor: 'pointer',
                padding: 0,
              }}
            />
          ))}
          {/* New pad button */}
          <button
            onClick={newPad}
            title="New pad (Cmd+T)"
            style={{
              marginLeft: 4,
              width: 18,
              height: 18,
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              color: 'var(--text3)',
              transition: 'color 0.1s',
              border: 'none',
              cursor: 'pointer',
              background: 'none',
            }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--text2)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text3)')}
          >+</button>
        </div>
        </div>
      </div>

      {showSearch && (
        <SearchBar
          pads={pads}
          activeId={activeId}
          query={searchQuery}
          onQueryChange={setSearchQuery}
          onSelectMatch={handleSelectMatch}
          onClose={() => { setShowSearch(false); setSearchQuery(''); }}
        />
      )}

      {/* Editor */}
      <Scratchpad
        key={activeId}
        ref={scratchpadRef}
        content={activePad.content}
        onChange={handleChange}
        fontSize={fontSize}
        onTimerStart={startTimer}
        onToggleLine={handleToggleLine}
      />

      <StatusBar
        charCount={activePad.content.length}
        lineCount={lineCount}
        lastSaved={lastSavedRef.current}
        padIndex={pads.findIndex(p => p.id === activeId)}
        padCount={pads.length}
      />

      {timer && (
        <TimerWidget timer={timer} onToggle={togglePause} onStop={stopTimer} />
      )}

      {showSettings && (
        <SettingsModal
          currentFolder={customFolder}
          onPickFolder={pickFolder}
          onResetFolder={resetFolder}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
