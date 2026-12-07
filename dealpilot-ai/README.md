# DealPilot AI — Enterprise Sales & Revenue Intelligence Platform

DealPilot AI is an enterprise B2B CRM, Sales Pipeline, Revenue Forecasting, and AI Sales Assistant web application built with React, TypeScript, Tailwind CSS, Recharts, Express/Serverless API routes, and Google Gemini AI.
  Link : https://dealpilot-ai-navy.vercel.app/

## Core Modules

- **Executive Dashboard**: Live-calculated KPIs, 6 interactive Recharts analytics charts, recent activity feed, and upcoming follow-ups.
- **Lead Management**: Full CRUD, multi-faceted filtering, sorting, CSV import/export, lead detail drawer, and one-click lead conversion into Accounts & Opportunities.
- **Enterprise Account Management**: Company profiles, technology stacks, relationship health, stakeholder authority mapping, active deals, and interaction history.
- **Sales Pipeline (Kanban)**: 7-stage interactive Kanban board with drag-and-drop and stage controls, weighted pipeline calculation (`Deal Value × Win Probability`), filters, and deal detail drawers.
- **AI Sales Assistant (Google Gemini)**: Server-side AI tools for Lead Scoring, B2B Email Generation, Opportunity Deal Strategy, Meeting Summary & Action Items, and Account Research Briefs — with persistent interaction history and transparent offline demo fallback when `GEMINI_API_KEY` is omitted.
- **Revenue Forecasting**: Dynamic monthly & quarterly forecasts with Conservative, Most-Likely, and Best-Case scenarios against sales targets.
- **Activities & Meetings**: Multi-timezone scheduler, overdue follow-up alerts, agenda calendar & table views, and completion tracking.
- **Reports & Analytics**: 7 live CRM reports with date-range filtering and CSV export.
- **Settings**: User profile, company configuration, sales targets, INR (₹) / USD ($) currency switching, Light/Dark theme, JSON backup/restore, and demo data reset.

---

## 1. Running Locally

```bash
# Install dependencies
npm install

# Copy environment variables template
cp .env.example .env

# Add your GEMINI_API_KEY in .env (optional: omit to test offline demo mode)
# Optionally add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for Supabase sync

# Start full-stack dev server (port 3000)
npm run dev
```

Open `http://localhost:3000`.

### Optional Supabase Table Schema

If you want cloud persistence via Supabase instead of browser `localStorage`, create this table in your Supabase SQL editor:

```sql
create table if not exists public.dealpilot_workspaces (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
```

---

## 2. Pushing to GitHub

```bash
git init
git add .
git commit -m "Initial commit: DealPilot AI Enterprise Sales Platform"
git branch -M main
git remote add origin https://github.com/<your-username>/dealpilot-ai.git
git push -u origin main
```

---

## 3. Deploying on Vercel

1. Sign in to [Vercel](https://vercel.com) and click **Add New Project**.
2. Import your `dealpilot-ai` GitHub repository.
3. Vercel automatically detects `vercel.json` (`npm run build`, output directory `dist`, serverless function `/api/ai/assistant.ts`).
4. Add Environment Variables under **Project Settings → Environment Variables**:
   - `GEMINI_API_KEY`: Your server-side Google Gemini API key (never exposed to browser code).
   - *(Optional)* `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`: For cloud Supabase persistence.
5. Click **Deploy**.
6. Verify the live deployment by opening the Dashboard, moving a deal in Sales Pipeline, testing CSV Export in Leads, and running a prompt in the **AI Sales Assistant**.
