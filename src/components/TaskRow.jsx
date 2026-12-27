import { useState } from "react";
import { CATEGORIES, MAX_TITLE_LEN, formatDueDate, isOverdue } from "../lib/tasks.js";

const PRIORITY_DOT = {
  high: "#c2410c",
  medium: "#ea580c",
  low: "#fdba74",
};

export function TaskRow({
  task,
  today,
  isFocused,
  canDrag,
  onToggle,
  onEditTitle,
  onUpdateNote,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onDelete,
  onFocus,
  onDragStart,
  onDrop,
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const [subDraft, setSubDraft] = useState("");
  const [dropTarget, setDropTarget] = useState(false);

  const overdue = isOverdue(task.dueDate, task.completed, today);
  const categoryObj = CATEGORIES.find((c) => c.id === task.category);
  const subCount = (task.subtasks || []).length;
  const subDone = (task.subtasks || []).filter((s) => s.completed).length;

  const commitTitle = () => {
    setEditing(false);
    if (draft.trim() && draft.trim() !== task.title) {
      onEditTitle(task.id, draft);
    } else {
      setDraft(task.title);
    }
  };

  return (
    <li
      draggable={canDrag && !editing}
      onDragStart={() => onDragStart(task.id)}
      onDragOver={(e) => {
        if (!canDrag) return;
        e.preventDefault();
        setDropTarget(true);
      }}
      onDragLeave={() => setDropTarget(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDropTarget(false);
        onDrop(task.id);
      }}
      className={`group border-b border-[var(--rule)] transition-colors ${
        isFocused ? "bg-[var(--surface-subtle)]" : "hover:bg-[var(--surface-subtle)]"
      } ${dropTarget ? "shadow-[inset_0_2px_0_var(--accent)]" : ""}`}
    >
      <div className="flex items-start gap-3 py-3 pr-1">
        <button
          type="button"
          role="checkbox"
          aria-checked={task.completed}
          aria-label={`Mark ${task.title} as ${task.completed ? "active" : "completed"}`}
          onClick={() => onToggle(task.id)}
          className={`press-97 mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
            task.completed
              ? "border-[var(--success)] bg-[var(--success)] text-white"
              : "border-[var(--rule-strong)] hover:border-[var(--ink)]"
          }`}
        >
          {task.completed && (
            <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3.5 8.5 3 3 6-6.5" />
            </svg>
          )}
        </button>

        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              type="text"
              value={draft}
              autoFocus
              maxLength={MAX_TITLE_LEN}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") {
                  setDraft(task.title);
                  setEditing(false);
                }
              }}
              className="w-full rounded border border-[var(--rule-strong)] bg-[var(--bg)] px-2 py-0.5 text-[14px] outline-none"
            />
          ) : (
            <p
              onDoubleClick={() => {
                setDraft(task.title);
                setEditing(true);
              }}
              title="Double-click to edit"
              className={`m-0 max-w-[70ch] text-[14px] font-medium leading-snug break-words cursor-text ${
                task.completed ? "text-[var(--ink-muted)] line-through" : "text-[var(--ink)]"
              }`}
            >
              {task.title}
            </p>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5 capitalize">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: PRIORITY_DOT[task.priority] }}
                aria-hidden="true"
              />
              {task.priority}
            </span>

            {categoryObj && <span>{categoryObj.label}</span>}

            {subCount > 0 && (
              <span className="tabular-nums">
                {subDone}/{subCount} subtasks
              </span>
            )}

            {task.dueDate && (
              <span
                className={`tabular-nums ${
                  overdue ? "font-medium text-[var(--danger)]" : ""
                }`}
              >
                {overdue ? `Overdue, ${formatDueDate(task.dueDate, today)}` : formatDueDate(task.dueDate, today)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onFocus(task.id)}
            className={`rounded px-2 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
              isFocused
                ? "text-[var(--accent)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
            }`}
          >
            {isFocused ? "Focused" : "Focus"}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded px-2 py-1 text-[12px] font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            {expanded ? "Hide" : "Details"}
          </button>
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            className="rounded px-2 py-1 text-[12px] font-medium text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
          >
            Delete
          </button>
        </div>
      </div>

      {expanded && (
        <div className="flex flex-col gap-2.5 pb-4 pl-[30px] pr-1">
          <textarea
            value={task.note || ""}
            onChange={(e) => onUpdateNote(task.id, e.target.value)}
            placeholder="Add a note…"
            rows={2}
            className="w-full resize-y rounded-md border border-[var(--rule)] bg-[var(--bg)] px-2.5 py-2 text-[13px] leading-relaxed outline-none focus:border-[var(--rule-strong)]"
          />

          {(task.subtasks || []).length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {task.subtasks.map((sub) => (
                <li key={sub.id} className="flex items-center gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    checked={sub.completed}
                    onChange={() => onToggleSubtask(task.id, sub.id)}
                    className="h-3.5 w-3.5 accent-[var(--success)] cursor-pointer"
                  />
                  <span
                    className={`flex-1 break-words ${
                      sub.completed ? "text-[var(--ink-muted)] line-through" : ""
                    }`}
                  >
                    {sub.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteSubtask(task.id, sub.id)}
                    className="text-[12px] text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!subDraft.trim()) return;
              onAddSubtask(task.id, subDraft);
              setSubDraft("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={subDraft}
              maxLength={MAX_TITLE_LEN}
              onChange={(e) => setSubDraft(e.target.value)}
              placeholder="Add a subtask…"
              className="flex-1 rounded-md border border-[var(--rule)] bg-[var(--bg)] px-2.5 py-1.5 text-[13px] outline-none focus:border-[var(--rule-strong)]"
            />
            <button
              type="submit"
              className="press-97 rounded-md border border-[var(--rule-strong)] px-3 py-1 text-[12px] font-medium hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              Add
            </button>
          </form>
        </div>
      )}
    </li>
  );
}
