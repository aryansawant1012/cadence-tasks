export const FOCUS_TIMER_KEY = "cadence-focus-timer.v1";

const durations = { focus: 25 * 60 * 1000, break: 5 * 60 * 1000 };

export const resetTimer = (mode = "focus") => ({
  mode,
  remaining: durations[mode],
  deadline: null,
});

export const remainingTime = (timer, now) =>
  timer.deadline === null ? timer.remaining : Math.max(0, timer.deadline - now);

export const nextTimer = (timer) => resetTimer(timer.mode === "focus" ? "break" : "focus");

export const toggleTimer = (timer, now) => {
  if (timer.deadline === null) return { ...timer, deadline: now + timer.remaining };
  const remaining = remainingTime(timer, now);
  return remaining ? { ...timer, remaining, deadline: null } : nextTimer(timer);
};

export const readTimer = (raw, now) => {
  if (!raw || (raw.mode !== "focus" && raw.mode !== "break") ||
      !Number.isFinite(raw.remaining) || raw.remaining <= 0 || raw.remaining > durations[raw.mode] ||
      (raw.deadline !== null && (!Number.isFinite(raw.deadline) || raw.deadline > now + durations[raw.mode]))) {
    return resetTimer();
  }
  if (raw.deadline !== null && raw.deadline <= now) return nextTimer(raw);
  return raw;
};
