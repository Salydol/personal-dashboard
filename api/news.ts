// Серверная функция для Vercel: на хостинге нет нашего Node-сервера (server/index.ts),
// поэтому /api/news обслуживается этой функцией. Логика та же — server/news.ts
// (кэш живёт, пока «тёплый» экземпляр функции не выгружен).
import { handleNewsRequest } from '../server/news.ts';

export default handleNewsRequest;
