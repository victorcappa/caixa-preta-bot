// One clock controls the text hold, fade and optional terminal, including pause.
export function introOutroFrame(beat, elapsed, typeMs) {
  if (!beat.outro) return null;
  const config = beat.outro;
  const textEnd = beat.text.length * typeMs;
  const fadeStart = textEnd + config.waitMs;
  const cursorStart = fadeStart + config.fadeMs;
  if (!config.text) return {
    phase: elapsed < textEnd ? "text" : elapsed < fadeStart ? "waiting" : elapsed < cursorStart ? "fading" : "done",
    length: 0, text: "", durationMs: cursorStart, terminal: false,
    fadeProgress: Math.max(0, Math.min(1, (elapsed - fadeStart) / config.fadeMs))
  };
  const typingStart = cursorStart + config.cursorMs;
  const typingEnd = typingStart + config.text.length * config.typeMs;
  const end = typingEnd + config.holdMs;
  const phase = elapsed < textEnd ? "text" : elapsed < fadeStart ? "waiting" : elapsed < cursorStart ? "fading" : elapsed < typingStart ? "cursor" : elapsed < typingEnd ? "typing" : elapsed < end ? "holding" : "done";
  const length = Math.max(0, Math.min(config.text.length, Math.floor((elapsed - typingStart) / config.typeMs)));
  return {
    phase, length, text: config.text.slice(0, length), durationMs: end,
    fadeProgress: Math.max(0, Math.min(1, (elapsed - fadeStart) / config.fadeMs)),
    terminal: elapsed >= cursorStart
  };
}
