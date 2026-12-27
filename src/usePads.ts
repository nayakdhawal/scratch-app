import { useState, useCallback, useEffect, useRef } from 'react';
import { readTextFile, writeTextFile, createDir, exists } from '@tauri-apps/api/fs';
import { join } from '@tauri-apps/api/path';
import { isTauri, FILE_NAME } from './useStoragePath';

export interface Pad {
  id: string;
  content: string;
  name?: string;
  createdAt: number;
  updatedAt: number;
}

interface StorageData {
  pads: Pad[];
  activeId: string;
}

const LEGACY_PADS_KEY  = 'scratch-pads-v1';
const LEGACY_ACTIVE_KEY = 'scratch-active-v1';

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function defaultPad(): Pad {
  return { id: uid(), content: '', createdAt: Date.now(), updatedAt: Date.now() };
}

function readLegacyLocalStorage(): StorageData | null {
  try {
    const raw = localStorage.getItem(LEGACY_PADS_KEY);
    if (!raw) return null;
    const pads: Pad[] = JSON.parse(raw);
    if (!Array.isArray(pads) || pads.length === 0) return null;
    const activeId = localStorage.getItem(LEGACY_ACTIVE_KEY) ?? pads[0].id;
    return { pads, activeId };
  } catch {
    return null;
  }
}

async function readFromFile(folder: string): Promise<StorageData | null> {
  if (!isTauri) return null;
  try {
    const path = await join(folder, FILE_NAME);
    if (!(await exists(path))) return null;
    return JSON.parse(await readTextFile(path)) as StorageData;
  } catch {
    return null;
  }
}

export async function writeToFile(folder: string, data: StorageData): Promise<void> {
  if (!isTauri) return;
  try {
    await createDir(folder, { recursive: true }).catch(() => {});
    const path = await join(folder, FILE_NAME);
    await writeTextFile(path, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save pads:', e);
  }
}

export function usePads(storageFolder: string | null) {
  const pad0 = defaultPad();
  const [pads, setPads]         = useState<Pad[]>([pad0]);
  const [activeId, setActiveId] = useState<string>(pad0.id);
  const [loaded, setLoaded]     = useState(false);
  const saveTimerRef            = useRef<ReturnType<typeof setTimeout> | null>(null);
  const folderRef               = useRef<string | null>(storageFolder);

  // Keep folderRef current without re-triggering load
  useEffect(() => { folderRef.current = storageFolder; }, [storageFolder]);

  // Load from file on mount (or when folder changes)
  useEffect(() => {
    if (storageFolder === null) return; // wait until folder is resolved
    setLoaded(false);
    readFromFile(storageFolder).then(data => {
      if (data?.pads?.length) {
        setPads(data.pads);
        setActiveId(data.activeId ?? data.pads[0].id);
      } else {
        // One-time migration from localStorage
        const legacy = readLegacyLocalStorage();
        if (legacy) {
          setPads(legacy.pads);
          setActiveId(legacy.activeId);
          writeToFile(storageFolder, legacy);
          try {
            localStorage.removeItem(LEGACY_PADS_KEY);
            localStorage.removeItem(LEGACY_ACTIVE_KEY);
          } catch {}
        }
      }
      setLoaded(true);
    });
  }, [storageFolder]);

  // Persist on every change
  useEffect(() => {
    if (!loaded || !folderRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      if (folderRef.current) writeToFile(folderRef.current, { pads, activeId });
    }, 300);
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, [pads, activeId, loaded]);

  const activePad   = pads.find(p => p.id === activeId) ?? pads[0];
  const activeIndex = pads.findIndex(p => p.id === activeId);

  const updateContent = useCallback((id: string, content: string) => {
    setPads(prev => prev.map(p => p.id === id ? { ...p, content, updatedAt: Date.now() } : p));
  }, []);

  const renamePad = useCallback((id: string, name: string) => {
    setPads(prev => prev.map(p => p.id === id ? { ...p, name: name.trim() || undefined } : p));
  }, []);

  const newPad = useCallback(() => {
    const pad = defaultPad();
    setPads(prev => [...prev, pad]);
    setActiveId(pad.id);
    return pad.id;
  }, []);

  const closePad = useCallback((id: string) => {
    setPads(prev => {
      if (prev.length === 1) return prev;
      const next = prev.filter(p => p.id !== id);
      if (id === activeId) {
        const idx = prev.findIndex(p => p.id === id);
        setActiveId(next[Math.max(0, idx - 1)].id);
      }
      return next;
    });
  }, [activeId]);

  const goNext     = useCallback(() => setActiveId(pads[(activeIndex + 1) % pads.length].id), [pads, activeIndex]);
  const goPrev     = useCallback(() => setActiveId(pads[(activeIndex - 1 + pads.length) % pads.length].id), [pads, activeIndex]);
  const goToIndex  = useCallback((i: number) => { if (pads[i]) setActiveId(pads[i].id); }, [pads]);

  return { pads, activePad, activeId, activeIndex, setActiveId, updateContent, renamePad, newPad, closePad, goNext, goPrev, goToIndex };
}
