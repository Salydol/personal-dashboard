import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KEYS, clearAllAppData, getStorageWarning, usePersistentState } from './lib/storage.ts';
import { todayISO, type ISODate } from './lib/date.ts';
import { agePrior, calcAge, zodiacSign, type Profile } from './lib/profile.ts';
import type { Habit, HabitLog } from './lib/habits.ts';
import type { DayFun } from './lib/fun.ts';
import {
  initialAdaptState, normalizeAdaptState, recordInterestChange, recordOpen, resetAdaptation, toggleVote,
  type AdaptState, type Signal,
} from './lib/adaptation.ts';
import { rankNews } from './lib/ranking.ts';
import { useNews } from './lib/useNews.ts';
import { Header, DayBar } from './components/Header.tsx';
import { ProfileDialog } from './components/ProfileDialog.tsx';
import { CalendarTile } from './components/CalendarTile.tsx';
import { HabitsTile } from './components/HabitsTile.tsx';
import { DayTile } from './components/DayTile.tsx';
import { FunTile } from './components/FunTile.tsx';
import { NewsTile } from './components/NewsTile.tsx';
import { AdaptationTile } from './components/AdaptationTile.tsx';
import { Toasts, type Toast } from './components/Toasts.tsx';

export interface Settings {
  useAgePrior: boolean;
}

function normalizeProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Profile;
  if (typeof p.birthDate !== 'string' || !Array.isArray(p.interests)) return null;
  return { name: typeof p.name === 'string' ? p.name : '', birthDate: p.birthDate, interests: p.interests };
}

export default function App() {
  const [profile, setProfile] = usePersistentState<Profile | null>(KEYS.profile, null, normalizeProfile);
  const [habits, setHabits] = usePersistentState<Habit[]>(KEYS.habits, [], (r) => (Array.isArray(r) ? (r as Habit[]) : []));
  const [habitLog, setHabitLog] = usePersistentState<HabitLog>(KEYS.habitLog, {}, (r) => (r && typeof r === 'object' ? (r as HabitLog) : {}));
  const [fun, setFun] = usePersistentState<Record<ISODate, DayFun>>(KEYS.fun, {}, (r) => (r && typeof r === 'object' ? (r as Record<ISODate, DayFun>) : {}));
  const [adapt, setAdapt] = usePersistentState<AdaptState>(KEYS.adaptation, initialAdaptState(), normalizeAdaptState);
  const [settings, setSettings] = usePersistentState<Settings>(KEYS.settings, { useAgePrior: true });

  // «Сегодня» обновляется, если вкладка открыта через полночь.
  const [today, setToday] = useState(todayISO());
  useEffect(() => {
    const t = setInterval(() => setToday(todayISO()), 60_000);
    return () => clearInterval(t);
  }, []);
  const [selectedDate, setSelectedDate] = useState<ISODate>(today);
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      setSelectedDate((d) => (d === prevToday.current ? today : d));
      prevToday.current = today;
    }
  }, [today]);

  const [profileOpen, setProfileOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((list) => [...list.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), t.action ? 7000 : 4000);
  }, []);
  const dismissToast = useCallback((id: string) => setToasts((l) => l.filter((x) => x.id !== id)), []);

  const news = useNews();

  const age = profile ? calcAge(profile.birthDate) : null;
  const sign = profile ? zodiacSign(profile.birthDate) : null;
  const prior = age != null ? agePrior(age) : null;

  const [now, setNow] = useState(() => new Date());
  useEffect(() => setNow(new Date()), [news.data]);

  const ranked = useMemo(() => {
    if (!news.data || !profile) return [];
    return rankNews(news.data.items, {
      interests: profile.interests,
      params: adapt.params,
      agePrior: settings.useAgePrior && prior ? prior.weights : null,
      ageLabel: prior?.group,
      now,
    });
  }, [news.data, profile, adapt.params, settings.useAgePrior, prior, now]);

  const saveProfile = (p: Profile) => {
    const before = profile?.interests ?? [];
    setProfile(p);
    if (profile) {
      setAdapt((s) => recordInterestChange(s, before, p.interests));
      const changed = before.join() !== p.interests.join();
      pushToast({ text: changed ? 'Интересы обновлены — подборка новостей пересчитана' : 'Профиль сохранён' });
    } else {
      pushToast({ text: 'Профиль создан. Подборка новостей собрана по вашим интересам.' });
    }
    setProfileOpen(false);
  };

  const onVote = (signal: Signal) => {
    const prev = adapt.votes[signal.articleId];
    setAdapt((s) => toggleVote(s, signal));
    const undone = prev?.kind === signal.kind;
    if (undone) pushToast({ text: 'Отметка снята — её влияние убрано' });
    else if (signal.kind === 'dislike') {
      pushToast({
        text: 'Скрыли новость и понизили похожие',
        action: { label: 'Отменить', run: () => setAdapt((s) => toggleVote(s, signal)) },
      });
    } else pushToast({ text: 'Учли: похожие новости поднимутся выше' });
  };

  const onOpen = (signal: Signal) => setAdapt((s) => recordOpen(s, signal));

  const onResetAdaptation = () => {
    const snapshot = adapt;
    setAdapt(resetAdaptation());
    pushToast({ text: 'Адаптация сброшена: отметки и выученные веса очищены', action: { label: 'Вернуть', run: () => setAdapt(snapshot) } });
  };

  const onResetAll = () => {
    clearAllAppData();
    window.location.reload();
  };

  const storageWarning = getStorageWarning();
  const needsProfile = !profile;

  return (
    <div className="app">
      <Header profile={profile} age={age} sign={sign} today={today} onEditProfile={() => setProfileOpen(true)} />
      <DayBar selected={selectedDate} today={today} onChange={setSelectedDate} />
      {storageWarning && <div className="banner banner--warn" role="alert">{storageWarning}</div>}

      <main className="grid" inert={needsProfile || profileOpen}>
        <DayTile area="day" day={selectedDate} today={today} profile={profile} sign={sign} onCreateProfile={() => setProfileOpen(true)} />
        <CalendarTile area="cal" selected={selectedDate} today={today} onSelect={setSelectedDate} habits={habits} log={habitLog} fun={fun} birthDate={profile?.birthDate ?? null} />
        <HabitsTile
          area="habits"
          day={selectedDate}
          today={today}
          habits={habits}
          log={habitLog}
          setHabits={setHabits}
          setLog={setHabitLog}
          onSelectDay={setSelectedDate}
          pushToast={pushToast}
        />
        <FunTile area="fun" day={selectedDate} today={today} fun={fun} setFun={setFun} onGoToday={() => setSelectedDate(today)} />
        <NewsTile
          area="news"
          news={news}
          ranked={ranked}
          profile={profile}
          adapt={adapt}
          onVote={onVote}
          onOpen={onOpen}
          onEditInterests={() => setProfileOpen(true)}
        />
        <AdaptationTile
          area="adapt"
          profile={profile}
          adapt={adapt}
          ranked={ranked}
          prior={prior}
          settings={settings}
          setSettings={setSettings}
          onEditInterests={() => setProfileOpen(true)}
          onReset={onResetAdaptation}
        />
      </main>

      <footer className="footer">
        <p>
          Новости — реальные материалы из открытых RSS-лент; ссылки ведут на сайты источников.
          Гороскоп, Таро и установка дня — развлекательный контент и не являются прогнозом.
        </p>
        <p>Данные хранятся только в этом браузере (localStorage).</p>
      </footer>

      {(needsProfile || profileOpen) && (
        <ProfileDialog
          initial={profile}
          firstRun={needsProfile}
          onSave={saveProfile}
          onClose={needsProfile ? undefined : () => setProfileOpen(false)}
          onResetAll={onResetAll}
        />
      )}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
