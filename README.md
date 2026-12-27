# Cadence

A minimal, fast to-do task manager built with **React 19**, **Vite 6**, **Tailwind CSS v4**, and optional **Supabase** cloud sync. Designed with a warm off-white and orange theme (plus dark mode) and offline-first `localStorage` persistence.

## Features

- **Smart views:** Inbox, Today, Upcoming, Priority, and Completed with live counters.
- **Categories & priorities:** Organize tasks across Work, Personal, Study, and Errands with High, Medium, and Low priority indicators and live priority balance bars.
- **Subtasks & notes:** Expand any task to add notes and a nested subtask checklist.
- **Focus timer:** Built-in Pomodoro (`25:00` Focus / `5:00` Break) linkable to any task.
- **Fast workflow:** Double-click inline editing, drag-and-drop manual ordering, search across titles and notes, sorting (Manual, Due date, Priority, Newest), bulk complete/clear with Undo toast.
- **Optional Supabase sync:** Email/password auth with Row Level Security (RLS) so each user only reads and writes their own tasks. Works offline without Supabase configured.
- **Backup:** Export and import tasks as validated JSON files (1 MB size cap, strict schema normalization).
- **Theme:** Minimal off-white & orange light theme and warm charcoal & orange dark theme.

## Snapshots

> Add your screenshots to a `docs/` folder and link them below:
>
> | Light Mode | Dark Mode |
> | :---: | :---: |
> | `docs/light-mode.png` | `docs/dark-mode.png` |

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `N` | Focus the new task input |
| `/` | Focus search |
| `F` | Start / pause the Focus timer |
| `Esc` | Cancel inline edit or close the sync dialog |

## Installation

### Prerequisites

- Node.js 18+ (tested with Node 24)
- npm 9+

### Setup

```bash
git clone https://github.com/aryansawant1012/cadence-tasks.git
cd cadence-tasks
npm install
```

### Run locally

```bash
npm run dev      # Start Vite dev server at http://localhost:5173
npm run build    # Create production build in dist/
npm run preview  # Preview the production build locally
npm test         # Run unit & security validation tests
```

## Connecting Supabase (Optional)

The app runs in **local-only mode** out of the box using `localStorage`. To enable cross-device cloud sync with your own Supabase project:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard and run [`supabase/schema.sql`](supabase/schema.sql).
   - Creates `public.cadence_tasks` with constraints, an index, an `updated_at` trigger, and strict RLS policies (`auth.uid() = user_id`).
3. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
4. Fill in **your own** project URL and publishable key in `.env` (never commit `.env`):
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
   ```
5. Restart `npm run dev`.
6. Click **Sign in to sync** in the sidebar to create an account or sign in.

## Security Notes

- `.env` and local secret files are excluded via `.gitignore`. **No Supabase credentials or project IDs are stored in this repository.**
- Never place a `service_role` key in client-side `.env` files — only use the browser-safe **publishable** (`sb_publishable_...`) or `anon` key.
- Includes a `Content-Security-Policy` meta tag, `referrer: no-referrer`, strict JSON import size/count/length/date validation, duplicate ID deduplication, and zero `innerHTML` / `dangerouslySetInnerHTML` sinks.
- All database access is scoped per authenticated user via Supabase **Row Level Security (RLS)**.

## License

Released under the [MIT License](LICENSE).
