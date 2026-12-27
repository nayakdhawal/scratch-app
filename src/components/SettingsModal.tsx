import React, { useEffect, useState } from 'react';
import { getDefaultFolder, isTauri } from '../useStoragePath';

type UpdateStatus = 'idle' | 'checking' | 'available' | 'up_to_date' | 'installing' | 'error';

type Tab = 'storage' | 'shortcuts';

interface Props {
  currentFolder: string | null;
  onPickFolder: () => Promise<string | null>;
  onResetFolder: () => void;
  onClose: () => void;
}

const SHORTCUTS: { section: string; rows: [string, string][] }[] = [
  {
    section: 'Pads',
    rows: [
      ['⌘T', 'New pad'],
      ['⌘W', 'Close pad'],
      ['⌘[  or  ⌘←', 'Previous pad'],
      ['⌘]  or  ⌘→', 'Next pad'],
      ['⌘1 – ⌘9', 'Jump to pad by number'],
      ['Swipe left / right', 'Navigate between pads'],
    ],
  },
  {
    section: 'Editor',
    rows: [
      ['⌘F', 'Search across pads'],
      ['⌘E', 'Export pad as .txt / .md'],
      ['⌘+', 'Increase font size'],
      ['⌘−', 'Decrease font size'],
      ['⌘0', 'Reset font size'],
      ['Tab', 'Indent 2 spaces'],
    ],
  },
  {
    section: 'Math & Content',
    rows: [
      ['x = 100', 'Assign a variable'],
      ['total  /  average  /  count', 'Running total of numbers above'],
      ['50% of 200', 'Percentage calculation'],
      ['100 usd to eur', 'Unit / currency conversion'],
      ['today + 10 days', 'Date arithmetic'],
      ['timer 25m', 'Start a countdown timer'],
      ['timer pomo', '25-min pomodoro'],
      ['# heading', 'Section divider'],
      ['list  (first line)', 'Enable checklist mode'],
      ['/x  (end of line)', 'Mark list item as done'],
    ],
  },
];

export default function SettingsModal({ currentFolder, onPickFolder, onResetFolder, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('storage');
  const [defaultFolder, setDefaultFolder] = useState('');
  const [picking, setPicking] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>('idle');
  const [updateVersion, setUpdateVersion] = useState('');

  useEffect(() => {
    if (isTauri) getDefaultFolder().then(setDefaultFolder);
  }, []);

  const handlePick = async () => {
    setPicking(true);
    await onPickFolder();
    setPicking(false);
  };

  const handleCheckUpdate = async () => {
    if (!isTauri) return;
    setUpdateStatus('checking');
    try {
      const { invoke } = await import('@tauri-apps/api/tauri');
      const result: string = await invoke('check_for_updates');
      if (result.startsWith('available:')) {
        setUpdateVersion(result.slice('available:'.length));
        setUpdateStatus('available');
      } else {
        setUpdateStatus('up_to_date');
      }
    } catch {
      setUpdateStatus('error');
    }
  };

  const handleInstallUpdate = async () => {
    if (!isTauri) return;
    setUpdateStatus('installing');
    try {
      const { invoke } = await import('@tauri-apps/api/tauri');
      await invoke('install_update');
    } catch {
      setUpdateStatus('error');
    }
  };

  const isCustom = currentFolder !== null;
  const displayPath = currentFolder ?? defaultFolder;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.5)',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          width: 560,
          maxWidth: '92vw',
          maxHeight: '80vh',
          display: 'flex',
          overflow: 'hidden',
          fontFamily: 'var(--mono)',
          fontSize: 12,
          color: 'var(--text)',
        }}
      >
        {/* Left sidebar */}
        <div style={{
          width: 160,
          flexShrink: 0,
          borderRight: '1px solid var(--border)',
          padding: '20px 0',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg2)',
        }}>
          <div style={{
            padding: '0 16px 16px',
            fontSize: 11,
            color: 'var(--text3)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}>
            Settings
          </div>
          {(['storage', 'shortcuts'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '8px 16px',
                border: 'none',
                borderLeft: `2px solid ${tab === t ? 'var(--accent2)' : 'transparent'}`,
                background: tab === t ? 'var(--bg)' : 'transparent',
                color: tab === t ? 'var(--text)' : 'var(--text3)',
                fontFamily: 'var(--mono)',
                fontSize: 12,
                cursor: 'pointer',
                transition: 'color 0.1s',
              }}
            >
              {t === 'storage' ? 'File Path' : 'Keyboard Shortcuts'}
            </button>
          ))}
        </div>

        {/* Right content */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          {/* Content header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '20px 24px 16px',
            borderBottom: '1px solid var(--border)',
          }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {tab === 'storage' ? 'File Path' : 'Keyboard Shortcuts'}
            </span>
            <button onClick={onClose} style={{
              border: 'none', background: 'transparent', color: 'var(--text3)',
              fontFamily: 'var(--mono)', fontSize: 13, cursor: 'pointer', padding: '2px 6px',
              lineHeight: 1,
            }}>✕</button>
          </div>

          {/* Scrollable body */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px 24px' }}>

            {tab === 'storage' && (
              <>
                <div style={{ color: 'var(--text3)', fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
                  Notes Folder
                </div>
                <div style={{
                  background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 7,
                  padding: '10px 14px', marginBottom: 14,
                  wordBreak: 'break-all', color: isCustom ? 'var(--text)' : 'var(--text2)', lineHeight: 1.6,
                }}>
                  {displayPath || '—'}
                  {!isCustom && <span style={{ marginLeft: 8, fontSize: 10, color: 'var(--text3)' }}>(default)</span>}
                </div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
                  <button onClick={handlePick} disabled={picking} style={btnStyle({ primary: true })}>
                    {picking ? 'Choosing…' : 'Change folder…'}
                  </button>
                  {isCustom && (
                    <button onClick={onResetFolder} style={btnStyle({})}>Reset to default</button>
                  )}
                </div>
                <div style={{
                  color: 'var(--text3)', lineHeight: 1.8, fontSize: 11,
                  borderTop: '1px solid var(--border)', paddingTop: 16,
                }}>
                  <p style={{ margin: '0 0 8px' }}>
                    Notes are saved as <code style={{ color: 'var(--text2)' }}>pads.json</code> in this folder.
                  </p>
                  <p style={{ margin: 0 }}>
                    Point this at an <strong style={{ color: 'var(--text2)' }}>iCloud Drive</strong>,{' '}
                    <strong style={{ color: 'var(--text2)' }}>Google Drive</strong>, or{' '}
                    <strong style={{ color: 'var(--text2)' }}>OneDrive</strong> folder to sync automatically.
                  </p>
                </div>

                {/* Updates */}
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, marginTop: 24 }}>
                  <div style={{ color: 'var(--text3)', fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
                    Updates
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {updateStatus === 'idle' && (
                      <button onClick={handleCheckUpdate} style={btnStyle({ primary: false })}>Check for updates</button>
                    )}
                    {updateStatus === 'checking' && (
                      <span style={{ fontSize: 11, color: 'var(--text3)' }}>Checking…</span>
                    )}
                    {updateStatus === 'up_to_date' && (
                      <>
                        <span style={{ fontSize: 11, color: 'var(--text3)' }}>You're up to date.</span>
                        <button onClick={() => setUpdateStatus('idle')} style={btnStyle({})}>Check again</button>
                      </>
                    )}
                    {updateStatus === 'available' && (
                      <>
                        <span style={{ fontSize: 11, color: 'var(--text2)' }}>v{updateVersion} available</span>
                        <button onClick={handleInstallUpdate} style={btnStyle({ primary: true })}>Install & restart</button>
                      </>
                    )}
                    {updateStatus === 'installing' && (
                      <span style={{ fontSize: 11, color: 'var(--text3)' }}>Downloading update…</span>
                    )}
                    {updateStatus === 'error' && (
                      <>
                        <span style={{ fontSize: 11, color: 'var(--error, #c0392b)' }}>Update check failed.</span>
                        <button onClick={() => setUpdateStatus('idle')} style={btnStyle({})}>Retry</button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}

            {tab === 'shortcuts' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
                {SHORTCUTS.map(group => (
                  <div key={group.section}>
                    <div style={{
                      fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase',
                      color: 'var(--text3)', marginBottom: 12,
                    }}>
                      {group.section}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {group.rows.map(([key, desc]) => (
                        <div key={key} style={{
                          display: 'flex', alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 0',
                          borderBottom: '1px solid var(--border)',
                        }}>
                          <code style={{
                            color: 'var(--text2)',
                            fontSize: 11,
                            background: 'var(--bg2)',
                            padding: '3px 8px',
                            borderRadius: 5,
                            border: '1px solid var(--border)',
                            letterSpacing: '0.02em',
                            flexShrink: 0,
                          }}>
                            {key}
                          </code>
                          <span style={{
                            color: 'var(--text3)',
                            fontSize: 11,
                            textAlign: 'right',
                            marginLeft: 20,
                            lineHeight: 1.4,
                          }}>
                            {desc}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}

function btnStyle({ primary }: { primary?: boolean } = {}) {
  return {
    padding: '7px 14px', borderRadius: 6,
    border: '1px solid var(--border)',
    background: primary ? 'var(--accent2)' : 'var(--bg2)',
    color: primary ? '#fff' : 'var(--text)',
    fontFamily: 'var(--mono)', fontSize: 12, cursor: 'pointer',
  } as React.CSSProperties;
}
