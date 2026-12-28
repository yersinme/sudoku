# Как подключить Supabase и Google

Пока ключей нет, сайт работает как раньше: без аккаунтов, рекорды в браузере.
Секретные ключи никому не присылайте. Их место только в настройках Vercel и в `.env.local`.

## 1. Проект и база

1. На https://supabase.com создайте проект (New project). Пароль базы сохраните у себя.
2. Откройте SQL Editor, вставьте весь файл `supabase/migrations/0001_accounts.sql`, нажмите Run.
   Должно появиться «Success». Запускать нужно один раз.
3. Так же выполните `supabase/migrations/0002_rooms.sql`, это таблицы комнат.
4. Затем `supabase/migrations/0003_battles.sql`, это таблицы и правила батла.
5. Затем `supabase/migrations/0004_friends.sql`, это друзья. В ответ появится строка
   «Друзья подключены».

## 2. Гостевой вход

В разделе Authentication:

1. Sign In / Providers: включите **Allow anonymous sign-ins** и **Allow manual linking**.
2. Rate Limits: включите **Enable IP address forwarding**. Иначе лимит новых гостей в час будет
   один на весь сайт, а не на каждого игрока.
3. URL Configuration:
   - Site URL: `https://sudoku-psi-ruby.vercel.app`
   - Redirect URLs: `https://sudoku-psi-ruby.vercel.app/auth/callback`
     и `http://localhost:3000/auth/callback`

## 3. Google (сейчас не нужен)

Кнопка входа через Google убрана из профиля, этот раздел можно пропустить.

1. На https://console.cloud.google.com создайте проект и заполните экран согласия
   (Google Auth Platform): название «Судоку», тип External. Затем опубликуйте его (Publish app),
   иначе войти смогут только тестовые пользователи.
2. Создайте Client ID: тип Web application. В Authorized redirect URIs впишите адрес из Supabase:
   Authentication, Sign In / Providers, Google, поле Callback URL.
   Он выглядит так: `https://xxxx.supabase.co/auth/v1/callback`
3. Скопируйте Client ID и Client Secret в эту же форму Google в Supabase, включите её и сохраните.

## 4. Ключи на Vercel

Vercel, проект sudoku, Settings, Environment Variables. Добавьте две переменные:

| Имя | Где взять в Supabase |
| --- | --- |
| `SUPABASE_URL` | Адрес проекта вида `https://xxxx.supabase.co` |
| `SUPABASE_SECRET_KEY` | Settings, API Keys, Secret keys, начинается с `sb_secret_` |

После этого: Deployments, последняя сборка, меню «…», Redeploy.

Для запуска на компьютере скопируйте `.env.example` в `.env.local` и впишите те же значения.

## 5. Проверка

1. Откройте «Профиль»: там должны быть ник и ID из 6 знаков.
2. Обновите страницу: ID не должен измениться.
