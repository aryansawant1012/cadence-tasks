import assert from "node:assert/strict";
import {
  MAX_IMPORT_BYTES,
  MAX_NOTE_LEN,
  MAX_SUBTASKS,
  MAX_TITLE_LEN,
  addTask,
  toggleTask,
  toggleAllTasks,
  updateTaskTitle,
  updateTaskNote,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
  deleteTask,
  restoreTask,
  clearCompleted,
  reorderTasks,
  filterAndSortTasks,
  getStats,
  isOverdue,
  parseImportedTasks,
} from "./tasks.js";

const TODAY = "2026-12-27";
let tasks = [];

tasks = addTask(tasks, "   ");
assert.equal(tasks.length, 0);

tasks = addTask(tasks, "Ship v2 API", "high", "2026-12-20", "work");
tasks = addTask(tasks, "Buy groceries", "low", "2026-12-30", "errands");
tasks = addTask(tasks, "Review notes", "medium", TODAY, "study");
assert.equal(tasks.length, 3);

// Fallback invalid category/priority & invalid date
tasks = addTask(tasks, "Quick sync", "urgent", "2026-02-31", "invalid");
assert.equal(tasks[0].priority, "medium");
assert.equal(tasks[0].category, "none");
assert.equal(tasks[0].dueDate, "");

// Notes & subtasks
const workId = tasks[3].id;
tasks = updateTaskNote(tasks, workId, "Verify auth limits");
tasks = addSubtask(tasks, workId, "Run smoke tests");
const subId = tasks[3].subtasks[0].id;
tasks = toggleSubtask(tasks, workId, subId);
assert.equal(tasks[3].subtasks[0].completed, true);
tasks = deleteSubtask(tasks, workId, subId);
assert.equal(tasks[3].subtasks.length, 0);

// Toggle & stats
tasks = toggleTask(tasks, tasks[2].id);
assert.deepEqual(getStats(tasks, TODAY), {
  total: 4,
  done: 1,
  active: 3,
  overdue: 1,
  dueToday: 2,
  upcoming: 0,
  high: 1,
  pct: 25,
});

// Views & search
assert.equal(filterAndSortTasks(tasks, { view: "today", today: TODAY }).length, 2);
assert.equal(filterAndSortTasks(tasks, { view: "high", today: TODAY }).length, 1);
assert.equal(filterAndSortTasks(tasks, { view: "completed", today: TODAY }).length, 1);
assert.equal(filterAndSortTasks(tasks, { view: "inbox", query: "auth limits", today: TODAY }).length, 1);

// Sort
assert.equal(filterAndSortTasks(tasks, { view: "inbox", sort: "priority", today: TODAY })[0].priority, "high");
assert.equal(filterAndSortTasks(tasks, { view: "inbox", sort: "due", today: TODAY })[0].dueDate, "2026-12-20");

// Title edit ignores blank
tasks = updateTaskTitle(tasks, workId, "   ");
assert.equal(tasks[3].title, "Ship v2 API");
tasks = updateTaskTitle(tasks, workId, "Ship v2.1 API");
assert.equal(tasks[3].title, "Ship v2.1 API");

// Overdue check
assert.equal(isOverdue("2026-12-20", false, TODAY), true);
assert.equal(isOverdue("2026-12-20", true, TODAY), false);

// Reorder, delete, restore
const firstId = tasks[0].id;
const lastId = tasks[3].id;
tasks = reorderTasks(tasks, firstId, lastId);
assert.equal(tasks[3].id, firstId);

const deleted = deleteTask(tasks, lastId);
assert.equal(deleted.tasks.length, 3);
tasks = restoreTask(deleted.tasks, deleted.removed, deleted.index);
assert.equal(tasks.length, 4);

// Clear completed & toggle all
const cleared = clearCompleted(tasks);
assert.equal(cleared.removed.length, 1);
assert.equal(toggleAllTasks(cleared.tasks, true).every((t) => t.completed), true);

// Security & validation checks on import
assert.equal(parseImportedTasks("{}"), null);
assert.equal(parseImportedTasks("x".repeat(MAX_IMPORT_BYTES + 1)), null);

const imported = parseImportedTasks(
  JSON.stringify([
    { id: "dup", title: "A".repeat(MAX_TITLE_LEN + 50), note: "B".repeat(MAX_NOTE_LEN + 50), priority: "__proto__" },
    { id: "dup", title: "Second", subtasks: Array.from({ length: MAX_SUBTASKS + 10 }, (_, i) => ({ title: `S${i}` })) },
    { title: "<script>alert(1)</script>", dueDate: "not-a-date" },
  ])
);
assert.equal(imported.length, 3);
assert.equal(imported[0].title.length, MAX_TITLE_LEN);
assert.equal(imported[0].note.length, MAX_NOTE_LEN);
assert.equal(imported[0].priority, "medium");
assert.notEqual(imported[0].id, imported[1].id); // deduplicated IDs
assert.equal(imported[1].subtasks.length, MAX_SUBTASKS);
assert.equal(imported[2].dueDate, "");

console.log("All Cadence task & security checks passed.");
