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
  // Значение, пришедшее из другой вкладки: его не нужно записывать обратно.
  const incoming = useRef<{ v: T } | null>(null);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (incoming.current && incoming.current.v === value) {
      incoming.current = null;
      return;
    }
    writeJSON(key, value);
  }, [key, value]);
  // Синхронизация между вкладками: без неё вкладки молча перезаписывали изменения друг друга.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      try {
        const next = e.newValue == null ? initial : normalize ? normalize(JSON.parse(e.newValue)) : (JSON.parse(e.newValue) as T);
        incoming.current = { v: next };
        setValue(next);
      } catch {
        /* битые данные из другой вкладки игнорируем */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
    // initial и normalize — стабильные значения по смыслу; подписываемся один раз на ключ.
  }, [key]);
  const set = useCallback((v: T | ((prev: T) => T)) => setValue(v), []);
  return [value, set] as const;
}
