// Keep timer lead-ins aligned with the sustained start whistle.
export const TIMER_START_WHISTLE_DURATION_MS = 650;
export const TIMER_START_SILENCE_MS = 1000;
export const TIMER_START_DELAY_MS = TIMER_START_WHISTLE_DURATION_MS + TIMER_START_SILENCE_MS;

export function timerStartTiming(durationSeconds, now = Date.now()) {
  const cueAt = new Date(now).getTime();
  const countdownAt = cueAt + TIMER_START_DELAY_MS;
  return {
    startedAt: new Date(cueAt).toISOString(),
    countdownStartsAt: new Date(countdownAt).toISOString(),
    endsAt: new Date(countdownAt + durationSeconds * 1000).toISOString()
  };
}

export function timerCountdownStarted(timer, now = Date.now()) {
  const start = Date.parse(timer?.countdownStartsAt || "");
  return !Number.isFinite(start) || Number(now) >= start;
}

export function timerRemainingSeconds(timer, now = Date.now(), fallback = 0) {
  const configured = Number(timer?.remainingSeconds ?? timer?.durationSeconds ?? fallback);
  if (timer?.status === "running" && timer.endsAt) {
    const end = Date.parse(timer.endsAt);
    if (Number.isFinite(end)) {
      const seconds = Math.max(0, Math.ceil((end - Number(now)) / 1000));
      return Number.isFinite(configured) ? Math.min(Math.max(0, configured), seconds) : seconds;
    }
  }
  return Math.max(0, Number.isFinite(configured) ? configured : 0);
}
