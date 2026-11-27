// The interstitial shares the cinematic clock, so pause and navigation also
// control the loading animation and the two attention phrases.
export function introTerminalFrame(beat, elapsed) {
  const config = beat.terminal;
  if (!config) return null;
  const typingStart = config.attentionMs + config.cursorMs;
  const typingEnd = typingStart + config.text.length * config.typeMs;
  const loadingStart = typingEnd + config.holdMs;
  const loadingEnd = loadingStart + config.loadingMs;
  const clearingStart = loadingEnd + config.loadedHoldMs;
  const durationMs = clearingStart + config.clearMs;
  const phase = elapsed < config.attentionMs ? "attention" : elapsed < typingStart ? "cursor" : elapsed < typingEnd ? "typing" : elapsed < loadingStart ? "holding" : elapsed < loadingEnd ? "loading" : elapsed < clearingStart ? "loaded" : elapsed < durationMs ? "clearing" : "done";
  const length = Math.max(0, Math.min(config.text.length, Math.floor((elapsed - typingStart) / config.typeMs)));
  return {
    phase, length, text: config.text.slice(0, length), typingEnd, durationMs,
    progress: Math.max(0, Math.min(1, (elapsed - loadingStart) / config.loadingMs)),
    opacity: elapsed >= clearingStart ? Math.max(0, 1 - (elapsed - clearingStart) / config.clearMs) : 1
  };
}
