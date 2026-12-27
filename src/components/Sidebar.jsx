import { CATEGORIES } from "../lib/tasks.js";

const VIEWS = [
  {
    id: "inbox",
    label: "Inbox",
    icon: (
      <path d="M4 12h4l2 3h4l2-3h4M5 6h14l1 6v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6l1-6Z" />
    ),
  },
  {
    id: "today",
    label: "Today",
    icon: (
      <>
        <rect x="3" y="4" width="18" height="17" rx="2.5" />
        <path d="M8 2v4M16 2v4M3 10h18" />
      </>
    ),
  },
  {
    id: "upcoming",
    label: "Upcoming",
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
  },
  {
    id: "high",
    label: "Priority",
    icon: <path d="M5 3v18M5 4h11l-2.5 4.5L16 13H5" />,
  },
  {
    id: "completed",
    label: "Completed",
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="m8.5 12 2.4 2.4 4.8-5" />
      </>
    ),
  },
];

export function Sidebar({
  view,
  setView,
  category,
  setCategory,
  stats,
  categoryCounts,
  priorityCounts,
  timerMode,
  timerLabel,
  timerRunning,
  focusedTitle,
  syncStatus,
  userEmail,
  onOpenSync,
  onToggleTimer,
  onResetTimer,
  onSwitchMode,
  onExport,
  onImport,
}) {
  const countForView = (id) => {
    if (id === "inbox") return stats.active;
    if (id === "today") return stats.dueToday;
    if (id === "upcoming") return stats.upcoming;
    if (id === "high") return stats.high;
    return stats.done;
  };

  const maxP = Math.max(priorityCounts.high, priorityCounts.medium, priorityCounts.low, 1);

  return (
    <aside className="flex flex-col border-b border-[var(--rule)] bg-[var(--sidebar)] px-3.5 py-4 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r lg:px-4 lg:py-5">
      {/* Brand header */}
      <div className="mb-5 flex items-center justify-between px-1">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="brand-badge flex h-8 w-8 items-center justify-center rounded-lg text-white"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </div>
          <div>
            <div className="text-[15px] font-bold tracking-tight leading-tight text-[var(--ink)]">
              Cadence
            </div>
            <div className="text-[11px] font-medium text-[var(--ink-muted)]">
              Task workspace
            </div>
          </div>
        </div>
      </div>

      {/* Views with crisp SVG icons */}
      <nav aria-label="Task views" className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
        {VIEWS.map((item) => {
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`press-97 flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--surface)] font-semibold text-[var(--ink)] elev-xs border border-[var(--rule)]"
                  : "border border-transparent font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke={active ? "var(--accent)" : "currentColor"}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {item.icon}
                </svg>
                {item.label}
              </span>
              <span
                className={`tabular-nums rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--ink-muted)]"
                }`}
              >
                {countForView(item.id)}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Categories */}
      <div className="mt-5 hidden lg:block">
        <div className="mb-1.5 flex items-center justify-between px-2.5">
          <span className="text-[11px] font-semibold text-[var(--ink-muted)]">Categories</span>
          {category !== "all" && (
            <button
              type="button"
              onClick={() => setCategory("all")}
              className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>
        <div className="flex flex-col gap-0.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(active ? "all" : cat.id)}
                className={`press-97 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--surface)] font-semibold text-[var(--ink)] elev-xs border border-[var(--rule)]"
                    : "border border-transparent font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: cat.dot }}
                    aria-hidden="true"
                  />
                  {cat.label}
                </span>
                <span className="tabular-nums text-[11px] font-medium text-[var(--ink-muted)]">
                  {categoryCounts[cat.id] || 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Priority Mix mini-chart */}
      <div className="mt-5 hidden rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-3 elev-xs lg:block">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[var(--ink-muted)]">
          <span>Active balance</span>
          <span className="tabular-nums text-[var(--ink)]">{stats.active} open</span>
        </div>
        <div className="flex h-11 items-end gap-2" aria-hidden="true">
          {[
            { label: "H", val: priorityCounts.high, color: "#c2410c" },
            { label: "M", val: priorityCounts.medium, color: "#ea580c" },
            { label: "L", val: priorityCounts.low, color: "#fdba74" },
          ].map((b) => (
            <div key={b.label} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-7 w-full items-end rounded bg-[var(--surface-subtle)] p-0.5">
                <div
                  className="w-full rounded-sm transition-[height] duration-300"
                  style={{
                    height: `${b.val === 0 ? 12 : Math.max(20, Math.round((b.val / maxP) * 100))}%`,
                    backgroundColor: b.val === 0 ? "var(--rule-strong)" : b.color,
                  }}
                />
              </div>
              <span className="text-[10px] font-semibold text-[var(--ink-muted)]">
                {b.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Focus Timer card */}
      <div className="mt-4 rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-3 elev-xs lg:mt-auto">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[var(--ink-muted)]">Focus timer</span>
          <div className="flex gap-0.5 rounded-md bg-[var(--surface-subtle)] p-0.5">
            {["focus", "break"].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSwitchMode(m)}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold capitalize cursor-pointer ${
                  timerMode === m
                    ? "bg-[var(--surface)] text-[var(--ink)] elev-xs"
                    : "text-[var(--ink-muted)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="tabular-nums text-[26px] font-bold tracking-tight leading-tight text-[var(--ink)]">
          {timerLabel}
        </div>
        {focusedTitle && (
          <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--accent)]">
            {focusedTitle}
          </p>
        )}
        <div className="mt-2.5 flex gap-1.5">
          <button
            type="button"
            onClick={onToggleTimer}
            className="press-97 flex-1 rounded-lg bg-[var(--primary)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--primary-ink)] cursor-pointer hover:opacity-90"
          >
            {timerRunning ? "Pause" : "Start"}
          </button>
          <button
            type="button"
            onClick={onResetTimer}
            className="press-97 rounded-lg border border-[var(--rule-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Sync status + backup */}
      <div className="mt-3 hidden flex-col gap-2 lg:flex">
        <button
          type="button"
          onClick={onOpenSync}
          className="press-97 flex w-full items-center justify-between rounded-lg border border-[var(--rule)] bg-[var(--surface)] px-2.5 py-2 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                syncStatus === "synced"
                  ? "bg-[var(--success)]"
                  : syncStatus === "syncing"
                  ? "bg-[#d97706]"
                  : syncStatus === "error"
                  ? "bg-[var(--danger)]"
                  : "bg-[var(--ink-muted)]"
              }`}
              aria-hidden="true"
            />
            <span className="truncate">
              {userEmail ? userEmail : "Sign in to sync"}
            </span>
          </span>
        </button>

        <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[var(--ink-muted)]">
          <button
            type="button"
            onClick={onExport}
            className="hover:text-[var(--ink)] cursor-pointer"
          >
            Export JSON
          </button>
          <label className="hover:text-[var(--ink)] cursor-pointer">
            Import JSON
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={onImport}
            />
          </label>
        </div>
      </div>
    </aside>
  );
}
