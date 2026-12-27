import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sidebar } from "./components/Sidebar.jsx";
import { SyncModal } from "./components/SyncModal.jsx";
import { TaskRow } from "./components/TaskRow.jsx";
import { fetchRemoteTasks, isSupabaseConfigured, supabase, syncTasksToRemote } from "./lib/supabase.js";
import {
  CATEGORIES,
  MAX_IMPORT_BYTES,
  MAX_TITLE_LEN,
  addSubtask,
  addTask,
  clearCompleted,
  deleteSubtask,
  deleteTask,
  filterAndSortTasks,
  getStats,
  normalizeTask,
  parseImportedTasks,
  reorderTasks,
  restoreTask,
  todayIso,
  toggleAllTasks,
  toggleSubtask,
  toggleTask,
  updateTaskNote,
  updateTaskTitle,
} from "./lib/tasks.js";

const STORAGE_KEY = "cadence-tasks.v1";
const THEME_KEY = "cadence-theme";

const VIEW_TITLES = {
  inbox: "Inbox",
  today: "Today",
  upcoming: "Upcoming",
  high: "Priority",
  completed: "Completed",
};

const formatTimer = (sec) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const greetingLabel = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

function CompletionRing({ pct }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <div className="relative flex h-13 w-13 shrink-0 items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 48 48" className="h-13 w-13 -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--rule)" strokeWidth="4.5" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="var(--success)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 280ms cubic-bezier(0.23, 1, 0.32, 1)" }}
        />
      </svg>
      <span className="tabular-nums absolute text-[11px] font-bold text-[var(--ink)]">{pct}%</span>
    </div>
  );
}

export default function App() {
  const [tasks, setTasks] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("modern-tasks.v1");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeTask).filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  const [storageError, setStorageError] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  // Supabase auth & sync state
  const [user, setUser] = useState(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState("local"); // local | syncing | synced | error
  const [syncError, setSyncError] = useState("");
  const remoteLoadedRef = useRef(false);
  const syncTimerRef = useRef(null);

  const [view, setView] = useState("inbox");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("manual");
  const [query, setQuery] = useState("");
  const [focusedTaskId, setFocusedTaskId] = useState(null);

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [dueDate, setDueDate] = useState("");
  const [newCategory, setNewCategory] = useState("none");
  const [titleError, setTitleError] = useState("");

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const dragIdRef = useRef(null);
  const inputRef = useRef(null);
  const searchRef = useRef(null);

  const [timerMode, setTimerMode] = useState("focus");
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const today = todayIso();

  const showToast = useCallback((message, onUndo = null) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, onUndo });
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  }, []);

  // Persist locally on every change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [tasks]);

  // Listen to Supabase Auth session
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.user) {
        remoteLoadedRef.current = false;
        setSyncStatus("local");
        setSyncError("");
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Pull from Supabase on sign-in
  const pullFromCloud = useCallback(async () => {
    if (!supabase || !user) return;
    setSyncStatus("syncing");
    setSyncError("");
    const { data, error } = await fetchRemoteTasks();
    if (error) {
      setSyncStatus("error");
      setSyncError(error.message);
      return;
    }
    if (data && data.length > 0) {
      setTasks(data);
    } else if (tasks.length > 0) {
      const { error: pushErr } = await syncTasksToRemote(tasks, user.id);
      if (pushErr) {
        setSyncStatus("error");
        setSyncError(pushErr.message);
        return;
      }
    }
    remoteLoadedRef.current = true;
    setSyncStatus("synced");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!user) return;
    pullFromCloud();
  }, [user, pullFromCloud]);

  // Debounced push to Supabase when signed in and initial load finished
  useEffect(() => {
    if (!user || !remoteLoadedRef.current) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(async () => {
      setSyncStatus("syncing");
      const { error } = await syncTasksToRemote(tasks, user.id);
      if (error) {
        setSyncStatus("error");
        setSyncError(error.message);
      } else {
        setSyncStatus("synced");
        setSyncError("");
      }
    }, 650);
    return () => clearTimeout(syncTimerRef.current);
  }, [tasks, user]);

  // Theme application without transition smear
  useEffect(() => {
    document.documentElement.classList.add("theme-switching");
    document.documentElement.setAttribute("data-theme", theme);
    void document.documentElement.offsetHeight;
    requestAnimationFrame(() => document.documentElement.classList.remove("theme-switching"));
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage error.
    }
  }, [theme]);

  // Focus timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          const nextMode = timerMode === "focus" ? "break" : "focus";
          setTimerMode(nextMode);
          showToast(timerMode === "focus" ? "Focus session complete" : "Break complete");
          return nextMode === "focus" ? 25 * 60 : 5 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, timerMode, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        setTimerRunning((r) => !r);
      } else if (e.key === "Escape" && syncOpen) {
        setSyncOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [syncOpen]);

  const stats = useMemo(() => getStats(tasks, today), [tasks, today]);
  const categoryCounts = useMemo(() => {
    const counts = Object.create(null);
    tasks.forEach((t) => {
      if (!t.completed && t.category !== "none") {
        counts[t.category] = (counts[t.category] || 0) + 1;
      }
    });
    return counts;
  }, [tasks]);

  const priorityCounts = useMemo(() => {
    const p = { high: 0, medium: 0, low: 0 };
    tasks.forEach((t) => {
      if (!t.completed) p[t.priority] = (p[t.priority] || 0) + 1;
    });
    return p;
  }, [tasks]);

  const visibleTasks = useMemo(
    () => filterAndSortTasks(tasks, { view, category, query, sort, today }),
    [tasks, view, category, query, sort, today]
  );

  const focusedTask = tasks.find((t) => t.id === focusedTaskId);
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleError("Enter a task title before adding.");
      inputRef.current?.focus();
      return;
    }
    setTitleError("");
    setTasks((prev) => addTask(prev, title, priority, dueDate, newCategory));
    setTitle("");
    setDueDate("");
    setPriority("medium");
    setNewCategory("none");
    if (view === "completed") setView("inbox");
    inputRef.current?.focus();
  };

  const handleDelete = (id) => {
    const result = deleteTask(tasks, id);
    if (!result.removed) return;
    if (focusedTaskId === id) setFocusedTaskId(null);
    setTasks(result.tasks);
    showToast(`Deleted “${result.removed.title}”`, () =>
      setTasks((prev) => restoreTask(prev, result.removed, result.index))
    );
  };

  const handleClearDone = () => {
    const result = clearCompleted(tasks);
    if (result.removed.length === 0) return;
    const previous = tasks;
    setTasks(result.tasks);
    showToast(
      `Cleared ${result.removed.length} completed task${result.removed.length === 1 ? "" : "s"}`,
      () => setTasks(previous)
    );
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cadence-tasks-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported cadence-tasks-backup.json");
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      showToast("File too large (max 1 MB).");
      e.target.value = "";
      return;
    }
    try {
      const imported = parseImportedTasks(await file.text());
      if (!imported) {
        showToast("Invalid file: expected a JSON array of tasks.");
      } else {
        const previous = tasks;
        setTasks(imported);
        showToast(`Imported ${imported.length} task${imported.length === 1 ? "" : "s"}`, () =>
          setTasks(previous)
        );
      }
    } catch {
      showToast("Could not read JSON file.");
    }
    e.target.value = "";
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar
        view={view}
        setView={setView}
        category={category}
        setCategory={setCategory}
        stats={stats}
        categoryCounts={categoryCounts}
        priorityCounts={priorityCounts}
        timerMode={timerMode}
        timerLabel={formatTimer(timerSeconds)}
        timerRunning={timerRunning}
        focusedTitle={focusedTask?.title}
        syncStatus={syncStatus}
        userEmail={user?.email}
        onOpenSync={() => setSyncOpen(true)}
        onToggleTimer={() => setTimerRunning((r) => !r)}
        onResetTimer={() => {
          setTimerRunning(false);
          setTimerSeconds(timerMode === "focus" ? 25 * 60 : 5 * 60);
        }}
        onSwitchMode={(mode) => {
          setTimerRunning(false);
          setTimerMode(mode);
          setTimerSeconds(mode === "focus" ? 25 * 60 : 5 * 60);
        }}
        onExport={handleExport}
        onImport={handleImport}
      />

      <main className="flex-1 bg-[var(--bg)]">
        <div className="mx-auto max-w-[840px] px-4 py-5 lg:px-9 lg:py-8">
          {/* Attractive editorial header card with completion ring */}
          <header className="hero-banner elev-sm mb-4 rounded-2xl border border-[var(--rule)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <CompletionRing pct={stats.pct} />
                <div>
                  <p className="m-0 text-[12px] font-medium text-[var(--ink-muted)]">
                    {greetingLabel()} · {dateLabel}
                  </p>
                  <h1 className="m-0 mt-0.5 text-[24px] font-bold tracking-tight text-[var(--ink)]">
                    {VIEW_TITLES[view]}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isSupabaseConfigured && (
                  <button
                    type="button"
                    onClick={() => setSyncOpen(true)}
                    className="press-97 inline-flex h-8 items-center gap-2 rounded-full border border-[var(--rule-strong)] bg-[var(--surface)] px-3 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer lg:hidden"
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        syncStatus === "synced"
                          ? "bg-[var(--success)]"
                          : syncStatus === "syncing"
                          ? "bg-[#d97706]"
                          : syncStatus === "error"
                          ? "bg-[var(--danger)]"
                          : "bg-[var(--ink-muted)]"
                      }`}
                    />
                    {user ? "Synced" : "Sync"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                  aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                  className="press-97 inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--rule-strong)] bg-[var(--surface)] px-3.5 text-[12px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </button>
              </div>
            </div>
          </header>

          {/* 3 refined stat tiles with subtle semantic tints */}
          <section className="mb-4 grid grid-cols-3 gap-3" aria-label="Task summary">
            <div className="elev-xs rounded-xl border border-[var(--rule)] bg-[var(--surface)] px-3.5 py-3">
              <div className="flex items-center justify-between text-[12px] font-medium text-[var(--ink-muted)]">
                <span>Completed</span>
                <span className="h-2 w-2 rounded-full bg-[var(--success)]" aria-hidden="true" />
              </div>
              <div className="tabular-nums mt-1 text-[22px] font-bold tracking-tight text-[var(--ink)]">
                {stats.done}
                <span className="ml-1 text-[13px] font-medium text-[var(--ink-muted)]">
                  / {stats.total}
                </span>
              </div>
            </div>

            <div className="elev-xs rounded-xl border border-[var(--rule)] bg-[var(--surface)] px-3.5 py-3">
              <div className="flex items-center justify-between text-[12px] font-medium text-[var(--ink-muted)]">
                <span>Due today</span>
                <span className="h-2 w-2 rounded-full bg-[#fb923c]" aria-hidden="true" />
              </div>
              <div className="tabular-nums mt-1 text-[22px] font-bold tracking-tight text-[var(--ink)]">
                {stats.dueToday}
              </div>
            </div>

            <div
              className={`elev-xs rounded-xl border px-3.5 py-3 ${
                stats.overdue > 0
                  ? "border-[var(--danger)]/30 bg-[var(--danger-soft)]"
                  : "border-[var(--rule)] bg-[var(--surface)]"
              }`}
            >
              <div className="flex items-center justify-between text-[12px] font-medium text-[var(--ink-muted)]">
                <span>Overdue</span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: stats.overdue > 0 ? "var(--danger)" : "var(--rule-strong)" }}
                  aria-hidden="true"
                />
              </div>
              <div
                className={`tabular-nums mt-1 text-[22px] font-bold tracking-tight ${
                  stats.overdue > 0 ? "text-[var(--danger)]" : "text-[var(--ink)]"
                }`}
              >
                {stats.overdue}
              </div>
            </div>
          </section>

          {storageError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[var(--rule-strong)] bg-[var(--amber-soft)] px-3.5 py-2.5 text-[13px]"
            >
              Browser storage is unavailable — changes are kept for this session only.
            </div>
          )}

          {/* Tactile quick-add card */}
          <form
            onSubmit={handleAdd}
            noValidate
            className="elev-sm mb-4 rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-3.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={title}
              maxLength={MAX_TITLE_LEN}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError) setTitleError("");
              }}
              placeholder="What do you want to finish today?"
              aria-label="Task title"
              aria-invalid={Boolean(titleError)}
              className="w-full border-0 bg-transparent px-1 py-1 text-[15px] font-medium text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
            />
            {titleError && (
              <p role="alert" className="mt-1 px-1 text-[12px] font-medium text-[var(--danger)]">
                {titleError}
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                aria-label="Category"
                className="h-8 rounded-lg border border-[var(--rule)] bg-[var(--surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--ink-secondary)] outline-none"
              >
                <option value="none">No category</option>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                aria-label="Priority"
                className="h-8 rounded-lg border border-[var(--rule)] bg-[var(--surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--ink-secondary)] outline-none"
              >
                <option value="low">Low priority</option>
                <option value="medium">Medium priority</option>
                <option value="high">High priority</option>
              </select>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                aria-label="Due date"
                className="h-8 rounded-lg border border-[var(--rule)] bg-[var(--surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--ink-secondary)] outline-none"
              />
              <button
                type="submit"
                className="press-97 ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-[12px] font-semibold text-white hover:opacity-92 cursor-pointer"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Add task
              </button>
            </div>
          </form>

          {/* Search, sort & bulk actions */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks and notes… (/)"
              aria-label="Search tasks and notes"
              className="elev-xs h-9 min-w-[190px] flex-1 rounded-xl border border-[var(--rule)] bg-[var(--surface)] px-3 text-[13px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--rule-strong)]"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort tasks"
              className="elev-xs h-9 rounded-xl border border-[var(--rule)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink-secondary)] outline-none"
            >
              <option value="manual">Manual order</option>
              <option value="due">Due date</option>
              <option value="priority">Priority</option>
              <option value="newest">Newest first</option>
            </select>
            <button
              type="button"
              disabled={tasks.length === 0}
              onClick={() =>
                setTasks((prev) => toggleAllTasks(prev, !prev.every((t) => t.completed)))
              }
              className="h-9 rounded-xl px-2.5 text-[12px] font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] disabled:opacity-40 cursor-pointer"
            >
              {tasks.length > 0 && tasks.every((t) => t.completed) ? "Uncheck all" : "Complete all"}
            </button>
            <button
              type="button"
              disabled={stats.done === 0}
              onClick={handleClearDone}
              className="h-9 rounded-xl px-2.5 text-[12px] font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] disabled:opacity-40 cursor-pointer"
            >
              Clear done
            </button>
          </div>

          {/* Task list surface */}
          <section
            aria-label="Task list"
            className="elev-sm overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--surface)] px-4"
          >
            {visibleTasks.length > 0 ? (
              <ul className="m-0 list-none p-0">
                {visibleTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    isFocused={focusedTaskId === task.id}
                    canDrag={sort === "manual"}
                    onToggle={(id) => setTasks((prev) => toggleTask(prev, id))}
                    onEditTitle={(id, t) => setTasks((prev) => updateTaskTitle(prev, id, t))}
                    onUpdateNote={(id, n) => setTasks((prev) => updateTaskNote(prev, id, n))}
                    onAddSubtask={(id, s) => setTasks((prev) => addSubtask(prev, id, s))}
                    onToggleSubtask={(id, sid) => setTasks((prev) => toggleSubtask(prev, id, sid))}
                    onDeleteSubtask={(id, sid) => setTasks((prev) => deleteSubtask(prev, id, sid))}
                    onDelete={handleDelete}
                    onFocus={(id) => setFocusedTaskId((prev) => (prev === id ? null : id))}
                    onDragStart={(id) => {
                      dragIdRef.current = id;
                    }}
                    onDrop={(toId) => {
                      const fromId = dragIdRef.current;
                      dragIdRef.current = null;
                      if (fromId && fromId !== toId) {
                        setTasks((prev) => reorderTasks(prev, fromId, toId));
                      }
                    }}
                  />
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-2 py-14 text-center">
                <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--ink-muted)]">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m9 11 2 2 4-4" />
                    <rect x="4" y="4" width="16" height="16" rx="3" />
                  </svg>
                </div>
                <p className="m-0 text-[14px] font-semibold text-[var(--ink)]">
                  {query.trim() || category !== "all"
                    ? "No matching tasks"
                    : `All quiet in ${VIEW_TITLES[view]}`}
                </p>
                <p className="m-0 max-w-xs text-[13px] text-[var(--ink-muted)]">
                  {query.trim() || category !== "all"
                    ? "Adjust your search or clear the category filter."
                    : "Type a task above and press Enter to get started."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (query.trim() || category !== "all") {
                      setQuery("");
                      setCategory("all");
                    } else {
                      inputRef.current?.focus();
                    }
                  }}
                  className="press-97 mt-2 rounded-lg border border-[var(--rule-strong)] bg-[var(--surface)] px-3.5 py-1.5 text-[12px] font-semibold hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  {query.trim() || category !== "all" ? "Reset filters" : "Add a task"}
                </button>
              </div>
            )}
          </section>

          <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[var(--ink-muted)]">
            <span>
              Drag rows to reorder. Shortcuts:{" "}
              <kbd className="rounded border border-[var(--rule-strong)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink)]">
                N
              </kbd>{" "}
              add,{" "}
              <kbd className="rounded border border-[var(--rule-strong)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink)]">
                /
              </kbd>{" "}
              search,{" "}
              <kbd className="rounded border border-[var(--rule-strong)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink)]">
                F
              </kbd>{" "}
              timer.
            </span>
            <div className="flex gap-3 lg:hidden">
              <button
                type="button"
                onClick={handleExport}
                className="font-medium hover:text-[var(--ink)] cursor-pointer"
              >
                Export JSON
              </button>
              <label className="font-medium hover:text-[var(--ink)] cursor-pointer">
                Import JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImport}
                />
              </label>
            </div>
          </footer>
        </div>
      </main>

      <SyncModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        user={user}
        syncStatus={syncStatus}
        lastError={syncError}
        onSyncNow={pullFromCloud}
        onSignOut={async () => {
          await supabase?.auth.signOut();
          setSyncOpen(false);
          showToast("Signed out — local tasks kept");
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-[var(--ink)] px-4 py-2.5 text-[13px] font-medium text-[var(--bg)] shadow-lg"
        >
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
                const fn = toast.onUndo;
                setToast(null);
                fn();
              }}
              className="font-semibold text-[#ff9d82] underline underline-offset-2 cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
