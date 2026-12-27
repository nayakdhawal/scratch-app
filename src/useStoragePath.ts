import { useState, useCallback } from 'react';
import { open } from '@tauri-apps/api/dialog';
import { documentDir, join } from '@tauri-apps/api/path';

const PREF_KEY = 'scratch-storage-folder';
export const FILE_NAME = 'pads.json';

export const isTauri = typeof window !== 'undefined' && '__TAURI_IPC__' in window;

export async function getDefaultFolder(): Promise<string> {
  const docs = await documentDir();
  return join(docs, 'Scratch');
}

export function getSavedFolder(): string | null {
  try { return localStorage.getItem(PREF_KEY); } catch { return null; }
}

export function setSavedFolder(folder: string | null) {
  try {
    if (folder === null) localStorage.removeItem(PREF_KEY);
    else localStorage.setItem(PREF_KEY, folder);
  } catch {}
}

export async function resolveStorageFolder(): Promise<string> {
  const saved = getSavedFolder();
  if (saved) return saved;
  return getDefaultFolder();
}

export function useStoragePath() {
  const [customFolder, setCustomFolder] = useState<string | null>(getSavedFolder);

  const pickFolder = useCallback(async (): Promise<string | null> => {
    if (!isTauri) return null;
    const selected = await open({ directory: true, multiple: false, title: 'Choose notes folder' });
    if (typeof selected === 'string') {
      setCustomFolder(selected);
      setSavedFolder(selected);
      return selected;
    }
    return null;
  }, []);

  const resetFolder = useCallback(() => {
    setCustomFolder(null);
    setSavedFolder(null);
  }, []);

  return { customFolder, pickFolder, resetFolder };
}
