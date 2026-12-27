# CodeBuddy — Digital Coding Notebook

A mobile-responsive, full-stack coding productivity and streak management platform built with **React 18 + TypeScript + Vite + Tailwind CSS + Recharts + Supabase** (Auth, Postgres, Storage, Edge Functions, Cron, Web Push).

This is a **new project** created inside the workspace while preserving the original `index.html`, `style.css` and `game.js` ("Knight's Valor") untouched.

## Features

- **Paper & Pencil theme** — warm cream pages, ruled lines, margin rule, notebook tabs, sticky notes, hand-drawn underlines/dividers, light & dark modes, pencil-style animations.
- **Authentication & privacy** — Supabase Auth (sign up, sign in, password reset, profile/avatar, account settings); every table and storage object restricted by RLS to `auth.uid()`.
- **My Coding Platforms** — searchable picker with LeetCode, GeeksforGeeks, CodeChef, Codeforces, HackerRank, AtCoder, Coding Ninjas, HackerEarth, Other; connect/remove multiple platforms; manual progress logging; verified automatic sync for LeetCode (total solved, current/longest streak, submission calendar), CodeChef (problems solved, contests participated, rank), GeeksforGeeks (problems solved, coding score), and Codeforces (accepted submissions); no platform passwords, no fake statistics.
- **Smart reminders** — Everyday or specific weekdays (Mon–Sun multi-select), default 8:30 PM, default `Asia/Kolkata`, customizable time & timezone; server-side cron checks real activity for the user's local day, skips if solved, dedupes per user per local day.
- **Browser Push Notifications** — Web Push API + Service Worker (`public/sw.js`) + VAPID keys + private per-user subscription storage; permission requested only on explicit opt-in; denied/unsupported states handled; clicking opens the CodeBuddy dashboard.
- **In-app notifications** — notification bell with unread counter, persistent panel (realtime), mark read / mark all read / delete, empty state, milestone & reminder messages; no email notifications anywhere.
- **Notification settings** — Browser push & in-app toggles, permission status, schedule/timezone controls, Send Test Notification.
- **Coding Basics** — C, C++, Java, Python, JavaScript; 10 categories each; searchable, clickable method cards with description, syntax, parameters, return value, example and expected output. Reference only (no compiler/challenges).
- **My Certificates** — private storage vault (PDF, JPG, JPEG, PNG up to 10 MB), upload (mobile & desktop), title/organization/date/description, paper-card grid, preview, download, edit, delete, dashboard count.
- **Streaks** — current, longest, previous longest, today's status, rolling 7-day activity chart (exact daily submission counts from LeetCode’s official calendar plus logged solves, oldest left and today rightmost), positive motivational messages when a streak breaks, and 7/30/100-day milestone badges/celebrations.

## Quick start

```bash
cd codebuddy
npm install
cp .env.example .env   # fill in your Supabase project URL, anon key and VAPID public key
npm run dev
```

Set up the database, Edge Functions, VAPID secrets and cron by following [`supabase/README.md`](./supabase/README.md).

### Environment variables

Client (`.env`, safe to expose):
- `VITE_SUPABASE_URL` — your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — your Supabase anon/publishable key
- `VITE_VAPID_PUBLIC_KEY` — public VAPID key from `npx web-push generate-vapid-keys`

Server-only (Supabase Edge Function secrets — **never** put in frontend `.env`):
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`

## Scripts

- `npm run dev` — development server (http://localhost:5173)
- `npm run build` — TypeScript check + production bundle
- `npm test` — unit tests (date/timezone, streak math, reference data, platforms)
- `npm run preview` — serve the built app

## Notes & limitations

- Web Push requires HTTPS (or localhost), a configured VAPID key pair, browser permission, and a supported browser. Delivery depends on browser/OS push services.
- Scheduled reminders require `node scripts/setup-cron-auth.mjs`, `supabase/setup_cron.sql`, and the deployed `daily-reminder-check` function.
- Automatic sync (every 30 minutes) is available for LeetCode (`submitStatsGlobal` + `userCalendar`), Codeforces (accepted submissions), CodeChef (problems solved, contests participated, rank), and GeeksforGeeks (problems solved, coding score). All other platforms use verified manual logging.
- No email notifications, no Take a Break / 2048 game, no online compiler or practice arena.
- Email verification is currently disabled in this Supabase project because Supabase's built-in email provider is capped at 2 emails/hour project-wide (`over_email_send_rate_limit`). To re-enable **Confirm email**, first configure custom SMTP in Dashboard → Authentication → Emails → SMTP Settings, then raise the email limit under Authentication → Rate Limits.

