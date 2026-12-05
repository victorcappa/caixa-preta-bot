import {
  SCENE_ZERO_MOREL_BIOS_DURATION_MS,
  SCENE_ZERO_MOREL_BIOS_LINE_INTERVAL_MS,
  SCENE_ZERO_MOREL_BIOS_STEPS
} from "../../data/scene-zero-morel.js";

function progressBar(percent, width = 24) {
  const filled = Math.floor(percent / 100 * width);
  return `[${"#".repeat(filled)}${".".repeat(width - filled)}]`;
}

export function sceneZeroMorelBiosFrameAt(elapsedMs = 0) {
  const elapsed = Math.max(0, Number(elapsedMs) || 0);
  const blackout = elapsed >= SCENE_ZERO_MOREL_BIOS_DURATION_MS;
  const activeIndex = Math.min(SCENE_ZERO_MOREL_BIOS_STEPS.length - 1, Math.floor(elapsed / SCENE_ZERO_MOREL_BIOS_LINE_INTERVAL_MS));
  const progressPercent = Math.min(99, Math.floor(elapsed / SCENE_ZERO_MOREL_BIOS_DURATION_MS * 100));
  const stages = ["POST / HARDWARE CHECK", "BOOTSTRAP / NPM INSTALL", "RESTORE / MEMÓRIA", "DRIVERS / PERCEPÇÃO", "RECOVERY / CORPO"];
  const stageIndex = elapsed < 5000 ? 0 : elapsed < 30000 ? 1 : elapsed < 75000 ? 2 : elapsed < 110000 ? 3 : 4;

  return {
    blackout,
    progressPercent,
    progressBar: progressBar(progressPercent, 32),
    memoryKiB: Math.min(65536, Math.floor(elapsed / 8000 * 65536)),
    stage: stages[stageIndex],
    rows: blackout ? [] : SCENE_ZERO_MOREL_BIOS_STEPS.slice(Math.max(0, activeIndex - 4), activeIndex + 1).map((step, offset) => {
      const index = Math.max(0, activeIndex - 4) + offset;
      const age = elapsed - index * SCENE_ZERO_MOREL_BIOS_LINE_INTERVAL_MS;
      const typingMs = Math.min(900, step.command.length * 12);
      const done = age >= SCENE_ZERO_MOREL_BIOS_LINE_INTERVAL_MS - 100;
      const taskProgress = Math.max(0, Math.min(1, (age - typingMs) / (SCENE_ZERO_MOREL_BIOS_LINE_INTERVAL_MS - typingMs - 200)));
      const percent = Math.round(taskProgress * (step.target ?? 100));
      return {
        ...step,
        index,
        active: index === activeIndex,
        command: step.command.slice(0, Math.floor(age / 12)),
        outputVisible: age >= typingMs,
        percent,
        bar: progressBar(percent),
        status: done ? step.result || "OK" : ["|", "/", "-", "\\"][Math.floor(age / 100) % 4],
        failed: done && step.result === "ERR",
        warning: done && step.result === "WARN"
      };
    })
  };
}
