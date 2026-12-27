import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Pad } from '../usePads';

interface Match {
  offset: number;
  snippet: string;
  snippetStart: number; // where the match starts within snippet
}

interface PadResult {
  pad: Pad;
  padIndex: number;
  matches: Match[];
}

interface Props {
  pads: Pad[];
  activeId: string;
  query: string;
  onQueryChange: (q: string) => void;
  onSelectMatch: (padId: string, offset: number, length: number) => void;
  onClose: () => void;
}

function buildResults(pads: Pad[], query: string): PadResult[] {
  if (!query) return [];
  const lower = query.toLowerCase();
  const results: PadResult[] = [];
  pads.forEach((pad, padIndex) => {
    const content = pad.content;
    const contentLower = content.toLowerCase();
    const matches: Match[] = [];
    let pos = 0;
    while (pos < contentLower.length) {
      const idx = contentLower.indexOf(lower, pos);
      if (idx === -1) break;
      const snippetStart = Math.max(0, idx - 30);
      const snippetEnd = Math.min(content.length, idx + query.length + 50);
      const snippet = (snippetStart > 0 ? '…' : '') + content.slice(snippetStart, snippetEnd) + (snippetEnd < content.length ? '…' : '');
      const snippetMatchStart = (snippetStart > 0 ? 1 : 0) + (idx - snippetStart);
      matches.push({ offset: idx, snippet, snippetStart: snippetMatchStart });
      pos = idx + query.length;
    }
    if (matches.length) results.push({ pad, padIndex, matches });
  });
  return results;
}

export default function SearchBar({ pads, query, onQueryChange, onSelectMatch, onClose }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedResult, setSelectedResult] = useState<{ padId: string; matchIdx: number } | null>(null);

  const results = buildResults(pads, query);
  const totalMatches = results.reduce((n, r) => n + r.matches.length, 0);

  // Focus input on mount
  useEffect(() => { inputRef.current?.focus(); }, []);

  // Reset selection when query changes
  useEffect(() => { setSelectedResult(null); }, [query]);

  const allMatches = results.flatMap(r => r.matches.map(m => ({ padId: r.pad.id, offset: m.offset })));

  const selectMatch = useCallback((padId: string, matchIdx: number, offset: number) => {
    setSelectedResult({ padId, matchIdx });
    onSelectMatch(padId, offset, query.length);
  }, [onSelectMatch, query.length]);

  const cycleNext = useCallback(() => {
    if (!allMatches.length) return;
    // find current position in allMatches
    const cur = selectedResult;
    let nextIdx = 0;
    if (cur) {
      const curFlat = allMatches.findIndex(m => m.padId === cur.padId);
      nextIdx = (curFlat + 1) % allMatches.length;
    }
    const { padId, offset } = allMatches[nextIdx];
    const padMatchIdx = results.find(r => r.pad.id === padId)!.matches.findIndex(m => m.offset === offset);
    selectMatch(padId, padMatchIdx, offset);
  }, [allMatches, selectedResult, results, selectMatch]);

  const cyclePrev = useCallback(() => {
    if (!allMatches.length) return;
    const cur = selectedResult;
    let prevIdx = allMatches.length - 1;
    if (cur) {
      const curFlat = allMatches.findIndex(m => m.padId === cur.padId);
      prevIdx = (curFlat - 1 + allMatches.length) % allMatches.length;
    }
    const { padId, offset } = allMatches[prevIdx];
    const padMatchIdx = results.find(r => r.pad.id === padId)!.matches.findIndex(m => m.offset === offset);
    selectMatch(padId, padMatchIdx, offset);
  }, [allMatches, selectedResult, results, selectMatch]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { onClose(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) cyclePrev(); else cycleNext();
    }
    if (e.key === 'g' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (e.shiftKey) cyclePrev(); else cycleNext();
    }
  };

  return (
    <div style={{
      borderBottom: '1px solid var(--border)',
      background: 'var(--bg)',
      flexShrink: 0,
    }}>
      {/* Input row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px' }}>
        <span style={{ color: 'var(--text3)', fontSize: 12, flexShrink: 0 }}>⌘F</span>
        <input
          ref={inputRef}
          value={query}
          onChange={e => onQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search pads…"
          style={{
            flex: 1,
            background: 'var(--bg2)',
            border: '1px solid var(--border)',
            borderRadius: 5,
            padding: '4px 10px',
            fontFamily: 'var(--mono)',
            fontSize: 12,
            color: 'var(--text)',
            outline: 'none',
          }}
        />
        {query && (
          <span style={{ color: 'var(--text3)', fontSize: 11, flexShrink: 0, minWidth: 60, textAlign: 'right' }}>
            {totalMatches === 0 ? 'no matches' : `${totalMatches} match${totalMatches === 1 ? '' : 'es'}`}
          </span>
        )}
        {query && totalMatches > 0 && (
          <>
            <button onClick={cyclePrev} title="Previous (⇧Enter)" style={navBtn}>↑</button>
            <button onClick={cycleNext} title="Next (Enter)" style={navBtn}>↓</button>
          </>
        )}
        <button onClick={onClose} title="Close (Escape)" style={navBtn}>✕</button>
      </div>

      {/* Results */}
      {query && results.length > 0 && (
        <div style={{
          maxHeight: 220,
          overflowY: 'auto',
          borderTop: '1px solid var(--border)',
        }}>
          {results.map(r => (
            <div key={r.pad.id}>
              {/* Pad header */}
              <div style={{
                padding: '5px 16px 3px',
                fontSize: 10,
                color: 'var(--text3)',
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                background: 'var(--bg2)',
                borderBottom: '1px solid var(--border)',
              }}>
                {r.pad.name || `Pad ${r.padIndex + 1}`}
                <span style={{ marginLeft: 8, opacity: 0.6 }}>{r.matches.length} match{r.matches.length !== 1 ? 'es' : ''}</span>
              </div>
              {/* Match rows — cap at 4 per pad */}
              {r.matches.slice(0, 4).map((m, mi) => {
                const isSelected = selectedResult?.padId === r.pad.id && selectedResult?.matchIdx === mi;
                return (
                  <button
                    key={mi}
                    onClick={() => selectMatch(r.pad.id, mi, m.offset)}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '6px 16px',
                      border: 'none',
                      borderBottom: '1px solid var(--border)',
                      background: isSelected ? 'var(--bg2)' : 'transparent',
                      fontFamily: 'var(--mono)',
                      fontSize: 11,
                      color: 'var(--text2)',
                      cursor: 'pointer',
                      lineHeight: 1.5,
                    }}
                    onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = 'var(--bg2)'; }}
                    onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <SnippetText snippet={m.snippet} matchStart={m.snippetStart} matchLen={query.length} />
                  </button>
                );
              })}
              {r.matches.length > 4 && (
                <div style={{ padding: '4px 16px', fontSize: 10, color: 'var(--text3)', borderBottom: '1px solid var(--border)' }}>
                  +{r.matches.length - 4} more in this pad
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SnippetText({ snippet, matchStart, matchLen }: { snippet: string; matchStart: number; matchLen: number }) {
  const before = snippet.slice(0, matchStart);
  const match = snippet.slice(matchStart, matchStart + matchLen);
  const after = snippet.slice(matchStart + matchLen);
  return (
    <span>
      <span style={{ color: 'var(--text3)' }}>{before}</span>
      <span style={{ color: 'var(--accent2)', background: 'rgba(var(--accent2-rgb,180,140,80),0.15)', borderRadius: 2 }}>{match}</span>
      <span style={{ color: 'var(--text3)' }}>{after}</span>
    </span>
  );
}

const navBtn: React.CSSProperties = {
  background: 'none',
  border: '1px solid var(--border)',
  borderRadius: 4,
  color: 'var(--text3)',
  fontFamily: 'var(--mono)',
  fontSize: 11,
  cursor: 'pointer',
  padding: '2px 7px',
  lineHeight: 1.4,
  flexShrink: 0,
};
