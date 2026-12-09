import { useCallback, useEffect, useRef, useState } from 'react';

/** Все ключи приложения в localStorage имеют этот префикс — так их легко найти и удалить. */
export const STORAGE_PREFIX = 'pd.';

export const KEYS = {
  profile: 'pd.profile',
  habits: 'pd.habits',
  habitLog: 'pd.habitLog',
  fun: 'pd.fun',
  adaptation: 'pd.adaptation',
  settings: 'pd.settings',
  newsCache: 'pd.newsCache',
} as const;

let storageWarning: string | null = null;
export const getStorageWarning = () => storageWarning;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    storageWarning = 'Браузер не даёт сохранить данные (приватный режим или переполнено хранилище). Изменения пропадут после перезагрузки.';
  }
}

export function clearAllAppData(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(STORAGE_PREFIX)) localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

/**
 * useState, который сохраняется в localStorage.
 * normalize — защита от повреждённых/устаревших данных.
 */
export function usePersistentState<T>(key: string, initial: T, normalize?: (raw: unknown) => T) {
  const [value, setValue] = useState<T>(() => {
    const raw = readJSON<unknown>(key, undefined);
    if (raw === undefined) return initial;
    return normalize ? normalize(raw) : (raw as T);
  });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    writeJSON(key, value);
  }, [key, value]);
  const set = useCallback((v: T | ((prev: T) => T)) => setValue(v), []);
  return [value, set] as const;
}
