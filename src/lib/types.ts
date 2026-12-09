/** Общие типы клиента и сервера. */

export interface NewsItem {
  id: string;
  title: string;
  link: string;
  summary: string;
  sourceId: string;
  sourceName: string;
  /** Тема источника по умолчанию (например, Хабр → tech) или null для общих лент. */
  sourceTopic: string | null;
  /** Рубрики из RSS (<category>). */
  categories: string[];
  publishedAt: string | null;
  image: string | null;
}

export interface SourceStatus {
  id: string;
  name: string;
  homepage: string;
  ok: boolean;
  count: number;
  error?: string;
}

export interface NewsResponse {
  fetchedAt: string;
  fromCache: boolean;
  sources: SourceStatus[];
  items: NewsItem[];
}
