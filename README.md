<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/85c7cfea-d9e8-4a8b-9095-eb36f5c1c675

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Full-Stack Setup (Frontend + Backend + Supabase)

This project now supports cloud persistence via an Express backend and Supabase.

### 1. Install dependencies

```bash
npm install
```

### 2. Prepare Supabase table

Run this SQL in Supabase SQL Editor:

```sql
create table if not exists public.app_state (
   scope text not null,
   state_key text not null,
   payload jsonb,
   updated_at timestamptz not null default now(),
   primary key (scope, state_key)
);

create index if not exists idx_app_state_scope_updated_at
   on public.app_state (scope, updated_at desc);
```

### 3. Configure environment variables

Create `.env.local` in project root:

```env
# Existing AI key
GEMINI_API_KEY=your_gemini_api_key

# Backend URL used by frontend (same host if local)
VITE_AVATAR_API_BASE=http://localhost:8787

# Optional: app data scope (class id / tenant id)
VITE_APP_SCOPE=default

# Backend server port
AVATAR_SERVER_PORT=8787

# Supabase (server-side)
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY

# Optional table name
SUPABASE_STATE_TABLE=app_state
```

### 4. Run backend and frontend

Terminal 1:

```bash
npm run backend
```

Terminal 2:

```bash
npm run dev
```

### 5. Health check

Open:

```text
http://localhost:8787/api/health
```

If Supabase is configured correctly, response includes `"supabase": true`.
