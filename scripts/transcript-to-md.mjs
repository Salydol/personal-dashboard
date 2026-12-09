// Превращает экспорт сессии Claude Code (*.jsonl) в читаемый Markdown:
// сообщения пользователя, ответы модели, вызовы инструментов (с аргументами) и их результаты.
// Личные данные (email, пути профиля) вырезаются. Использование:
//   node scripts/transcript-to-md.mjs <transcript.jsonl> <out.md> ["Заголовок"]
import fs from 'node:fs';

const [, , input, output, title = 'История работы с AI (Claude Code)'] = process.argv;
const lines = fs.readFileSync(input, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

// Имена почтовых ящиков, встречающиеся в экспорте, скрываются и без «@домена» (например, в командах поиска).
const raw = fs.readFileSync(input, 'utf8');
const mailboxes = [...new Set([...raw.matchAll(/([\w.+-]{3,})@[\w-]+\.[a-z]{2,}/gi)].map((m) => m[1]))]
  .filter((n) => !/^(noreply|no-reply|git|example)$/i.test(n))
  .flatMap((n) => [n, n.replace(/\d+$/, '')]) // и имя без цифр в конце — оно тоже встречается в командах
  .filter((n) => n.length >= 5)
  .sort((a, b) => b.length - a.length);
const redact = (s) =>
  mailboxes.reduce((t, n) => t.split(n).join('[скрыто]'), String(s))
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email скрыт]')
    .replace(/\/c\/Users\/[^\/\s"'`]+/gi, '/c/Users/<user>')
    .replace(/\/d\/ARS\/[^\s"'`]*/gi, '<папка загрузок>')
    .replace(/[A-Z]:[\\/]+Users[\\/]+[^\\/\s"'`]+/gi, 'C:/Users/<user>')
    .replace(/[A-Z]:[\\/]+ARS[\\/]+[^\s"'`]*/gi, '<папка загрузок>');

const stripSystem = (s) =>
  String(s)
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .replace(/<(local-command-[a-z]+|command-[a-z]+)>[\s\S]*?<\/\1>/g, '')
    .trim();

const clip = (s, n) => (s.length > n ? s.slice(0, n) + `\n…[обрезано, всего ${s.length} символов]` : s);
const fence = (s, lang = '') => ['```' + lang, s.replace(/```/g, "'''"), '```'];
const time = (ts) => (ts ? new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Yekaterinburg' }) : '');

/** Краткое, но содержательное описание вызова инструмента. */
function describeTool(name, inp = {}) {
  const short = name.replace(/^mcp__[^_]+(?:_[^_]+)*?__/, '');
  const head = `**🔧 ${short}**${inp.description ? ` — ${inp.description}` : ''}`;
  const body = [];
  if (inp.command) body.push(...fence(clip(inp.command, 1200), name === 'PowerShell' ? 'powershell' : 'bash'));
  else if (name === 'Edit') {
    body.push(`Файл: \`${inp.file_path}\``);
    body.push(...fence(`- ${clip(inp.old_string ?? '', 500).split('\n').join('\n- ')}\n+ ${clip(inp.new_string ?? '', 700).split('\n').join('\n+ ')}`, 'diff'));
  } else if (name === 'Write') {
    body.push(`Файл: \`${inp.file_path}\` (${(inp.content ?? '').split('\n').length} строк)`);
    body.push(...fence(clip(inp.content ?? '', 900)));
  } else if (name === 'Read') body.push(`Файл: \`${inp.file_path}\`${inp.offset ? `, строки с ${inp.offset}` : ''}`);
  else if (name === 'Agent') {
    body.push(`Агент: ${inp.subagent_type ?? 'general-purpose'} — ${inp.description ?? ''}`);
    body.push(...fence(clip(inp.prompt ?? '', 2500)));
  } else if (short === 'update_plan') {
    if (inp.items) body.push(inp.items.map((i, k) => `${k + 1}. ${i.content}`).join('\n'));
    else return null; // переходы по шагам плана — шум
  } else if (short === 'browser_batch') {
    body.push(inp.actions.map((a) => `- ${a.name}: ${clip(JSON.stringify(a.input), 300)}`).join('\n'));
  } else {
    const json = JSON.stringify(inp, null, 1);
    if (json && json !== '{}') body.push(...fence(clip(json, 700), 'json'));
  }
  return [head, '', ...body].join('\n');
}

const out = [
  `# ${title}`,
  '',
  'Собрано из официального экспорта сессии скриптом `scripts/transcript-to-md.mjs`. Показаны сообщения пользователя, ответы модели, вызовы инструментов с аргументами и (свёрнуто) их результаты. Опущены: служебные system-подсказки, описания инструментов, скрытые рассуждения модели, бинарные скриншоты. Длинные фрагменты обрезаны, email и пути профиля скрыты. Время — по часам пользователя (GMT+5).',
  '',
];
let turn = 0;

for (const x of lines) {
  if (x.isMeta) continue;
  if (x.type === 'user' && x.message) {
    const c = x.message.content;
    const parts = typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : [];
    for (const part of parts) {
      if (part.type === 'text') {
        const text = stripSystem(part.text);
        if (!text) continue;
        if (/^This session is being continued from a previous conversation/.test(text)) {
          out.push('---', '', '> ♻️ **Контекст диалога сжат автоматически.** Модель продолжила работу по краткому пересказу предыдущей части (сам пересказ опущен).', '');
          continue;
        }
        if (/<agent-message|\[Subagent hand-back\]/.test(text)) {
          out.push('---', '', `## 🧪 Отчёт агента-тестировщика ${time(x.timestamp)}`, '', '<details><summary>показать отчёт</summary>', '', redact(text.replace(/<\/?agent-message[^>]*>/g, '').replace(/^\s{2}/gm, '')), '', '</details>', '');
          continue;
        }
        if (text === 'Tool loaded.' || /^<task-notification>/.test(text) || /^\[SYSTEM NOTIFICATION/.test(text)) continue;
        turn++;
        out.push('---', '', `## 👤 Пользователь · сообщение ${turn} · ${time(x.timestamp)}`, '', redact(text), '');
      } else if (part.type === 'image') {
        out.push('_[пользователь приложил скриншот]_', '');
      } else if (part.type === 'tool_result') {
        const body = Array.isArray(part.content)
          ? part.content.map((p) => (p.type === 'text' ? p.text : p.type === 'image' ? '[изображение]' : '')).join('\n')
          : String(part.content ?? '');
        const t = stripSystem(body);
        if (!t || /^Plan (shown|updated)/.test(t)) continue;
        out.push(`<details><summary>${part.is_error ? '⚠️ ошибка инструмента' : 'результат'}</summary>`, '', ...fence(redact(clip(t, 1500))), '', '</details>', '');
      }
    }
  } else if (x.type === 'assistant' && x.message) {
    for (const part of x.message.content ?? []) {
      if (part.type === 'text' && part.text.trim()) out.push(`### 🤖 Claude · ${time(x.timestamp)}`, '', redact(part.text.trim()), '');
      else if (part.type === 'tool_use') {
        const d = describeTool(part.name, part.input);
        if (d) out.push(redact(d), '');
      }
    }
  }
}
fs.writeFileSync(output, out.join('\n'));
console.log('written', output, out.length, 'lines,', turn, 'user messages');
