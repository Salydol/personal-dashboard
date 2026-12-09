import { describe, expect, it } from 'vitest';
import { cleanText, parseFeed, SOURCES } from './news.ts';

const src = SOURCES[0];

describe('разбор RSS', () => {
  it('извлекает заголовок, ссылку, дату, рубрику и картинку', () => {
    const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>
      <item><title><![CDATA[Учёные &laquo;нашли&raquo; воду]]></title><link>https://example.com/a?utm=1</link>
      <description><![CDATA[<p>Текст <b>новости</b></p>]]></description><pubDate>Wed, 09 Dec 2026 09:30:28 +0300</pubDate>
      <category>Наука и техника</category><enclosure url="https://example.com/i.jpg" type="image/jpeg"/></item>
      <item><title>Без ссылки</title></item>
      <item><title>Опасная ссылка</title><link>javascript:alert(1)</link></item>
    </channel></rss>`;
    const items = parseFeed(xml, src);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe('Учёные «нашли» воду');
    expect(items[0].summary).toBe('Текст новости');
    expect(items[0].categories).toEqual(['Наука и техника']);
    expect(items[0].image).toBe('https://example.com/i.jpg');
    expect(items[0].publishedAt).toBe('2026-12-09T06:30:28.000Z');
  });

  it('чистит экранированный HTML и обрезает длинный текст', () => {
    expect(cleanText('&lt;div&gt;Привет &amp;laquo;мир&amp;raquo;&lt;/div&gt;')).toBe('Привет «мир»');
    expect(cleanText('слово '.repeat(100), 30).endsWith('…')).toBe(true);
  });
});
