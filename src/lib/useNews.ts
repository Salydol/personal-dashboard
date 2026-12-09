import { useCallback, useEffect, useRef, useState } from 'react';
import type { NewsResponse } from './types.ts';
import { KEYS, readJSON, writeJSON } from './storage.ts';

export interface NewsState {
  /** loading — первая загрузка; ready — есть данные; error — данных нет вовсе. */
  status: 'loading' | 'ready' | 'error';
  data: NewsResponse | null;
  /** Сообщение о проблеме (сервер недоступен, все источники недоступны). Может быть вместе с data (тогда это сохранённая копия). */
  error: string | null;
  /** true — показаны сохранённые ранее новости, а не свежий ответ. */
  stale: boolean;
  refreshing: boolean;
}

/** Параметр ?simulateFail=all|lenta,habr в адресе страницы пробрасывается в API — для проверки ошибок. */
function simulateParam(): string {
  const v = new URLSearchParams(window.location.search).get('simulateFail');
  return v ? `simulateFail=${encodeURIComponent(v)}` : '';
}

export function useNews() {
  const [state, setState] = useState<NewsState>(() => {
    const cached = readJSON<NewsResponse | null>(KEYS.newsCache, null);
    return { status: cached ? 'ready' : 'loading', data: cached, error: null, stale: !!cached, refreshing: true };
  });
  const reqId = useRef(0);

  const load = useCallback(async (force: boolean) => {
    const id = ++reqId.current;
    setState((s) => ({ ...s, refreshing: true }));
    const qs = [force ? 'refresh=1' : '', simulateParam()].filter(Boolean).join('&');
    try {
      const res = await fetch(`/api/news${qs ? `?${qs}` : ''}`, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`Сервер новостей ответил с ошибкой (HTTP ${res.status})`);
      const data = (await res.json()) as NewsResponse;
      if (id !== reqId.current) return;
      if (!data.sources.some((s) => s.ok) || data.items.length === 0) {
        setState((s) => ({
          status: s.data ? 'ready' : 'error',
          // Сохраняем статусы источников из свежего ответа, чтобы было видно, что именно недоступно.
          data: s.data ? { ...s.data, sources: data.sources } : { ...data },
          error: `Ни одна из лент не ответила (попытка в ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}).`,
          stale: !!s.data,
          refreshing: false,
        }));
        return;
      }
      writeJSON(KEYS.newsCache, data);
      setState({ status: 'ready', data, error: null, stale: false, refreshing: false });
    } catch (e) {
      if (id !== reqId.current) return;
      const msg =
        (e as Error).name === 'TimeoutError'
          ? 'Сервер новостей не ответил вовремя.'
          : e instanceof TypeError
            ? 'Нет связи с сервером новостей. Проверьте интернет или что запущен npm run dev.'
            : (e as Error).message;
      setState((s) => ({ status: s.data ? 'ready' : 'error', data: s.data, error: msg, stale: !!s.data, refreshing: false }));
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  return { ...state, reload: () => load(true) };
}
