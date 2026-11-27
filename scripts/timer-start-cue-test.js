import assert from "node:assert/strict";
import { mock } from "node:test";
import {
  configureSceneZeroHangman,
  createInitialSceneZeroHangmanState,
  loseSceneZeroHangman,
  prepareSceneZeroHangmanRetry,
  restartSceneZeroHangmanRetry,
  startSceneZeroHangman,
  winSceneZeroHangman
} from "../lib/scene-zero/suitcaseHangman.js";
import {
  TIMER_START_DELAY_MS,
  TIMER_START_WHISTLE_DURATION_MS,
  timerCountdownStarted,
  timerRemainingSeconds
} from "../lib/timerStartCue.js";

mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-13T15:00:00Z") });
try {
  function expectFullRound(hangman, durationSeconds) {
    const timer = hangman.timer;
    assert.equal(hangman.status, "active");
    assert.equal(timer.status, "running");
    assert.equal(timer.durationSeconds, durationSeconds);
    assert.equal(Date.parse(timer.countdownStartsAt) - Date.parse(timer.startedAt), TIMER_START_DELAY_MS);
    assert.equal(Date.parse(timer.countdownStartsAt) - (Date.parse(timer.startedAt) + TIMER_START_WHISTLE_DURATION_MS), 1000, "a forca aguarda um segundo após o fim do apito");
    assert.equal(Date.parse(timer.endsAt) - Date.parse(timer.countdownStartsAt), durationSeconds * 1000, "a forca mantém o turno completo depois da preparação");
    assert.equal(timerCountdownStarted(timer), false);
    mock.timers.tick(TIMER_START_DELAY_MS - 1);
    assert.equal(timerCountdownStarted(timer), false);
    assert.equal(timerRemainingSeconds(timer), durationSeconds);
    mock.timers.tick(1);
    assert.equal(timerCountdownStarted(timer), true);
    assert.equal(timerRemainingSeconds(timer), durationSeconds);
    mock.timers.tick(1000);
    assert.equal(timerRemainingSeconds(timer), durationSeconds - 1);
  }

  const ready = configureSceneZeroHangman(createInitialSceneZeroHangmanState(), "hangman-03");
  assert.equal(ready.status, "ready");
  assert.equal(ready.timer.endsAt, null, "preparar a palavra não inicia o apito nem o prazo");
  const started = startSceneZeroHangman(ready);
  expectFullRound(started, 60);
  const restarted = configureSceneZeroHangman(started, started.wordId, { start: true });
  expectFullRound(restarted, 60);
  const lost = loseSceneZeroHangman(restarted);
  const retry = restartSceneZeroHangmanRetry(prepareSceneZeroHangmanRetry(lost));
  assert.equal(retry.wordId, started.wordId, "a repetição preserva a palavra");
  expectFullRound(retry, 30);
  const immediateWin = startSceneZeroHangman(ready);
  assert.equal(winSceneZeroHangman(immediateWin).timer.remainingSeconds, 60, "concluir durante a preparação não acrescenta os segundos do apito ao resultado");
  console.log("PASS hangman timer cue: prepared gate, 60s start/restart, same-word 30s retry, one-second silence and full-duration countdown");
} finally {
  mock.timers.reset();
}
