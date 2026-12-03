# Humanly AI

**Humanly AI** is a dark-themed SaaS writing refinement workspace built with Next.js App Router, TypeScript, Tailwind CSS, Google Gemini (`@google/genai`), and Supabase. It refines stiff or overly mechanical drafts into clear, natural prose while preserving original meaning, names, numbers, and factual context.

> **Editorial Integrity:** Humanly AI does not make false AI-detector bypass claims or display fabricated detection scores. It focuses on genuine readability, cadence, clarity, and meaning preservation.

---

## Key Features

- **Side-by-Side Humanizer Studio (`/humanizer`)**
  - 5 writing modes: `Casual`, `Professional`, `Academic`, `Simple`, `Creative`
  - 3 rewriting strengths: `Light`, `Balanced`, `Strong`
  - Up to 3 clean rewrite variations per request (no explanatory filler)
  - Live word & character counters, copy to clipboard, clear, and `.txt` export
  - Staged loading/progress states and clear error handling for empty inputs, oversized inputs, rate limits, and quota exhaustion
- **Google Gemini Provider Abstraction (`src/lib/ai/`)**
  - Server-side `@google/genai` Interactions API integration (`gemini-4-hydrogen` default, configurable via `GEMINI_MODEL`)
  - Clean `HumanizerProvider` interface so additional providers can be added easily
  - Honest **Development Mock Mode** when `GEMINI_API_KEY` is omitted locally — clearly flagged in both the API response (`isMock: true`) and the UI banner
- **AI Content Detection Module (`/detector`, `/detector/history`)**
  - Dedicated modular analysis engine (`src/lib/detector/`) separate from the Gemini Humanizer — never uses Gemini alone as an AI detector
  - Supports pasted paragraphs, essays, bullet lists, numbered lists, short texts, and `.txt` / `.docx` file uploads with structure preservation
  - **Honest default mode:** Runs local **Heuristic Writing-Pattern Analysis** when no external validated detector is configured, clearly labeled as heuristic pattern analysis (omitting calibrated human-likelihood scores and including an explicit uncertainty warning)
  - **Optional external validated detector:** Supports custom HTTP detector endpoints (`DETECTOR_API_URL` + `DETECTOR_API_KEY`) or Hugging Face classification models (`HUGGINGFACE_API_KEY` + `HUGGINGFACE_DETECTOR_MODEL`)
  - **Consent-gated storage:** Submitted text is only saved to `public.detection_reports` (protected by RLS) when an authenticated user explicitly opts in
- **Supabase Auth, PostgreSQL & RLS (`supabase/migrations/`)**
  - Email/password login and signup (`/login`, `/signup`)
  - `profiles`, `rewrites`, and `usage` tables protected by strict Row Level Security (`auth.uid()`)
  - Dashboard (`/dashboard`) with daily quota meter, word metrics, and recent activity
  - Searchable, filterable Rewrite History (`/history`) with side-by-side comparison, TXT export, and delete
  - Account Settings (`/settings`) for display name and default mode/strength presets
- **100% Free Fair-Use Access (`src/lib/config/limits.ts`)**
  - Zero paid plans, subscriptions, or paywalls
  - Server-enforced fair-use daily quotas: 20/day for guests (signed `HttpOnly` cookie) and 100/day for free accounts (all configurable via env)
  - `/pricing` page details Guest Access vs. Free Account features

---

## Project Structure

```text
src/
  app/
    page.tsx                 # Landing page (hero, features, how it works, FAQ, footer)
    humanizer/page.tsx       # Side-by-side Humanizer Studio
    detector/page.tsx        # AI Content Detector (text, TXT, DOCX)
    detector/history/page.tsx # Opt-in Detection History
    dashboard/page.tsx       # Authenticated usage & recent activity dashboard
    history/page.tsx         # Searchable & deletable rewrite history
    settings/page.tsx        # Profile & default mode/strength settings
    pricing/page.tsx         # 100% Free Access overview (Guest vs Free Account)
    login/page.tsx           # Sign in page
    signup/page.tsx          # Create account page
    api/
      humanize/route.ts      # POST rewrite endpoint (Zod + rate limit + quota + AI)
      quota/route.ts         # GET active quota & AI runtime status
      history/route.ts       # GET search/filter history, DELETE clear all
      history/[id]/route.ts  # DELETE single rewrite entry
      profile/route.ts       # GET/PATCH user profile & default presets
  components/                # Reusable UI primitives, layout shell, and feature views
  lib/
    ai/                      # Gemini Interactions provider, mock provider, prompts
    config/limits.ts         # Single source of truth for quotas & input bounds
    quota/                   # Rate limiter, signed guest cookies, usage service
    supabase/                # SSR/browser clients and Next.js 16 proxy helper
    validation/humanize.ts   # Zod schemas
  proxy.ts                   # Next.js 16 request proxy for Supabase session refresh
supabase/
  migrations/
    001_initial_schema.sql   # Tables, RLS policies, triggers, atomic usage RPC
```

---

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

- **Without any API keys:** The app runs cleanly in **Development Mock Mode** for guests so you can test UI, validation, quotas, and API flows immediately. Mock outputs are explicitly labeled as simulated development output.
- **With Gemini AI:** Set `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/). Optionally set `GEMINI_MODEL` (defaults to `gemini-4-hydrogen`; `gemini-3.5-flash-lite` is also supported).
- **With Supabase Auth & History:** Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### 3. Run Supabase database migrations

Open your Supabase project's **SQL Editor** and run the migrations in order:

1. `supabase/migrations/001_initial_schema.sql` (`profiles`, `rewrites`, `usage`, RLS, triggers)
2. `supabase/migrations/002_grants_and_rls_verify.sql` (explicit `authenticated` role grants)
3. `supabase/migrations/003_detection_reports.sql` (`detection_reports` table, RLS, and `usage.detection_count`)

This creates:
- `public.profiles`, `public.rewrites`, and `public.usage`
- Row Level Security policies restricting all reads/writes/deletes to `auth.uid()`
- `handle_new_user()` trigger to auto-provision profiles on signup
- `increment_daily_usage(p_words)` RPC for atomic daily usage tracking

In Supabase **Authentication -> URL Configuration**, add your local and production callback URLs:
- `http://localhost:3000/auth/callback`
- `https://your-vercel-domain.vercel.app/auth/callback`

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Scripts & Verification

```bash
npm run typecheck   # TypeScript type checking (tsc --noEmit)
npm run lint        # ESLint checks
npm test            # Vitest unit & API route tests
npm run build       # Production Next.js build
```

---

## Deploying to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket and import it into **Vercel**.
2. Add the environment variables from `.env.example` in **Vercel Project Settings -> Environment Variables**:
   - `GEMINI_API_KEY` (required in production for real AI rewriting)
   - `GEMINI_MODEL` (optional, defaults to `gemini-4-hydrogen`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GUEST_QUOTA_SECRET` (a strong random 32+ character secret)
   - `NEXT_PUBLIC_APP_URL` (your `https://...vercel.app` URL)
   - Optional quota overrides (`GUEST_DAILY_REWRITE_LIMIT`, `FREE_DAILY_REWRITE_LIMIT`, `NEXT_PUBLIC_MAX_INPUT_CHARS`)
3. Deploy. Vercel runs `npm run build` automatically.
