// Превращает экспорт сессии Claude Code (transcript.jsonl) в читаемый Markdown.
// Личные данные (email, пути профиля) вырезаются. Использование:
//   node scripts/transcript-to-md.mjs <transcript.jsonl> <out.md>
import fs from 'node:fs';

const [, , input, output] = process.argv;
const lines = fs.readFileSync(input, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

const redact = (s) =>
  String(s)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email скрыт]')
    .replace(/C:[\/]+Users[\/]+[^\/\s"']+/gi, 'C:/Users/<user>');

const clip = (s, n) => (s.length > n ? s.slice(0, n) + ' …[обрезано]' : s);
const out = ['# История работы с AI (Claude Code)', '', 'Автоматически собрано из экспорта сессии скриптом `scripts/transcript-to-md.mjs`. Служебный контекст (system-подсказки, описания инструментов, содержимое скриншотов) опущен; длинные вызовы инструментов сокращены; email и пути профиля скрыты.', ''];

for (const x of lines) {
  if (x.type === 'user' && x.message) {
    const c = x.message.content;
    if (typeof c === 'string') {
      const text = c.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
      if (text) out.push('---', '', '## 👤 Пользователь', '', redact(text), '');
    } else if (Array.isArray(c)) {
      for (const part of c) {
        if (part.type === 'text') {
          const text = part.text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
          if (text) out.push('---', '', '## 👤 Пользователь', '', redact(text), '');
        } else if (part.type === 'tool_result') {
          const body = Array.isArray(part.content)
            ? part.content.filter((p) => p.type === 'text').map((p) => p.text).join('\n')
            : String(part.content ?? '');
          const t = body.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
          if (t) out.push('<details><summary>результат инструмента</summary>', '', '```', redact(clip(t, 1500)).replace(/```/g, "'''"), '```', '</details>', '');
        }
      }
    }
  } else if (x.type === 'assistant' && x.message) {
    for (const part of x.message.content ?? []) {
      if (part.type === 'text' && part.text.trim()) out.push('### 🤖 Claude', '', redact(part.text.trim()), '');
      else if (part.type === 'tool_use') {
        const inp = part.input ?? {};
        const summary = inp.description || inp.file_path || inp.command || inp.query || inp.url || inp.action || '';
        out.push(`> 🔧 **${part.name}** — ${redact(clip(String(summary).split('\n')[0], 200))}`, '');
      }
    }
  }
}
fs.writeFileSync(output, out.join('\n'));
console.log('written', output, out.length, 'lines');
