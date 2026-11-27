"use client";

import { useEffect } from "react";
import { controllerMicrophoneSession } from "@/lib/controllerMicrophone";
import { subscribePublicRealtime } from "@/lib/publicRealtime";
import { robotMicrophoneSensitivity } from "@/lib/robot-sound/state";
import { PLAY_UNLOCK_CONFIG } from "@/data/scene-zero-unlock";

// Private controllers own capture; public screens receive numeric levels only.
export default function ControllerMicrophone() {
  useEffect(() => {
    const session = controllerMicrophoneSession();
    const release = session.retain();
    let round = null;
    let sensitivity = 1;
    let smoothed = 0;
    let heldMs = 0;
    let lastPublishAt = 0;
    let levelPending = false;
    let completionPending = false;
    let completed = false;
    let disposed = false;
    const requests = new Set();

    function reset() {
      for (const controller of requests) controller.abort();
      requests.clear();
      smoothed = heldMs = lastPublishAt = 0;
      levelPending = completionPending = completed = false;
    }
    async function send(action, payload) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 2500);
      requests.add(controller);
      try {
        const response = await fetch("/api/audience-warmup", { method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, automatic: true,
            soundCheckSequence: round.sequence, soundCheckStartedAt: round.startedAt, ...payload }) });
        if (!response.ok) throw new Error("SOUND_CHECK_REQUEST_FAILED");
      } finally {
        window.clearTimeout(timeout);
        requests.delete(controller);
      }
    }
    function publish(level, holdProgress, microphoneStatus = "listening") {
      if (!round || levelPending) return;
      const current = round;
      levelPending = true;
      void send("unlock-sound-check-level", { level: Math.round(level * 100),
        holdProgress: Math.round(holdProgress * 100), microphoneStatus }).catch(() => {}).finally(() => {
        if (round === current) levelPending = false;
      });
    }
    const offState = subscribePublicRealtime(({ state }) => {
      sensitivity = robotMicrophoneSensitivity(state?.robotSound);
      const next = state?.sceneZero?.unlock?.soundCheck;
      const listening = next?.phase === "listening";
      if (!listening || round?.sequence !== next.sequence || round?.startedAt !== next.startedAt) {
        reset();
        round = listening ? { sequence: next.sequence, startedAt: next.startedAt } : null;
        if (round) {
          void session.ensure();
          if (session.status !== "ready") publish(0, 0, "unavailable");
        }
      }
    });
    const offStatus = session.subscribeStatus(status => {
      if (status !== "ready") {
        smoothed = heldMs = 0;
        publish(0, 0, "unavailable");
      }
    });
    const offSamples = session.subscribeSamples(({ rms, elapsedMs }) => {
      if (!round || disposed || session.status !== "ready") return;
      const elapsed = Math.max(0, Math.min(100, elapsedMs));
      const normalized = Math.max(0, Math.min(1, ((rms - 0.006) / 0.055) * sensitivity));
      const smoothing = Math.pow(0.82, elapsed / (1000 / 60));
      smoothed = smoothed * smoothing + normalized * (1 - smoothing);
      heldMs = smoothed >= PLAY_UNLOCK_CONFIG.soundCheck.thresholdPercent / 100
        ? Math.min(PLAY_UNLOCK_CONFIG.soundCheck.sustainMs, heldMs + elapsed)
        : Math.max(0, heldMs - elapsed * 1.5);
      const progress = heldMs / PLAY_UNLOCK_CONFIG.soundCheck.sustainMs;
      const time = performance.now();
      if (time - lastPublishAt >= 100) {
        lastPublishAt = time;
        publish(smoothed, progress);
      }
      if (progress >= 1 && !completionPending && !completed) {
        const current = round;
        completionPending = true;
        void send("unlock-sound-check-complete", { detectedLevel: Math.round(smoothed * 100) })
          .then(() => { if (round === current) completed = true; }).catch(() => {}).finally(() => {
            if (round === current) completionPending = false;
          });
      }
    });
    return () => {
      disposed = true;
      offState(); offStatus(); offSamples();
      round = null;
      reset();
      release();
    };
  }, []);
  return null;
}
