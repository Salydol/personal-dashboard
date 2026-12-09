// Готовит исходный экспорт сессии (*.jsonl) к публикации: тот же формат, но
// без личных данных (email, имя ящика, пути профиля) и без встроенных картинок (base64).
//   node scripts/redact-export.mjs <in.jsonl> <out.jsonl>
import fs from 'node:fs';

const [, , input, output] = process.argv;
const raw = fs.readFileSync(input, 'utf8');
const mailboxes = [...new Set([...raw.matchAll(/([\w.+-]{3,})@[\w-]+\.[a-z]{2,}/gi)].map((m) => m[1]))]
  .filter((n) => !/^(noreply|no-reply|git|example)$/i.test(n))
  .flatMap((n) => [n, n.replace(/\d+$/, '')]) // и имя без цифр в конце — оно тоже встречается в командах
  .filter((n) => n.length >= 5)
  .sort((a, b) => b.length - a.length);

const redact = (s) =>
  mailboxes
    .reduce((t, n) => t.split(n).join('[скрыто]'), s.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email скрыт]'))
    .replace(/([A-Z]:(?:\\\\|\\|\/)+Users(?:\\\\|\\|\/)+)[^\\/\s"'`]+/gi, '$1<user>')
    .replace(/\/c\/Users\/[^/\s"'`]+/gi, '/c/Users/<user>')
    .replace(/(?:[A-Z]:(?:\\\\|\\|\/)+|\/d\/)ARS(?:\\\\|\\|\/)[^\s"'`]*/gi, '<папка загрузок>');

// Встроенные изображения заменяем пометкой (мегабайты base64, не читаются как текст);
// личные данные вычищаем в каждом строковом значении — так JSON остаётся корректным.
const clean = (v) => {
  if (typeof v === 'string') return redact(v);
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') {
    if (v.type === 'image' && v.source?.data) return { type: 'text', text: '[изображение удалено из экспорта]' };
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
  }
  return v;
};

const out = raw
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.stringify(clean(JSON.parse(l))))
  .join('\n');
fs.writeFileSync(output, out + '\n');
console.log(output, (out.length / 1e6).toFixed(1), 'MB');
