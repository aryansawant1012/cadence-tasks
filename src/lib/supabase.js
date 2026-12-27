import { createClient } from "@supabase/supabase-js";
import { normalizeTask } from "./tasks.js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const TABLE = "cadence_tasks";

const fromRow = (row) =>
  normalizeTask({
    id: row.id,
    title: row.title,
    priority: row.priority,
    category: row.category,
    dueDate: row.due_date || "",
    note: row.note || "",
    subtasks: Array.isArray(row.subtasks) ? row.subtasks : [],
    completed: Boolean(row.completed),
    createdAt: Number(row.created_at) || Date.now(),
  });

const toRow = (task, userId, position) => ({
  id: task.id,
  user_id: userId,
  title: task.title,
  priority: task.priority,
  category: task.category,
  due_date: task.dueDate || "",
  note: task.note || "",
  subtasks: task.subtasks || [],
  completed: Boolean(task.completed),
  position,
  created_at: task.createdAt || Date.now(),
});

export async function fetchRemoteTasks() {
  if (!supabase) return { data: null, error: new Error("Supabase is not configured.") };
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, title, priority, category, due_date, note, subtasks, completed, position, created_at")
    .order("position", { ascending: true });
  if (error) return { data: null, error };
  return { data: (data || []).map(fromRow).filter(Boolean), error: null };
}

export async function syncTasksToRemote(tasks, userId) {
  if (!supabase || !userId) return { error: new Error("Not signed in.") };

  // Fetch existing IDs for this user so deleted tasks are removed cleanly.
  const { data: existing, error: fetchErr } = await supabase
    .from(TABLE)
    .select("id")
    .eq("user_id", userId);
  if (fetchErr) return { error: fetchErr };

  const nextIds = new Set(tasks.map((t) => t.id));
  const idsToDelete = (existing || []).map((r) => r.id).filter((id) => !nextIds.has(id));

  if (tasks.length > 0) {
    const rows = tasks.map((task, idx) => toRow(task, userId, idx));
    const { error: upsertErr } = await supabase.from(TABLE).upsert(rows, { onConflict: "id" });
    if (upsertErr) return { error: upsertErr };
  }

  if (idsToDelete.length > 0) {
    const { error: delErr } = await supabase
      .from(TABLE)
      .delete()
      .eq("user_id", userId)
      .in("id", idsToDelete);
    if (delErr) return { error: delErr };
  }

  return { error: null };
}
