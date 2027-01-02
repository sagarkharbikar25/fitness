<p align="center">
  <img src="./public/logo.svg" alt="RepDuo logo" width="220" />
</p>

<h3 align="center">Every Rep Moves You Forward</h3>
<p align="center">
  A supportive, login-less duo fitness web app where two friends share EXP, a coin wallet, and a streak that <strong>freezes instead of breaking</strong>.
</p>

<p align="center">
  <a href="https://fitness-navy-gamma-34.vercel.app"><strong>Live App (Vercel)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://drive.google.com/drive/folders/1FNfQCdMB6Rmd_egduQ_mvoHZ5amf2Q4b?usp=sharing"><strong>Submission Folder (Google Drive)</strong></a>
</p>

## Live Screenshots

| Home | Incoming Invite on Home | Nearby GPS Check |
| :---: | :---: | :---: |
| <img src="./public/screenshots/01-home.jpg" alt="RepDuo Home screen" width="240" /> | <img src="./public/screenshots/02-home-invite.jpg" alt="Incoming session invite card on Home" width="240" /> | <img src="./public/screenshots/03-gps-check.jpg" alt="Optional GPS nearby bonus check modal" width="240" /> |

| Live Session & Nearby Bonus | Rewards & Daily Cap |
| :---: | :---: |
| <img src="./public/screenshots/04-session-live.jpg" alt="Live duo session with timer and check-ins" width="240" /> | <img src="./public/screenshots/05-rewards.jpg" alt="Shared wallet and extra tasks" width="240" /> |

> **Submission links:**
> - **Live App:** https://fitness-navy-gamma-34.vercel.app (no login, no install required)
> - **Google Drive (demo video, one-page note, AI notes, ZIP):** https://drive.google.com/drive/folders/1FNfQCdMB6Rmd_egduQ_mvoHZ5amf2Q4b?usp=sharing

---

## Core Features

- **Login-less demo switcher:** Toggle instantly between **User 1** and **User 2** with no passwords or sign-up.
- **Duo pairing with invite code:** Create a 6-character code, share it, and pair up to unlock the linked-ring `DuoBadge` on both profiles.
- **Mutual-tap Start Session:** Either member starts a session (valid for **5 minutes**, **first-come first-served** FIFO queue protected by Postgres unique index `one_open_session`).
- **Accept directly on Home:** Incoming session requests appear right on the Home screen with a live countdown and one-tap **Accept & join session**.
- **Streak counts on mutual start:** As soon as both members tap Start/Join, the duo streak increments `+1` immediately (no waiting until End session).
- **Optional GPS nearby bonus:** Checks once if both members are within **100 m** (`+5 EXP` per member). Remote duos always work, and temporary coordinates in `session_locations` are **deleted immediately** after the distance check.
- **Shared EXP & team level:** Shared EXP never decreases. Completing a rewarded session (`≥ 10 min`, auto-end at `90 min`) awards `+10 EXP` and `+10 coins` per member.
- **Shared coin wallet & daily cap:** Auto-claimed daily check-in (`+30 coins/member`), session rewards (`+10 coins/member`), and up to 3 extra tasks/day (`+5 coins` each). Enforced atomically by the `award_coins` Postgres RPC (`110` coin daily duo cap).
- **24-hour streak freeze & fair restore:** Missing one day freezes the streak for 24 hours (anchored to the `03:00` local cutoff). Restores follow rising costs (`Free`, `1,000`, `2,000`, `2,000`, `3,000`), one restore per ISO week, and **70/30** (one missed), **50/50** (both missed), or **Buddy Cover it (100%)** ledger splits via the atomic `restore_streak` RPC.
- **Preset cheers:** Send one supportive preset cheer per day after a session ends (no free text).
- **Real-time cross-tab sync:** Supabase Realtime `postgres_changes` plus a lightweight 2s live sync during open sessions (5s otherwise) with stale-response protection.
- **Polished mobile-first UX:** Structural skeleton loader, optimistic UI with rollback, zero-CLS floating toast, empty-state guidance, and full-bleed responsive layout for any phone (`≤ 430px`) with safe-area insets. On desktop, renders inside a centered **390×844** phone frame.

---

## Design Theme

| Token | Value | Usage |
|---|---|---|
| Background | `#050706` | App background |
| Glow | `#101A10` | Subtle top radial wash |
| Cards | `#0E1410` → `#151F16` | Card gradient surfaces |
| Accent | `#B7FF00` | Primary actions, badges, active tab, progress |
| Main text | `#F4F7F2` | Primary copy & numbers |
| Secondary text | `#A4AEA5` | Supporting labels & captions |
| Button text | `#101800` | Text on lime buttons |
| Borders | `rgba(255,255,255,0.09)` | Soft card hairlines |
| Font | `Manrope` (`next/font/google`) | Approved fallback for Gilroy |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 3 |
| Backend | Next.js Route Handlers (`app/api/...`) |
| Database & RPC | Supabase (Postgres, RLS, `award_coins`, `restore_streak`) |
| Real-time | Supabase Realtime (`postgres_changes`) + 2s active-session sync |
| Date / Time | Luxon (`03:00` local logical day & ISO week math) |
| Icons & Font | Lucide React, Manrope (`next/font/google`) |
| Location | Browser Geolocation API (one-time haversine check, zero history) |
| Hosting | Vercel (HTTPS required for Geolocation) |

---

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your Supabase project keys:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   ```
   *(If `.env.local` is omitted, the app automatically runs on a local gitignored `.local-demo-db.json` fallback store.)*

3. **Initialize Supabase database**
   Open Supabase **SQL Editor** and run in order:
   - `supabase/schema.sql` (creates all 10 tables, indexes, RLS policies, RPC functions, and Realtime publication)
   - `supabase/seed.sql` (seeds `User 1` and `User 2`)

4. **Verify & run**
   ```bash
   npm run typecheck
   npm run test:logic
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Deploy to Vercel

1. Push this repository to GitHub (`.env.local` is ignored by `.gitignore`).
2. Import the repository in **Vercel**.
3. Add the 3 environment variables in **Project Settings → Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy. Verify HTTPS, no login prompt, and browser GPS permission on the live URL.

---

## Judge Demo Flow

1. Open the app — notice the dark/lime palette and centered phone frame on desktop.
2. On **User 1**, tap **Create duo** and copy the 6-character invite code.
3. Switch to **User 2** (top-right pill) and join with the code. The linked-ring badge appears on both profiles.
4. Daily check-in coins (`+30` each) auto-claim to the shared wallet.
5. Start a session on **User 1** (GPS explainer appears before the browser pop-up).
6. Switch to **User 2** — accept directly from the **Accept & join session** card on **Home**. Streak immediately increments `+1` and both tabs sync live.
7. Explore **Rewards** (extra tasks & daily cap bar), **Streak** (freeze rules, 70/30 split, Cover it), and **Info** (rules summary, quick start, and **Reset demo**).

---

## Known Limitations

- **Login-less demo:** The API trusts `profileId` in the request so judges can switch between User 1 and User 2 instantly.
- **Public read RLS on demo tables:** `duos`, `duo_members`, `sessions`, `session_checkins`, `coin_ledger`, and `cheers` allow read-only `anon` select for Realtime. `session_locations`, `daily_claims`, `restores`, and `profiles` have no `anon` policy.
- **GPS proves nearness only:** Confirms both members were within 100 m at check-in, not exercise form or duration.
- **Shared demo reset:** **Reset demo** clears all duo data in the database.

---

## Credits

- **Font:** [Manrope](https://fonts.google.com/specimen/Manrope) via Google Fonts (`next/font/google`)
- **Icons:** [Lucide](https://lucide.dev/) (`lucide-react`)
- **Frameworks & Libraries:** Next.js, React, Tailwind CSS, Supabase JS, Luxon
