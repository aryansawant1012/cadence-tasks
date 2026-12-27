export const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
export const MAX_IMPORT_BYTES = 1024 * 1024; // 1 MB hard cap
export const MAX_TASKS = 2000;
export const MAX_SUBTASKS = 50;
export const MAX_TITLE_LEN = 200;
export const MAX_NOTE_LEN = 2000;
const MAX_ID_LEN = 80;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const CATEGORIES = [
  { id: "work", label: "Work", dot: "#c2410c" },
  { id: "personal", label: "Personal", dot: "#ea580c" },
  { id: "study", label: "Study", dot: "#78716c" },
  { id: "errands", label: "Errands", dot: "#d97706" },
];

const CATEGORY_IDS = new Set(["none", ...CATEGORIES.map((c) => c.id)]);
const PRIORITY_IDS = new Set(["low", "medium", "high"]);

const createId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const safeId = (val) =>
  typeof val === "string" && val.length > 0 && val.length <= MAX_ID_LEN ? val : createId();

const safeDate = (val) => {
  if (typeof val !== "string" || !ISO_DATE_RE.test(val)) return "";
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? val : "";
};

export const todayIso = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const formatDueDate = (iso, today = todayIso()) => {
  if (!iso) return "";
  if (iso === today) return "Today";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export const isOverdue = (dueDate, completed, today = todayIso()) =>
  Boolean(dueDate && !completed && dueDate < today);

export const normalizeTask = (raw) => {
  if (!raw || typeof raw !== "object" || typeof raw.title !== "string") return null;
  const title = raw.title.trim().slice(0, MAX_TITLE_LEN);
  if (!title) return null;

  const seenSubIds = new Set();
  const subtasks = Array.isArray(raw.subtasks)
    ? raw.subtasks
        .slice(0, MAX_SUBTASKS)
        .filter((s) => s && typeof s === "object" && typeof s.title === "string" && s.title.trim())
        .map((s) => {
          let id = safeId(s.id);
          if (seenSubIds.has(id)) id = createId();
          seenSubIds.add(id);
          return {
            id,
            title: s.title.trim().slice(0, MAX_TITLE_LEN),
            completed: Boolean(s.completed),
          };
        })
    : [];

  return {
    id: safeId(raw.id),
    title,
    priority: PRIORITY_IDS.has(raw.priority) ? raw.priority : "medium",
    category: CATEGORY_IDS.has(raw.category) ? raw.category : "none",
    dueDate: safeDate(raw.dueDate),
    note: typeof raw.note === "string" ? raw.note.slice(0, MAX_NOTE_LEN) : "",
    subtasks,
    completed: Boolean(raw.completed),
    createdAt:
      typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now(),
  };
};

export const addTask = (tasks, title, priority = "medium", dueDate = "", category = "none") => {
  if (tasks.length >= MAX_TASKS) return tasks;
  const next = normalizeTask({ title, priority, dueDate, category });
  return next ? [next, ...tasks] : tasks;
};

export const toggleTask = (tasks, id) =>
  tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t));

export const toggleAllTasks = (tasks, targetCompleted) =>
  tasks.map((t) => ({ ...t, completed: Boolean(targetCompleted) }));

export const updateTaskTitle = (tasks, id, title) => {
  const clean = typeof title === "string" ? title.trim().slice(0, MAX_TITLE_LEN) : "";
  return clean ? tasks.map((t) => (t.id === id ? { ...t, title: clean } : t)) : tasks;
};

export const updateTaskNote = (tasks, id, note) =>
  tasks.map((t) =>
    t.id === id ? { ...t, note: typeof note === "string" ? note.slice(0, MAX_NOTE_LEN) : "" } : t
  );

export const addSubtask = (tasks, taskId, title) => {
  const clean = typeof title === "string" ? title.trim().slice(0, MAX_TITLE_LEN) : "";
  if (!clean) return tasks;
  return tasks.map((t) => {
    if (t.id !== taskId) return t;
    const current = t.subtasks || [];
    if (current.length >= MAX_SUBTASKS) return t;
    return {
      ...t,
      subtasks: [...current, { id: createId(), title: clean, completed: false }],
    };
  });
};

export const toggleSubtask = (tasks, taskId, subId) =>
  tasks.map((t) =>
    t.id === taskId
      ? {
          ...t,
          subtasks: (t.subtasks || []).map((s) =>
            s.id === subId ? { ...s, completed: !s.completed } : s
          ),
        }
      : t
  );

export const deleteSubtask = (tasks, taskId, subId) =>
  tasks.map((t) =>
    t.id === taskId
      ? { ...t, subtasks: (t.subtasks || []).filter((s) => s.id !== subId) }
      : t
  );

export const deleteTask = (tasks, id) => {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return { tasks, removed: null, index: -1 };
  const next = tasks.slice();
  const [removed] = next.splice(index, 1);
  return { tasks: next, removed, index };
};

export const restoreTask = (tasks, removed, index) => {
  if (!removed) return tasks;
  const next = tasks.slice();
  next.splice(Math.min(Math.max(index, 0), next.length), 0, removed);
  return next;
};

export const clearCompleted = (tasks) => ({
  tasks: tasks.filter((t) => !t.completed),
  removed: tasks.filter((t) => t.completed),
});

export const reorderTasks = (tasks, fromId, toId) => {
  if (fromId === toId) return tasks;
  const fromIdx = tasks.findIndex((t) => t.id === fromId);
  const toIdx = tasks.findIndex((t) => t.id === toId);
  if (fromIdx === -1 || toIdx === -1) return tasks;
  const next = tasks.slice();
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
};

export const filterAndSortTasks = (
  tasks,
  { view = "inbox", category = "all", query = "", sort = "manual", today = todayIso() } = {}
) => {
  const q = query.trim().toLowerCase();
  const filtered = tasks.filter((t) => {
    if (view === "today" && (t.completed || !t.dueDate || t.dueDate > today)) return false;
    if (view === "upcoming" && (t.completed || !t.dueDate || t.dueDate <= today)) return false;
    if (view === "high" && (t.completed || t.priority !== "high")) return false;
    if (view === "completed" && !t.completed) return false;
    if (view === "inbox" && t.completed) return false;
    if (category !== "all" && t.category !== category) return false;
    if (q && !`${t.title} ${t.note || ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (sort === "manual") return filtered;
  return filtered.slice().sort((a, b) => {
    if (sort === "priority") {
      return (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
    }
    if (sort === "due") {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (sort === "newest") return (b.createdAt || 0) - (a.createdAt || 0);
    return 0;
  });
};

export const getStats = (tasks, today = todayIso()) => {
  const total = tasks.length;
  const done = tasks.filter((t) => t.completed).length;
  const active = total - done;
  const overdue = tasks.filter((t) => isOverdue(t.dueDate, t.completed, today)).length;
  const dueToday = tasks.filter((t) => !t.completed && t.dueDate && t.dueDate <= today).length;
  const upcoming = tasks.filter((t) => !t.completed && t.dueDate && t.dueDate > today).length;
  const high = tasks.filter((t) => !t.completed && t.priority === "high").length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return { total, done, active, overdue, dueToday, upcoming, high, pct };
};

export const parseImportedTasks = (jsonText) => {
  if (typeof jsonText !== "string" || jsonText.length > MAX_IMPORT_BYTES) return null;
  const parsed = JSON.parse(jsonText);
  if (!Array.isArray(parsed)) return null;
  const seenIds = new Set();
  return parsed
    .slice(0, MAX_TASKS)
    .map(normalizeTask)
    .filter(Boolean)
    .map((task) => {
      if (seenIds.has(task.id)) return { ...task, id: createId() };
      seenIds.add(task.id);
      return task;
    });
};
