import { useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabase.js";

export function SyncModal({
  open,
  onClose,
  user,
  syncStatus,
  lastError,
  onSyncNow,
  onSignOut,
}) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) setErr(error.message);
        else setMsg("Account created. Check your email to confirm, or sign in if confirmation is disabled.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setErr(error.message);
        else {
          setEmail("");
          setPassword("");
          onClose();
        }
      }
    } catch {
      setErr("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cloud sync"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-xl border border-[var(--rule)] bg-[var(--bg)] p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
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
            <h2 className="m-0 text-[15px] font-semibold">Supabase Cloud Sync</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md px-2 py-1 text-[13px] text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            Close
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <p className="mt-3 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
            Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in{" "}
            <code>.env</code> to enable cloud sync. Tasks stay saved locally in the meantime.
          </p>
        ) : user ? (
          <div className="mt-4 flex flex-col gap-3">
            <div className="rounded-lg border border-[var(--rule)] bg-[var(--sidebar)] px-3 py-2.5">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">Signed in as</div>
              <div className="mt-0.5 truncate text-[13px] font-medium">{user.email}</div>
              <div className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                Status: <span className="capitalize font-medium">{syncStatus}</span>
              </div>
            </div>
            {lastError && (
              <p role="alert" className="m-0 text-[12px] text-[var(--danger)]">
                {lastError}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onSyncNow}
                className="press-97 flex-1 rounded-md bg-[var(--primary)] px-3 py-2 text-[13px] font-medium text-[var(--primary-ink)] hover:opacity-90 cursor-pointer"
              >
                Sync now
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="press-97 rounded-md border border-[var(--rule-strong)] px-3 py-2 text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
            <p className="m-0 text-[13px] text-[var(--ink-secondary)]">
              Sign in to sync your tasks across devices using Supabase Postgres with Row Level Security.
            </p>
            <div className="flex gap-1 rounded-md border border-[var(--rule)] bg-[var(--sidebar)] p-0.5">
              {["signin", "signup"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    setErr("");
                    setMsg("");
                  }}
                  className={`flex-1 rounded px-2 py-1 text-[12px] font-medium cursor-pointer ${
                    mode === m
                      ? "bg-[var(--bg)] text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  {m === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              aria-label="Email address"
              className="rounded-md border border-[var(--rule-strong)] bg-[var(--bg)] px-3 py-2 text-[13px] outline-none focus:border-[var(--accent)]"
            />
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              aria-label="Password"
              className="rounded-md border border-[var(--rule-strong)] bg-[var(--bg)] px-3 py-2 text-[13px] outline-none focus:border-[var(--accent)]"
            />
            {err && (
              <p role="alert" className="m-0 text-[12px] text-[var(--danger)]">
                {err}
              </p>
            )}
            {msg && (
              <p role="status" className="m-0 text-[12px] text-[var(--success)]">
                {msg}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="press-97 rounded-md bg-[var(--primary)] px-3 py-2 text-[13px] font-medium text-[var(--primary-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Working…" : mode === "signin" ? "Sign in & sync" : "Create account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
