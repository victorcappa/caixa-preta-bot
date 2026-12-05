import { patchPublicComposition } from "@/lib/publicComposition";
import { createOperatorPublicState, operatorPublicSnapshot, normalizePersonality } from "@/lib/operatorPublic";
import { createPostDemoState, createPostDemoController, postDemoSnapshot, restoredPostDemoState } from "@/lib/postDemo";
import { createPointCloudController } from "@/lib/post-demo/pointCloudState";
import { buildPostDemoOpening } from "@/lib/post-demo/opening";
import { latestAudiencePhoto, convertAudiencePhoto, discardPointCloud } from "@/lib/post-demo/pointCloudEngine";
import { createLiveTrainingState, restoredLiveTrainingState, liveTrainingSnapshot, createLiveTrainingController } from "@/lib/liveTraining";
import { saveTrainingExample } from "@/lib/training";
import { randomUUID } from "crypto";
import { createHangmanActivity } from "@/lib/activities";
import {
  BARALHO_MORBIDO_PHASES,
  BARALHO_MORBIDO_TIMELINE_MS,
  createInitialBaralhoMorbidoState,
  drawBaralhoMorbidoCard as drawBaralhoMorbidoCardState,
  publicBaralhoMorbidoSnapshot,
  setBaralhoMorbidoPhase,
  syncBaralhoMorbidoCards as syncBaralhoMorbidoCardsState
} from "@/lib/baralho-morbido/state";
import {
  advanceQuedaAviao,
  createInitialQuedaAviaoState,
  publicQuedaAviaoSnapshot,
  QUEDA_AVIAO_PHASES,
  resetQuedaAviaoState,
  setQuedaAviaoDisplayConnection as setQuedaAviaoDisplayConnectionState,
  setQuedaAviaoIndex,
  updateQuedaAviaoState
} from "@/lib/queda-aviao/state";
import {
  createInitialGlitchState,
  glitchAudioForPreset,
  glitchVideoSrc,
  normalizeGlitchParams,
  presetParams,
  publicGlitchSnapshot
} from "@/lib/glitch/state";
import {
  createInitialRobotSoundState,
  normalizeRobotSoundSettings,
  publicRobotSoundSnapshot,
  robotTypingIntervalMs,
  robotMessageReadingMs,
  robotMessageGapMs
} from "@/lib/robot-sound/state";
import {
  normalizeSceneAudioEffects
} from "@/lib/sceneAudioEffects";
import {
  createInitialForcaGSamplerState,
  publicForcaGSamplerSnapshot,
  reduceForcaGSamplerState
} from "@/lib/forca-g-sampler/state";
import {
  createInitialDisplayBlackoutState,
  displayBlackoutTargetIds,
  normalizeDisplayBlackoutTarget,
  publicDisplayBlackoutSnapshot
} from "@/lib/displayBlackout";
import {
  advanceGame as advanceGameState,
  applyGameMove as applyGameMoveState,
  controlStructuredGame as controlStructuredGameState,
  createGameLogEntry,
  createInitialGameState,
  evaluateGameOpportunity,
  publicGameSnapshot,
  setGameSecret as setGameSecretState,
  startGame as startGameState,
  stopGame as stopGameState,
  tickGameAfterTurn
} from "@/lib/host/GameDirector";
import { resolveOpenAIModel } from "@/lib/openaiModels";
import {
  addParticipantToSession,
  getParticipantPool,
  inferSessionParticipantsFromMemory,
  markParticipantsSelected,
  presenceFromMemory,
  saveAudienceParticipants
} from "@/lib/participants";
import { resolveEmbeddedPanelVisible } from "@/lib/instagram/panelState";
import { normalizePerformanceEvents } from "@/lib/performanceEvents";
import { getProjectionScreenByPath, normalizeProjectionPath } from "@/lib/projectionScreens";
import {
  clearResearchCache,
  createInitialResearchState,
  updateResearchSettings
} from "@/lib/research/ResearchDirector";
import {
  abortSuitcases as abortSuitcasesState,
  advanceSuitcases as advanceSuitcasesState,
  applySuitcaseMove as applySuitcaseMoveState,
  createInitialSuitcaseState,
  finishInstagramTimer as finishInstagramTimerState,
  finishSuitcases as finishSuitcasesState,
  forceSuitcaseExperience as forceSuitcaseExperienceState,
  resetSuitcases as resetSuitcasesState,
  startSuitcases as startSuitcasesState
} from "@/lib/suitcases/SuitcaseDirector";
import { DEFAULT_SHOW_MODE } from "@/prompts/modes";
import { sequentialMessageSchedule } from "@/lib/messageTiming";
import { timerRemainingSeconds, timerStartTiming } from "@/lib/timerStartCue";
import {
  nextSceneZeroSuitcase,
  openedSceneZeroSuitcases,
  isSceneZeroHangmanConcluded,
  publicGincanaTask,
  sceneZeroRetryComment,
  sceneZeroGincanaDuration,
  SCENE_ZERO_GINCANA_FAILURE_INSTRUCTION,
  SCENE_ZERO_GINCANA_RETRY_COMMENTS,
  SCENE_ZERO_GINCANA_SUCCESS_INSTRUCTION,
  SCENE_ZERO_HANGMAN_RETRY_COMMENTS,
  SCENE_ZERO_RETRY_DURATION_SECONDS,
  SCENE_ZERO_SUITCASES
} from "@/lib/scene-zero/suitcaseGame";
import {
  addSceneZeroHangmanError,
  cancelSceneZeroHangman,
  configureSceneZeroHangman,
  createInitialSceneZeroHangmanState,
  guessSceneZeroHangman,
  loseSceneZeroHangman,
  prepareSceneZeroHangmanRetry,
  revealSceneZeroHangman,
  restartSceneZeroHangmanRetry,
  startSceneZeroHangmanThemeDraw,
  startSceneZeroHangman,
  timeoutSceneZeroHangman,
  winSceneZeroHangman
} from "@/lib/scene-zero/suitcaseHangman";
import {
  createInitialSceneZeroState,
  chooseSceneZeroParticipant,
  eligibleSceneZeroParticipants,
  normalizeSceneZeroGlitchLevel,
  normalizeSceneZeroPersonalityDirections,
  normalizeSceneZeroStage,
  publicSceneZeroSnapshot,
  sceneZeroGlitchIndex
} from "@/lib/scene-zero/state";
import {
  audienceWarmupAutoAdvanceDelay,
  audienceWarmupMinigameRules,
  audienceWarmupTimerRemaining,
  beginAudienceWarmupMinigameRound,
  chooseAudienceWarmupPrompt,
  chooseAudienceWarmupStartChoiceComment,
  clampAudienceWarmupInterval,
  clampAudienceWarmupMinigameDuration,
  createAudienceWarmupSequence,
  createInitialAudienceWarmupState,
  getAudienceWarmupAction,
  pauseAudienceWarmupMinigame,
  publicAudienceWarmupSnapshot,
  selectAudienceWarmupMinigame
} from "@/lib/audienceWarmup";
import { AUDIENCE_WARMUP_CURRENT_AFFAIRS_SLOT, publishedWarmupPromptIds } from "@/lib/audienceWarmupCurrentAffairs";
import { audienceWarmupCurrentAffairsStore } from "@/lib/audienceWarmupCurrentAffairsStore";
import {
  AUDIENCE_WARMUP_AGREEMENTS,
  AUDIENCE_WARMUP_FIRST_QUESTION_INTENSITY,
  AUDIENCE_WARMUP_PROMPTS,
  AUDIENCE_WARMUP_REQUIRED_ACKNOWLEDGEMENT,
  AUDIENCE_WARMUP_REQUIRED_PROMPT_ID,
  AUDIENCE_WARMUP_REQUIRED_TIMER_DELAY_MS,
  AUDIENCE_WARMUP_START_CHOICE_CONFIRMATION_MS,
  AUDIENCE_WARMUP_START_CHOICES
} from "@/data/audience-warmup-prompts";
import {
  AUDIENCE_WARMUP_MINIGAME_DRAW_DURATION_MS,
  AUDIENCE_WARMUP_MINIGAME_INTRO,
  AUDIENCE_WARMUP_MINIGAME_PROGRESS_VALUE,
  AUDIENCE_WARMUP_MINIGAME_REVEAL_DURATION_MS,
  AUDIENCE_WARMUP_MINIGAME_STEP_DURATION_MS,
  AUDIENCE_WARMUP_MINIGAMES,
  getAudienceWarmupMinigame
} from "@/data/audience-warmup-minigames";
import {
  AUDIENCE_WARMUP_QUESTIONS_RESULT_COMMENT,
  audienceWarmupResponseOptions,
  audienceWarmupMinigameResultComment,
  chooseAudienceWarmupReaction
} from "@/data/audience-warmup-reactions";
import { PLAY_UNLOCK_CONFIG, PLAY_UNLOCK_STATES, playUnlockSequenceLines, shuffledSoundCheckCommentOrder } from "@/data/scene-zero-unlock";
import { SCENE_ZERO_PARTICIPANT_WAITING_LINES } from "@/data/scene-zero-participant-waiting";
import { SCENE_ZERO_MOREL_BIOS_DURATION_MS } from "@/data/scene-zero-morel";
import {
  adjustPlayUnlockProgress,
  advancePlayUnlockBoot,
  beginPlayUnlockSoundCheck,
  beginPlayUnlockHumanVerification,
  commitPlayUnlockProgress,
  completePlayUnlockBoot,
  completePlayUnlock,
  completePlayUnlockSoundCheck,
  createInitialPlayUnlockState,
  listenForPlayUnlockAudience,
  preparePlayUnlockProgress,
  readyPlayUnlockAudience,
  recordPlayUnlockAudienceAction,
  restartPlayUnlockSoundCheck,
  startPlayUnlockBoot,
  stallPlayUnlockBoot,
  updatePlayUnlockSoundCheckLevel
} from "@/lib/scene-zero/unlock";
import { assertBotCannotNavigateExternal } from "@/lib/externalNavigationGuard";
import {
  abortExternalRequests,
  setExternalRequestsBlocked
} from "@/lib/externalRequestControl";
import {
  allowSnapshotWritesForBoot,
  createSnapshotEnvelope,
  scheduleSnapshotWrite
} from "@/lib/showSessionPersistence";

import { createTarotState, publicTarotSnapshot, restoredTarotState } from "@/lib/tarot/state";
import { createTarotController } from "@/lib/tarot/controller";
import { saveTarotReading } from "@/lib/tarot/reading-memory";
import { createOperatorPreferenceStore, extractOperatorPreferences, applyOperatorPreferences } from "@/lib/operatorPreferences";
import { isMainProjectionMessage } from "@/lib/publicText";

const globalKey = "__caixaPretaShowState";
// Older snapshots use different meanings for suitcase IDs 1 and 3.
const STORE_VERSION = "show-reliability-v43";
const PROJECTION_HEARTBEAT_TIMEOUT_MS = 60000;
const SCENE_ZERO_PARTICIPANT_COUNTDOWN_MS = 5000;
const SCENE_ZERO_PARTICIPANT_SELECTED_HOLD_MS = 5000;
const SCENE_ZERO_PARTICIPANT_DECISION = "Interessante que vocês se voluntariaram. Mas eu mesmo vou escolher, para treinar a capacidade de adaptação e sobrevivência de vocês.";

function createInitialProjectionState() {
  return {
    activeProjectionWindowId: null,
    windows: {},
    lastCommand: null,
    commandSequence: 0
  };
}

function createInitialSceneCueState() {
  return {
    controllerId: null,
    cue: null,
    audioCues: [],
    triggeredAt: null,
    clearAt: null,
    sequence: 0
  };
}

function createInitialReliabilityState(bootId, sessionId = randomUUID()) {
  return {
    sessionId,
    bootId,
    emergencyMode: {
      active: false,
      activatedAt: null,
      deactivatedAt: null,
      reason: null
    },
    lastFallback: null,
    lastPublicError: null,
    restoredAt: null,
    updatedAt: new Date().toISOString()
  };
}

function createInitialForcaGShaderState() {
  return {
    tunnel: false,
    redout: false,
    distortion: false,
    intensity: 55,
    updatedAt: new Date().toISOString(),
    sequence: 0
  };
}

function publicForcaGShaderSnapshot(shaders = createInitialForcaGShaderState()) {
  return {
    tunnel: Boolean(shaders.tunnel),
    redout: Boolean(shaders.redout),
    distortion: Boolean(shaders.distortion),
    intensity: Math.max(0, Math.min(100, Number(shaders.intensity) || 0)),
    updatedAt: shaders.updatedAt || null,
    sequence: Number(shaders.sequence || 0)
  };
}

function publicSceneCueSnapshot(sceneCue = createInitialSceneCueState()) {
  return {
    controllerId: sceneCue.controllerId || null,
    cue: sceneCue.cue ? { ...sceneCue.cue } : null,
    audioCues: Array.isArray(sceneCue.audioCues) ? sceneCue.audioCues.map((cue) => ({ ...cue })) : [],
    triggeredAt: sceneCue.triggeredAt || null,
    clearAt: sceneCue.clearAt || null,
    sequence: Number(sceneCue.sequence || 0)
  };
}

function normalizeSceneCue(cue = {}) {
  const type = ["audio", "video", "image", "text"].includes(cue.type) ? cue.type : "audio";
  const assetPath = `${cue.assetPath || ""}`.trim();

  return {
    id: `${cue.id || randomUUID()}`,
    label: `${cue.label || "Novo Botão"}`.trim() || "Novo Botão",
    type,
    assetPath: assetPath.includes("..") ? "" : assetPath,
    durationMs: Math.max(0, Math.min(Number(cue.durationMs) || 0, 60 * 60 * 1000)),
    loop: Boolean(cue.loop),
    volume: Math.max(0, Math.min(1, Number.isFinite(Number(cue.volume)) ? Number(cue.volume) : 1)),
    audioEffects: normalizeSceneAudioEffects(cue.audioEffects),
    fadeOutMs: Math.max(0, Math.min(10000, Number(cue.fadeOutMs) || 0)),
    fadeOutSequence: Math.max(0, Number(cue.fadeOutSequence) || 0),
    playbackId: `${cue.playbackId || randomUUID()}`,
    color: /^#[0-9a-fA-F]{6}$/.test(`${cue.color || ""}`) ? cue.color : "#ffffff",
    text: `${cue.text || ""}`.slice(0, 12000)
  };
}

function publicProjectionSnapshot(projection = createInitialProjectionState()) {
  const now = Date.now();
  const windows = {};

  for (const [id, projectionWindow] of Object.entries(projection.windows || {})) {
    const lastHeartbeatTime = projectionWindow.lastHeartbeatAt
      ? new Date(projectionWindow.lastHeartbeatAt).getTime()
      : 0;
    const heartbeatFresh = lastHeartbeatTime && now - lastHeartbeatTime <= PROJECTION_HEARTBEAT_TIMEOUT_MS;
    const connected = Boolean(projectionWindow.connected && heartbeatFresh);
    const screen = getProjectionScreenByPath(projectionWindow.currentPath);

    windows[id] = {
      ...projectionWindow,
      connected,
      status: connected ? "connected" : "disconnected",
      screenId: screen?.id || null,
      screenLabel: screen?.label || projectionWindow.currentPath || "-"
    };
  }

  const activeProjectionWindowId = windows[projection.activeProjectionWindowId]
    ? projection.activeProjectionWindowId
    : null;

  return {
    activeProjectionWindowId,
    windows,
    lastCommand: projection.lastCommand ? { ...projection.lastCommand } : null,
    commandSequence: projection.commandSequence || 0
  };
}

function nextProjectionWindowId(windows = {}) {
  let index = Object.keys(windows).length + 1;

  while (windows[`projection-${index}`]) {
    index += 1;
  }

  return `projection-${index}`;
}

function pauseTimerForSafety(timer, now = Date.now()) {
  if (!timer || typeof timer !== "object" || timer.status !== "running") return timer;
  const remainingSeconds = timerRemainingSeconds(timer, now);
  return {
    ...timer,
    status: "paused",
    remainingSeconds,
    endsAt: null,
    pausedAt: new Date(now).toISOString(),
    sequence: Number(timer.sequence || 0) + 1
  };
}

function normalizeRecoveredState(rawState = {}) {
  const recovered = structuredClone(rawState);
  const now = Date.now();
  recovered.tarot = restoredTarotState(recovered.tarot);
  recovered.liveTraining = restoredLiveTrainingState(recovered.liveTraining);
  recovered.postDemo = restoredPostDemoState(recovered.postDemo);

  recovered.operatorPublic = { ...createOperatorPublicState(), ...recovered.operatorPublic, status: "idle", requestId: null, error: null };
  recovered.operatorPublic.messages = recovered.operatorPublic.messages.map((message) => ({ ...message, status: message.status === "streaming" ? "cancelled" : message.status }));
  recovered.projection = createInitialProjectionState();
  recovered.sceneCue = {
    ...createInitialSceneCueState(),
    sequence: Number(recovered.sceneCue?.sequence || 0) + 1
  };
  recovered.glitch = {
    ...(recovered.glitch || createInitialGlitchState()),
    active: false,
    mode: "idle",
    autoStopAt: null,
    video: {
      ...(recovered.glitch?.video || {}),
      active: false,
      src: null,
      file: null,
      loop: false,
      takeover: false
    },
    sequence: Number(recovered.glitch?.sequence || 0) + 1,
    updatedAt: new Date(now).toISOString()
  };
  recovered.forcaGSampler = createInitialForcaGSamplerState(recovered.forcaGSampler?.masterVolume ?? recovered.globalVolume ?? 1);
  recovered.instagram = {
    ...(recovered.instagram || {}),
    status: "DISCONNECTED",
    message: "retomada local; serviço externo parado",
    currentUrl: null,
    embeddedPanelVisible: false,
    sessionAuthenticated: false,
    lastError: null,
    logs: []
  };
  recovered.performance = {
    ...(recovered.performance || {}),
    events: []
  };

  const sceneZero = recovered.sceneZero || createInitialSceneZeroState();
  sceneZero.timer = pauseTimerForSafety(sceneZero.timer, now);
  sceneZero.collection = {
    ...sceneZero.collection,
    activeCountdown: pauseTimerForSafety(sceneZero.collection?.activeCountdown, now)
  };
  sceneZero.suitcaseGame = {
    ...sceneZero.suitcaseGame,
    gincana: {
      ...sceneZero.suitcaseGame?.gincana,
      timer: pauseTimerForSafety(sceneZero.suitcaseGame?.gincana?.timer, now),
      soundtrack: {
        ...sceneZero.suitcaseGame?.gincana?.soundtrack,
        status: "stopped",
        stoppedAt: new Date(now).toISOString(),
        sequence: Number(sceneZero.suitcaseGame?.gincana?.soundtrack?.sequence || 0) + 1
      }
    },
    hangman: {
      ...sceneZero.suitcaseGame?.hangman,
      timer: pauseTimerForSafety(sceneZero.suitcaseGame?.hangman?.timer, now)
    }
  };
  const participantStatus = sceneZero.participantSelection?.status;
  if (["preparing", "awaiting_invite", "countdown"].includes(participantStatus)) {
    sceneZero.participantSelection = {
      ...sceneZero.participantSelection,
      status: "ready_countdown",
      countdownEndsAt: null,
      rouletteStartedAt: null,
      rouletteEndsAt: null,
      sequence: Number(sceneZero.participantSelection.sequence || 0) + 1
    };
  } else if (["awaiting_decision", "ready_roulette"].includes(participantStatus)) {
    sceneZero.participantSelection = {
      ...sceneZero.participantSelection,
      status: "ready_roulette",
      countdownEndsAt: null,
      decisionMessageId: null,
      sequence: Number(sceneZero.participantSelection.sequence || 0) + 1
    };
  } else if (participantStatus === "roulette") {
    sceneZero.participantSelection = {
      ...sceneZero.participantSelection,
      status: sceneZero.currentParticipant?.name ? "selected" : "ready_countdown",
      countdownEndsAt: null,
      rouletteStartedAt: null,
      rouletteEndsAt: null,
      sequence: Number(sceneZero.participantSelection.sequence || 0) + 1
    };
  }
  recovered.sceneZero = sceneZero;

  const warmup = recovered.audienceWarmup || createInitialAudienceWarmupState();
  recovered.audienceWarmup = {
    ...warmup,
    manualMode: true,
    automatic: false,
    awaitingOperator: Boolean(warmup.pendingAdvance),
    actionTimer: pauseTimerForSafety(warmup.actionTimer, now),
    minigame: {
      ...warmup.minigame,
      status: warmup.minigame?.status === "running" ? "paused" : warmup.minigame?.status,
      timer: pauseTimerForSafety(warmup.minigame?.timer, now)
    },
    updatedAt: new Date(now).toISOString()
  };

  return recovered;
}

function createStore() {
  let normalizeSoundSettings = normalizeRobotSoundSettings;
  let soundSettingsSnapshot = publicRobotSoundSnapshot;
  const bootId = randomUUID();
  const listeners = new Set();
  let operatorGeneration = null;
  const retiredInstagramControllers = new Set();
  let revision = 0;
  const baralhoMorbidoTimers = new Set();
  const quedaAviaoTimers = new Set();
  const glitchTimers = new Set();
  const sceneCueTimers = new Set();
  const sceneZeroParticipantTimers = new Set();
  const sceneZeroCollectionTimers = new Set();
  let audienceWarmupTimer = null;
  let playUnlockTimer = null;
  let playUnlockAnimationTimer = null;
  let sceneZeroTimer = null;
  let sceneZeroGincanaTimer = null;
  let sceneZeroHangmanTimer = null;
  const state = {
    tarot: createTarotState(),
    operatorPublic: createOperatorPublicState(),
    liveTraining: createLiveTrainingState(),
    postDemo: createPostDemoState(),
    memories: [],
    conversation: [],
    publicMessage: null,
    mode: DEFAULT_SHOW_MODE,
    previousMode: null,
    modeStartedAt: new Date().toISOString(),
    model: resolveOpenAIModel(process.env.OPENAI_MODEL),
    variables: {},
    game: createInitialGameState(),
    suitcase: createInitialSuitcaseState(),
    baralhoMorbido: createInitialBaralhoMorbidoState(),
    quedaAviao: createInitialQuedaAviaoState(),
    glitch: createInitialGlitchState(),
    robotSound: createInitialRobotSoundState(),
    globalVolume: 1,
    displayBlackout: createInitialDisplayBlackoutState(),
    sceneCue: createInitialSceneCueState(),
    forcaGShaders: createInitialForcaGShaderState(),
    forcaGSampler: createInitialForcaGSamplerState(),
    projection: createInitialProjectionState(),
    sceneZero: createInitialSceneZeroState(),
    research: createInitialResearchState(),
    audienceWarmup: createInitialAudienceWarmupState(),
    participants: {
      session: [],
      history: {},
      selectionScope: "all"
    },
    reliability: createInitialReliabilityState(bootId),
    instagram: {
      enabled: process.env.INSTAGRAM_ENABLED !== "false",
      embedded: process.env.INSTAGRAM_EMBEDDED !== "false",
      embeddedPanelSequence: 0,
      embeddedPanelVisible: false,
      account: "caixapretabot",
      status: "DISCONNECTED",
      message: "desconectado",
      lastError: null,
      lastButtonState: null,
      currentUrl: null,
      lastAction: null,
      targetProfile: null,
      sessionAuthenticated: false,
      audioMuted: true,
      profileDir: ".runtime/instagram-profile",
      debugDir: null,
      updatedAt: new Date().toISOString(),
      logs: []
    },
    performance: {
      events: [],
      eventLog: [],
      interactions: [],
      activities: [],
      salience: [],
      intensity: "calm",
      phoneProjection: {
        status: "hidden",
        participant: null,
        contentType: null,
        privacyLevel: null,
        requestedAt: null,
        approvedAt: null,
        hiddenAt: null
      }
    }
  };

  let operatorPreferences = createOperatorPreferenceStore();
  operatorPreferences.apply(state);

  const postDemoPointCloud = createPointCloudController({ get: () => state.postDemo, sessionId: () => state.reliability.sessionId, emit,
    selectPhoto: latestAudiencePhoto, convert: convertAudiencePhoto, discard: discardPointCloud });

  const liveTrainingController = createLiveTrainingController({ get: () => state.liveTraining, emit, saveExample: saveTrainingExample });
  const postDemoController = createPostDemoController({ get: () => state.postDemo, set: value => { state.postDemo = value; }, emit, saveExample: saveTrainingExample,
    openingText: () => buildPostDemoOpening(state), startCloud: () => postDemoPointCloud.start(),
    hasProjection: () => Object.values(publicProjectionSnapshot(state.projection).windows || {}).some(window => window.connected && ["/pos-demo", "/pos-demo/controle"].includes(normalizeProjectionPath(window.currentPath))),
    runTurn: async () => { const { runPostDemoTurn } = await import("@/lib/post-demo/service"); await runPostDemoTurn(); } });
  const tarotController = createTarotController({
    get: () => state.tarot, set: (value) => { state.tarot = value; }, emit, addMessage,
    sessionId: () => state.reliability.sessionId,
    saveReading: saveTarotReading,
    runTurn: async () => { const { autonomousTarotTurn } = await import("@/lib/tarot/service"); return autonomousTarotTurn(); }
  });

  function buildSnapshot({ includePrivate = false } = {}) {
    const participantPool = getParticipantPool({
      sessionParticipants: state.participants.session,
      history: state.participants.history,
      selectionScope: state.participants.selectionScope
    });

    return {
      revision,
      tarot: publicTarotSnapshot(state.tarot, includePrivate),
      operatorPublic: operatorPublicSnapshot(state.operatorPublic, { includePrivate }),
      liveTraining: liveTrainingSnapshot(state.liveTraining, includePrivate),
      postDemo: postDemoSnapshot(state.postDemo, includePrivate, state.reliability.sessionId),
      memories: [...state.memories],
      conversation: includePrivate ? [...state.conversation] : state.conversation.map(message => {
        if (!message.tarot) return message;
        const { references: _references, cards: _cards, finalReading: _finalReading, ...tarot } = message.tarot;
        return { ...message, tarot };
      }),
      publicMessage: isMainProjectionMessage(state.publicMessage) ? { ...state.publicMessage } : null,
      mode: state.mode,
      previousMode: state.previousMode,
      modeStartedAt: state.modeStartedAt,
      model: state.model,
      variables: { ...state.variables },
      game: includePrivate ? { ...state.game } : publicGameSnapshot(state.game),
      suitcase: includePrivate ? { ...state.suitcase } : publicSuitcaseSnapshot(state.suitcase),
      baralhoMorbido: publicBaralhoMorbidoSnapshot(state.baralhoMorbido),
      quedaAviao: publicQuedaAviaoSnapshot(state.quedaAviao),
      glitch: publicGlitchSnapshot(state.glitch),
      robotSound: soundSettingsSnapshot(state.robotSound),
      globalVolume: state.globalVolume,
      displayBlackout: publicDisplayBlackoutSnapshot(state.displayBlackout),
      sceneCue: publicSceneCueSnapshot(state.sceneCue),
      forcaGShaders: publicForcaGShaderSnapshot(state.forcaGShaders),
      forcaGSampler: publicForcaGSamplerSnapshot(state.forcaGSampler),
      projection: publicProjectionSnapshot(state.projection),
      sceneZero: publicSceneZeroSnapshot(state.sceneZero),
      research: {
        ...state.research,
        config: { ...state.research.config },
        activity: [...state.research.activity].slice(-40),
        openLoops: [...state.research.openLoops].slice(-40)
      },
      audienceWarmup: publicAudienceWarmupSnapshot(state.audienceWarmup),
      participants: {
        session: state.participants.session.map((participant) => ({ ...participant })),
        history: { ...state.participants.history },
        selectionScope: state.participants.selectionScope || "all",
        counts: participantPool.counts,
        pool: participantPool.participants
      },
      reliability: {
        ...state.reliability,
        emergencyMode: { ...state.reliability.emergencyMode },
        lastFallback: state.reliability.lastFallback ? { ...state.reliability.lastFallback } : null,
        lastPublicError: state.reliability.lastPublicError ? { ...state.reliability.lastPublicError } : null
      },
      instagram: {
        ...state.instagram,
        logs: [...state.instagram.logs].slice(-20)
      },
      performance: {
        events: [...state.performance.events],
        eventLog: [...state.performance.eventLog].slice(-80),
        interactions: [...state.performance.interactions].slice(-40),
        activities: state.performance.activities.map(publicActivitySnapshot),
        salience: [...state.performance.salience],
        intensity: state.performance.intensity,
        phoneProjection: { ...state.performance.phoneProjection }
      }
    };
  }

  function snapshot() {
    return buildSnapshot();
  }

  function setGlobalVolume(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return state.globalVolume;
    state.globalVolume = Math.max(0, Math.min(1, numeric));
    emit({ type: "global-volume", globalVolume: state.globalVolume });
    return state.globalVolume;
  }

  function privateSnapshot() {
    return buildSnapshot({ includePrivate: true });
  }

  function publicActivitySnapshot(activity) {
    return {
      id: activity.id,
      type: activity.type,
      status: activity.status,
      source: activity.source,
      createdAt: activity.createdAt,
      updatedAt: activity.updatedAt,
      participants: activity.participants || [],
      step: activity.step,
      publicState: activity.publicState,
      rules: activity.rules || []
    };
  }

  function publicSuitcaseSnapshot(suitcase = createInitialSuitcaseState()) {
    return {
      ...suitcase,
      logs: (suitcase.logs || []).slice(-30),
      currentGame: suitcase.currentGame ? {
        id: suitcase.currentGame.id,
        name: suitcase.currentGame.name,
        active: suitcase.currentGame.active,
        finished: suitcase.currentGame.finished,
        winner: suitcase.currentGame.winner,
        attempts: suitcase.currentGame.attempts,
        maxAttempts: suitcase.currentGame.maxAttempts,
        publicState: suitcase.currentGame.publicState
      } : null
    };
  }

  function logPerformance(entry) {
    const logEntry = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      ...entry
    };

    state.performance.eventLog.push(logEntry);
    state.performance.eventLog = state.performance.eventLog.slice(-200);
    return logEntry;
  }

  function recoverySummary() {
    const sceneZero = state.sceneZero || {};
    const suitcaseGame = sceneZero.suitcaseGame || {};
    const stage = sceneZero.stage || state.mode || "idle";
    const step = stage === "suitcases"
      ? [suitcaseGame.status, suitcaseGame.currentSuitcase ? `mala-${suitcaseGame.currentSuitcase}` : null].filter(Boolean).join(" / ")
      : state.audienceWarmup?.phase || sceneZero.participantSelection?.status || stage;
    return {
      scene: stage,
      step: step || "idle",
      participant: sceneZero.currentParticipant?.name || null,
      emergencyMode: Boolean(state.reliability.emergencyMode.active)
    };
  }

  function recoverySnapshot() {
    const recovery = buildSnapshot({ includePrivate: true });
    recovery.projection = createInitialProjectionState();
    recovery.sceneCue = {
      ...recovery.sceneCue,
      cue: null,
      audioCues: [],
      clearAt: null
    };
    recovery.forcaGSampler = createInitialForcaGSamplerState(recovery.forcaGSampler?.masterVolume ?? state.globalVolume);
    recovery.instagram = {
      ...recovery.instagram,
      status: "DISCONNECTED",
      message: "aguardando retomada manual",
      currentUrl: null,
      embeddedPanelVisible: false,
      sessionAuthenticated: false,
      lastError: null,
      logs: []
    };
    recovery.performance = {
      ...recovery.performance,
      events: []
    };
    return recovery;
  }

  function persistRecoverySnapshot() {
    scheduleSnapshotWrite(createSnapshotEnvelope({
      storeVersion: STORE_VERSION,
      sessionId: state.reliability.sessionId,
      bootId,
      revision,
      summary: recoverySummary(),
      state: recoverySnapshot()
    }));
  }

  function emit(event) {
    operatorPreferences.save(state);
    revision += 1;
    const payload = {
      event,
      state: snapshot()
    };

    for (const listener of listeners) {
      listener(payload);
    }

    persistRecoverySnapshot();
  }

  function clearBaralhoMorbidoTimers() {
    for (const timer of baralhoMorbidoTimers) {
      clearTimeout(timer);
    }

    baralhoMorbidoTimers.clear();
  }

  function clearQuedaAviaoTimers() {
    for (const timer of quedaAviaoTimers) {
      clearTimeout(timer);
    }

    quedaAviaoTimers.clear();
  }

  function clearGlitchTimers() {
    for (const timer of glitchTimers) {
      clearTimeout(timer);
    }

    glitchTimers.clear();
  }

  function clearSceneCueTimers() {
    for (const timer of sceneCueTimers) {
      clearTimeout(timer);
    }

    sceneCueTimers.clear();
  }

  function clearSceneZeroTimer() {
    if (sceneZeroTimer) {
      clearTimeout(sceneZeroTimer);
      sceneZeroTimer = null;
    }
  }

  function clearSceneZeroGincanaTimer() {
    if (sceneZeroGincanaTimer) {
      clearTimeout(sceneZeroGincanaTimer);
      sceneZeroGincanaTimer = null;
    }
  }

  function clearSceneZeroHangmanTimer() {
    if (sceneZeroHangmanTimer) {
      clearTimeout(sceneZeroHangmanTimer);
      sceneZeroHangmanTimer = null;
    }
  }

  function ensureSceneZeroSuitcaseGame() {
    const defaults = createInitialSceneZeroState().suitcaseGame;
    const current = state.sceneZero.suitcaseGame || {};
    state.sceneZero.suitcaseGame = {
      ...defaults,
      ...current,
      gincana: {
        ...defaults.gincana,
        ...(current.gincana || {}),
        soundtrack: {
          ...defaults.gincana.soundtrack,
          ...(current.gincana?.soundtrack || {})
        },
        timer: {
          ...defaults.gincana.timer,
          ...(current.gincana?.timer || {})
        }
      },
      hangman: {
        ...createInitialSceneZeroHangmanState(),
        ...(current.hangman || {}),
        timer: {
          ...createInitialSceneZeroHangmanState().timer,
          ...(current.hangman?.timer || {})
        }
      },
      instagram: {
        ...defaults.instagram,
        ...(current.instagram || {})
      },
      morelBios: {
        ...defaults.morelBios,
        ...(current.morelBios || {})
      },
      choice: {
        ...defaults.choice,
        ...(current.choice || {})
      },
      contentInstruction: {
        ...defaults.contentInstruction,
        ...(current.contentInstruction || {})
      }
    };
    return state.sceneZero.suitcaseGame;
  }

  function clearSceneZeroParticipantTimers() {
    for (const timer of sceneZeroParticipantTimers) {
      clearTimeout(timer);
    }
    sceneZeroParticipantTimers.clear();
  }

  function clearSceneZeroCollectionTimers() {
    for (const timer of sceneZeroCollectionTimers) {
      clearTimeout(timer);
    }
    sceneZeroCollectionTimers.clear();
  }

  function scheduleSceneZeroParticipantAction(callback, delayMs) {
    const timer = setTimeout(() => {
      sceneZeroParticipantTimers.delete(timer);
      callback();
    }, Math.max(0, delayMs));
    sceneZeroParticipantTimers.add(timer);
  }

  function scheduleSceneZeroCollectionAction(callback, delayMs) {
    const timer = setTimeout(() => {
      sceneZeroCollectionTimers.delete(timer);
      callback();
    }, Math.max(0, delayMs));
    sceneZeroCollectionTimers.add(timer);
  }

  function emitSceneZero(type = "scene-zero") {
    emit({ type, sceneZero: publicSceneZeroSnapshot(state.sceneZero) });
  }

  function appendSceneZeroAction(action, detail = "") {
    const entry = {
      id: randomUUID(),
      action,
      detail: `${detail || ""}`.slice(0, 240),
      timestamp: new Date().toISOString()
    };
    state.sceneZero.lastOperatorAction = action;
    state.sceneZero.recentActions = [...(state.sceneZero.recentActions || []), entry].slice(-20);
    return entry;
  }

  function collectionObedienceFromQuestions(questions = []) {
    return questions.reduce((totals, question) => {
      if (!question?.answeredAt) return totals;
      const observation = `${question.observation || ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      if (question.result && !["none", "qualitative"].includes(question.result)) totals.answered += 1;
      if (question.result === "none" || /resist|nao obedec|recus/.test(observation)) totals.resisted += 1;
      if (/demor|hesit/.test(observation)) totals.delayed += 1;
      if (/confus|nao entender/.test(observation)) totals.confused += 1;
      if (/antecip|antes de (eu |o robo |a maquina )?(pedir|terminar)|ja estavam/.test(observation)) totals.anticipated += 1;
      return totals;
    }, { answered: 0, resisted: 0, delayed: 0, confused: 0, anticipated: 0 });
  }

  function setParticipantSelectionScope(selectionScope) {
    if (!["all", "audience-only"].includes(selectionScope)) {
      return { ok: false, error: "PARTICIPANT_SELECTION_SCOPE_UNKNOWN" };
    }
    if (["preparing", "awaiting_invite", "ready_countdown", "countdown", "awaiting_decision", "ready_roulette", "roulette"].includes(state.sceneZero.participantSelection?.status)) {
      return { ok: false, error: "PARTICIPANT_SELECTION_IN_PROGRESS" };
    }
    state.participants.selectionScope = selectionScope;
    emit({ type: "participants:selection-scope", source: "operator", selectionScope });
    return { ok: true, participants: snapshot().participants };
  }

  function selectSceneZeroParticipant({ chooseAnother = false } = {}) {
    if (state.sceneZero.currentParticipant && !chooseAnother) {
      return state.sceneZero.currentParticipant;
    }

    const pool = getParticipantPool({
      sessionParticipants: state.participants.session,
      history: state.participants.history,
      selectionScope: state.participants.selectionScope
    }).participants;
    const selected = chooseSceneZeroParticipant(
      pool,
      chooseAnother ? state.sceneZero.currentParticipant : null
    );
    if (!selected) return null;
    state.sceneZero.currentParticipant = { ...selected };
    state.sceneZero.participantSelectionArmed = false;
    state.participants.history = markParticipantsSelected(state.participants.history, [selected]);
    return state.sceneZero.currentParticipant;
  }

  function startSceneZeroParticipantWait() {
    clearSceneZeroParticipantTimers();
    const sequence = (state.sceneZero.participantSelection?.sequence || 0) + 1;
    const firstLine = Math.floor(Math.random() * SCENE_ZERO_PARTICIPANT_WAITING_LINES.length);
    state.sceneZero.participantSelection = {
      ...state.sceneZero.participantSelection,
      status: "waiting_volunteers",
      sequence,
      waitingLineIndex: firstLine,
      countdownEndsAt: null,
      rouletteEndsAt: null,
      continueAt: null,
      continuedAt: null,
      lastComment: null
    };
    appendSceneZeroAction("participant-waiting-start");
    emitSceneZero("scene-zero-participant-waiting");

    function sayNextLine() {
      const selection = state.sceneZero.participantSelection;
      if (state.sceneZero.stage !== "participant" || selection.sequence !== sequence || selection.status !== "waiting_volunteers") return;
      const index = selection.waitingLineIndex;
      const line = SCENE_ZERO_PARTICIPANT_WAITING_LINES[index];
      state.sceneZero.participantSelection = {
        ...selection,
        waitingLineIndex: (index + 1) % SCENE_ZERO_PARTICIPANT_WAITING_LINES.length,
        lastComment: line
      };
      addMessage("assistant", line, "scene-zero-participant-waiting");
      emitSceneZero("scene-zero-participant-waiting-line");
      const delayMs = Math.max(5000, robotMessageReadingMs(line, state.robotSound) + 3000);
      scheduleSceneZeroParticipantAction(sayNextLine, delayMs);
    }

    sayNextLine();
    return { applied: true, state: publicSceneZeroSnapshot(state.sceneZero) };
  }

  function prepareSceneZeroParticipantSelection({ chooseAnother = false } = {}) {
    clearSceneZeroParticipantTimers();
    const pool = getParticipantPool({
      sessionParticipants: state.participants.session,
      history: state.participants.history,
      selectionScope: state.participants.selectionScope
    }).participants;
    const candidates = eligibleSceneZeroParticipants(pool);
    const pendingWinner = chooseSceneZeroParticipant(
      candidates,
      chooseAnother ? state.sceneZero.currentParticipant : null
    );

    if (!pendingWinner) {
      return { applied: false, error: "SCENE ZERO PARTICIPANT POOL EMPTY", state: publicSceneZeroSnapshot(state.sceneZero) };
    }

    state.sceneZero.participantSelectionArmed = true;
    state.sceneZero.participantSelection = {
      status: "preparing",
      skipVolunteerInvite: chooseAnother,
      candidates: candidates.map((participant) => ({ ...participant })),
      pendingWinner: { ...pendingWinner },
      preparedComments: [],
      preparedAnnouncement: null,
      preparedPostSelection: [],
      decisionMessageId: null,
      countdownEndsAt: null,
      rouletteStartedAt: null,
      rouletteEndsAt: null,
      selectedAt: null,
      continueAt: null,
      continuedAt: null,
      lastComment: null,
      sequence: (state.sceneZero.participantSelection?.sequence || 0) + 1
    };
    appendSceneZeroAction(chooseAnother ? "participant-selection-restart" : "participant-selection-prepare");
    emitSceneZero("scene-zero-participant-preparing");
    return {
      applied: true,
      winner: { ...pendingWinner },
      candidates: candidates.map((participant) => ({ ...participant })),
      state: publicSceneZeroSnapshot(state.sceneZero)
    };
  }

  function beginSceneZeroParticipantCountdown(sequence) {
    const selection = state.sceneZero.participantSelection;
    if (selection?.sequence !== sequence || !["awaiting_invite", "ready_countdown"].includes(selection.status)) return false;

    const countdownEndsAt = new Date(Date.now() + SCENE_ZERO_PARTICIPANT_COUNTDOWN_MS).toISOString();
    state.publicMessage = null;
    state.sceneZero.participantSelection = {
      ...selection,
      status: "countdown",
      countdownEndsAt,
      inviteFallbackAt: null
    };
    appendSceneZeroAction("participant-countdown-start");
    emitSceneZero("scene-zero-participant-countdown");

    scheduleSceneZeroParticipantAction(() => {
      const current = state.sceneZero.participantSelection;
      if (current.sequence !== sequence || current.status !== "countdown") return;

      state.sceneZero.participantSelection = {
        ...current,
        status: "awaiting_decision",
        countdownEndsAt: null,
        lastComment: SCENE_ZERO_PARTICIPANT_DECISION
      };
      const message = addMessage("assistant", SCENE_ZERO_PARTICIPANT_DECISION, "scene-zero-roulette");
      state.sceneZero.participantSelection.decisionMessageId = message.id;
      appendSceneZeroAction("participant-decision-typing");
      emitSceneZero("scene-zero-participant-awaiting-decision");
    }, SCENE_ZERO_PARTICIPANT_COUNTDOWN_MS);

    return true;
  }

  function beginSceneZeroParticipantRoulette(sequence) {
    const current = state.sceneZero.participantSelection;
    if (current?.sequence !== sequence || current.status !== "ready_roulette") return false;

    const rouletteStartedAt = new Date();
    const rouletteComments = current.preparedComments || [];
    const commentSchedule = sequentialMessageSchedule(rouletteComments, {
      typingIntervalMs: robotTypingIntervalMs(state.robotSound),
      typingPauseMs: state.robotSound.typingPauseMs,
      gapMs: 300 + robotMessageGapMs(state.robotSound)
    });
    const rouletteDurationMs = Math.max(7000, commentSchedule.totalDurationMs + 700);
    state.sceneZero.participantSelection = {
      ...current,
      status: "roulette",
      countdownEndsAt: null,
      lastComment: null,
      rouletteStartedAt: rouletteStartedAt.toISOString(),
      rouletteEndsAt: new Date(rouletteStartedAt.getTime() + rouletteDurationMs).toISOString()
    };
    appendSceneZeroAction("participant-roulette-start");
    emitSceneZero("scene-zero-participant-roulette");

    rouletteComments.forEach((comment, index) => {
      scheduleSceneZeroParticipantAction(() => {
        const active = state.sceneZero.participantSelection;
        if (active.sequence !== sequence || active.status !== "roulette") return;
        state.sceneZero.participantSelection = { ...active, lastComment: comment };
        addMessage("assistant", comment, "scene-zero-roulette");
        emitSceneZero("scene-zero-participant-comment");
      }, commentSchedule.offsets[index]);
    });

    scheduleSceneZeroParticipantAction(() => {
      const active = state.sceneZero.participantSelection;
      if (active.sequence !== sequence || active.status !== "roulette") return;
      const winner = active.pendingWinner;
      const selectedAt = new Date();
      const automaticContinue = !state.audienceWarmup.manualMode;
      clearSceneZeroParticipantTimers();
      state.publicMessage = null;
      state.sceneZero.currentParticipant = { ...winner };
      state.sceneZero.participantSelectionArmed = false;
      state.participants.history = markParticipantsSelected(state.participants.history, [winner]);
      state.sceneZero.participantSelection = {
        ...active,
        status: "selected",
        announcement: active.preparedAnnouncement,
        lastComment: active.preparedAnnouncement,
        rouletteEndsAt: null,
        selectedAt: selectedAt.toISOString(),
        continueAt: automaticContinue
          ? new Date(selectedAt.getTime() + SCENE_ZERO_PARTICIPANT_SELECTED_HOLD_MS).toISOString()
          : null,
        continuedAt: null
      };
      appendSceneZeroAction("participant-selected", winner.name);
      emitSceneZero("scene-zero-participant-selected");

      if (automaticContinue) {
        scheduleSceneZeroParticipantAction(() => {
          continueSceneZeroParticipantSelection(sequence, { source: "system" });
        }, SCENE_ZERO_PARTICIPANT_SELECTED_HOLD_MS);
      }
    }, rouletteDurationMs);
    return true;
  }

  function completeSceneZeroParticipantDecision(messageId) {
    const selection = state.sceneZero.participantSelection;
    if (selection?.status !== "awaiting_decision" || selection.decisionMessageId !== messageId) {
      return { applied: false, waitingForOperator: false };
    }

    state.sceneZero.participantSelection = { ...selection, status: "ready_roulette" };
    if (!state.audienceWarmup.manualMode) {
      return { applied: beginSceneZeroParticipantRoulette(selection.sequence), waitingForOperator: false };
    }

    appendSceneZeroAction("participant-decision-complete", "aguardando operador");
    emitSceneZero("scene-zero-participant-roulette-ready");
    return { applied: true, waitingForOperator: true };
  }

  function completeSceneZeroParticipantInvite(messageId) {
    const selection = state.sceneZero.participantSelection;
    if (selection?.status !== "awaiting_invite" || selection.inviteMessageId !== messageId) {
      return { applied: false, waitingForOperator: false };
    }
    if (!state.audienceWarmup.manualMode) {
      return { applied: beginSceneZeroParticipantCountdown(selection.sequence), waitingForOperator: false };
    }

    clearSceneZeroParticipantTimers();
    state.sceneZero.participantSelection = {
      ...selection,
      status: "ready_countdown"
    };
    appendSceneZeroAction("participant-invite-complete", "aguardando operador");
    emitSceneZero("scene-zero-participant-countdown-ready");
    return { applied: true, waitingForOperator: true };
  }

  function continueSceneZeroParticipantSelection(sequence, { source = "operator" } = {}) {
    const selected = state.sceneZero.participantSelection;
    if (selected?.status !== "selected" || selected.sequence !== sequence) {
      return { applied: false, error: "PARTICIPANTE ESCOLHIDO NÃO ESTÁ AGUARDANDO CONTINUAÇÃO", state: publicSceneZeroSnapshot(state.sceneZero) };
    }

    clearSceneZeroParticipantTimers();
    const postSelection = (selected.preparedPostSelection || []).filter(Boolean);
    const postSchedule = sequentialMessageSchedule(postSelection, {
      initialDelayMs: 0,
      typingIntervalMs: robotTypingIntervalMs(state.robotSound),
      typingPauseMs: state.robotSound.typingPauseMs,
      gapMs: 300 + robotMessageGapMs(state.robotSound)
    });
    state.sceneZero.participantSelection = {
      ...selected,
      status: postSelection.length ? "post_selection" : "complete",
      continueAt: null,
      continuedAt: new Date().toISOString(),
      lastComment: null
    };
    appendSceneZeroAction("participant-selection-continue", source);

    postSelection.forEach((text, index) => {
      const publish = () => {
        const current = state.sceneZero.participantSelection;
        if (current.sequence !== sequence || current.status !== "post_selection") return;
        state.sceneZero.participantSelection = { ...current, lastComment: text };
        addMessage("assistant", text, "scene-zero-participant");
        appendSceneZeroAction("participant-post-selection", text);
        emitSceneZero("scene-zero-participant-post-selection");
      };
      if (index === 0) publish();
      else scheduleSceneZeroParticipantAction(publish, postSchedule.offsets[index]);
    });

    if (!postSelection.length) {
      emitSceneZero("scene-zero-participant-complete");
      return { applied: true, state: publicSceneZeroSnapshot(state.sceneZero) };
    }

    scheduleSceneZeroParticipantAction(() => {
      const current = state.sceneZero.participantSelection;
      if (current.sequence !== sequence || current.status !== "post_selection") return;
      state.sceneZero.participantSelection = { ...current, status: "complete" };
      emitSceneZero("scene-zero-participant-complete");
    }, postSchedule.totalDurationMs + 500);
    return { applied: true, state: publicSceneZeroSnapshot(state.sceneZero) };
  }

  function startSceneZeroParticipantSelection({ invite = "", comments = [], announcement = "", postSelection = [], inviteMessageId = null } = {}) {
    const selection = state.sceneZero.participantSelection;
    if (selection?.status !== "preparing" || !selection.pendingWinner) {
      return { applied: false, error: "SCENE ZERO PARTICIPANT SELECTION NOT PREPARED", state: publicSceneZeroSnapshot(state.sceneZero) };
    }

    const normalizedInvite = `${invite || ""}`.trim();
    if (!selection.skipVolunteerInvite && (!normalizedInvite || !inviteMessageId)) {
      return { applied: false, error: "SCENE ZERO PARTICIPANT INVITE MESSAGE REQUIRED", state: publicSceneZeroSnapshot(state.sceneZero) };
    }
    state.sceneZero.participantSelection = {
      ...selection,
      status: selection.skipVolunteerInvite ? "ready_roulette" : "awaiting_invite",
      invite: selection.skipVolunteerInvite ? "" : normalizedInvite,
      inviteMessageId: selection.skipVolunteerInvite ? null : inviteMessageId,
      inviteFallbackAt: null,
      announcement: null,
      preparedComments: comments.slice(0, 3).map((comment) => `${comment || ""}`.trim()).filter(Boolean),
      preparedAnnouncement: `${announcement || ""}`.trim(),
      preparedPostSelection: postSelection.slice(0, 2).map((text) => `${text || ""}`.trim()).filter(Boolean),
      countdownEndsAt: null
    };
    if (selection.skipVolunteerInvite) {
      state.publicMessage = null;
      beginSceneZeroParticipantRoulette(selection.sequence);
      return { applied: true, state: publicSceneZeroSnapshot(state.sceneZero) };
    }
    appendSceneZeroAction("participant-invite-typing");
    emitSceneZero("scene-zero-participant-awaiting-invite");

    return { applied: true, state: publicSceneZeroSnapshot(state.sceneZero) };
  }

  function beginSceneZeroCollectionCountdown(messageId) {
    const countdown = state.sceneZero.collection.activeCountdown;
    if (countdown?.status !== "awaiting_message" || countdown.messageId !== messageId) return false;

    clearSceneZeroCollectionTimers();
    const durationSeconds = Math.max(3, Math.min(60, Number(countdown.durationSeconds) || 0));
    const startedAt = new Date();
    const sequence = countdown.sequence;
    state.sceneZero.collection.activeCountdown = {
      ...countdown,
      status: "running",
      startedAt: startedAt.toISOString(),
      endsAt: new Date(startedAt.getTime() + durationSeconds * 1000).toISOString(),
      completedAt: null,
      fallbackAt: null
    };
    appendSceneZeroAction("collection-countdown-start", `${durationSeconds}s`);
    emitSceneZero("scene-zero-collection-countdown");

    scheduleSceneZeroCollectionAction(() => {
      const active = state.sceneZero.collection.activeCountdown;
      if (active.sequence !== sequence || active.status !== "running") return;
      state.sceneZero.collection.activeCountdown = {
        ...active,
        status: "complete",
        endsAt: null,
        completedAt: new Date().toISOString()
      };
      appendSceneZeroAction("collection-countdown-complete", `${durationSeconds}s`);
      emitSceneZero("scene-zero-collection-countdown-complete");
    }, durationSeconds * 1000);

    return true;
  }

  function completeSceneZeroMessageTyping(messageId) {
    const safeId = `${messageId || ""}`;
    if (!safeId) return { applied: false, reason: "message_id_missing" };

    if (prepareRequiredAudienceWarmupTimer(safeId)) {
      return { applied: true, target: "audience-warmup" };
    }

    const participantInvite = completeSceneZeroParticipantInvite(safeId);
    if (participantInvite.applied) {
      return { ...participantInvite, target: "participant" };
    }

    const participantDecision = completeSceneZeroParticipantDecision(safeId);
    if (participantDecision.applied) {
      return { ...participantDecision, target: "participant" };
    }

    if (beginSceneZeroCollectionCountdown(safeId)) {
      return { applied: true, target: "collection" };
    }

    const suitcaseGame = ensureSceneZeroSuitcaseGame();
    if (suitcaseGame.gincana.retry?.status === "announcing" && suitcaseGame.gincana.retry.messageId === safeId) {
      return { applied: completeSceneZeroGincanaRetryMessage(safeId), target: "gincana-retry" };
    }
    if (suitcaseGame.hangman.retry?.status === "announcing" && suitcaseGame.hangman.retry.messageId === safeId) {
      return { applied: completeSceneZeroHangmanRetryMessage(safeId), target: "hangman-retry" };
    }

    return { applied: false, reason: "message_not_waiting" };
  }

  function scheduleSceneZeroTimer() {
    clearSceneZeroTimer();
    const endsAt = Date.parse(state.sceneZero.timer.endsAt || "");
    const delay = endsAt - Date.now();

    if (!Number.isFinite(delay) || delay <= 0) {
      state.sceneZero.timer = {
        ...state.sceneZero.timer,
        status: "complete",
        remainingSeconds: 0,
        endsAt: null,
        completedAt: new Date().toISOString()
      };
      emitSceneZero("scene-zero-timer-complete");
      return;
    }

    const sequence = state.sceneZero.timer.sequence;
    sceneZeroTimer = setTimeout(() => {
      sceneZeroTimer = null;
      if (state.sceneZero.timer.sequence !== sequence || state.sceneZero.timer.status !== "running") {
        return;
      }

      state.sceneZero.timer = {
        ...state.sceneZero.timer,
        status: "complete",
        remainingSeconds: 0,
        endsAt: null,
        completedAt: new Date().toISOString()
      };
      appendSceneZeroAction("timer_complete");
      emitSceneZero("scene-zero-timer-complete");
    }, delay);
  }

  function sceneZeroRetryReadingDelay(text) {
    return Math.max(2800, robotMessageReadingMs(text, state.robotSound) + 900);
  }

  function holdSceneZeroGincanaRetryForOperator(messageId) {
    const gincana = ensureSceneZeroSuitcaseGame().gincana;
    if (gincana.retry?.status !== "announcing" || gincana.retry.messageId !== messageId) return false;
    clearSceneZeroGincanaTimer();
    gincana.retry = { ...gincana.retry, status: "ready" };
    appendSceneZeroAction("gincana-retry-ready", `tentativa ${gincana.retry.count}`);
    emitSceneZero("scene-zero-gincana-retry-ready");
    return true;
  }

  function completeSceneZeroGincanaRetryMessage(messageId) {
    return state.audienceWarmup.manualMode
      ? holdSceneZeroGincanaRetryForOperator(messageId)
      : startSceneZeroGincanaRetry(messageId);
  }

  function startSceneZeroGincanaRetry(messageId) {
    const gincana = ensureSceneZeroSuitcaseGame().gincana;
    if (!["announcing", "ready"].includes(gincana.retry?.status) || gincana.retry.messageId !== messageId) return false;
    clearSceneZeroGincanaTimer();
    const restarted = controlSceneZero("gincana-timer-restart", {}, { source: "system" });
    if (!restarted.applied) return false;
    appendSceneZeroAction("gincana-retry-start", `${gincana.durationSeconds}s / tentativa ${gincana.retry.count}`);
    emitSceneZero("scene-zero-gincana-retry-start");
    return true;
  }

  function announceSceneZeroGincanaRetry() {
    const gincana = ensureSceneZeroSuitcaseGame().gincana;
    const count = Number(gincana.retry?.count || 0) + 1;
    const text = sceneZeroRetryComment(SCENE_ZERO_GINCANA_RETRY_COMMENTS, count);
    const message = addMessage("assistant", text, "scene-zero-gincana-retry:failure");
    gincana.retry = {
      ...gincana.retry,
      status: "announcing",
      messageId: message.id,
      durationSeconds: gincana.durationSeconds,
      count
    };
    appendSceneZeroAction("gincana-retry-announced", `tentativa ${count}`);
    emitSceneZero("scene-zero-gincana-retry-announced");
    sceneZeroGincanaTimer = setTimeout(() => {
      sceneZeroGincanaTimer = null;
      completeSceneZeroGincanaRetryMessage(message.id);
    }, sceneZeroRetryReadingDelay(text));
    return message;
  }

  function holdSceneZeroHangmanRetryForOperator(messageId) {
    const suitcaseGame = ensureSceneZeroSuitcaseGame();
    const hangman = suitcaseGame.hangman;
    if (hangman.retry?.status !== "announcing" || hangman.retry.messageId !== messageId) return false;
    clearSceneZeroHangmanTimer();
    suitcaseGame.hangman = {
      ...hangman,
      retry: { ...hangman.retry, status: "ready" }
    };
    appendSceneZeroAction("hangman-retry-ready", `tentativa ${hangman.retry.count}`);
    emitSceneZero("scene-zero-hangman-retry-ready");
    return true;
  }

  function completeSceneZeroHangmanRetryMessage(messageId) {
    return state.audienceWarmup.manualMode
      ? holdSceneZeroHangmanRetryForOperator(messageId)
      : startSceneZeroHangmanRetry(messageId);
  }

  function startSceneZeroHangmanRetry(messageId) {
    const suitcaseGame = ensureSceneZeroSuitcaseGame();
    const hangman = suitcaseGame.hangman;
    if (!["announcing", "ready"].includes(hangman.retry?.status) || hangman.retry.messageId !== messageId) return false;
    clearSceneZeroHangmanTimer();
    const restarted = restartSceneZeroHangmanRetry(hangman);
    if (!restarted) return false;
    suitcaseGame.hangman = restarted;
    appendSceneZeroAction("hangman-retry-start", `${restarted.timer.durationSeconds}s / tentativa ${restarted.retry.count}`);
    emitSceneZero("scene-zero-hangman-retry-start");
    scheduleSceneZeroHangmanTimer();
    return true;
  }

  function announceSceneZeroHangmanRetry(failed) {
    clearSceneZeroHangmanTimer();
    const prepared = prepareSceneZeroHangmanRetry(failed, SCENE_ZERO_RETRY_DURATION_SECONDS);
    if (!prepared) return null;
    const text = sceneZeroRetryComment(SCENE_ZERO_HANGMAN_RETRY_COMMENTS, prepared.retry.count);
    state.sceneZero.suitcaseGame.hangman = prepared;
    const message = addMessage("assistant", text, "scene-zero-hangman-retry:failure");
    state.sceneZero.suitcaseGame.hangman = {
      ...state.sceneZero.suitcaseGame.hangman,
      retry: { ...state.sceneZero.suitcaseGame.hangman.retry, messageId: message.id }
    };
    appendSceneZeroAction("hangman-retry-announced", `tentativa ${prepared.retry.count} / ${failed.lastResult}`);
    emitSceneZero("scene-zero-hangman-retry-announced");
    sceneZeroHangmanTimer = setTimeout(() => {
      sceneZeroHangmanTimer = null;
      completeSceneZeroHangmanRetryMessage(message.id);
    }, sceneZeroRetryReadingDelay(text));
    return message;
  }

  function scheduleSceneZeroGincanaTimer() {
    clearSceneZeroGincanaTimer();
    const suitcaseGame = ensureSceneZeroSuitcaseGame();
    const timer = suitcaseGame.gincana.timer;
    if (timer.status !== "running" || !timer.endsAt) return;

    const delay = Math.max(0, Date.parse(timer.endsAt) - Date.now());
    if (delay === 0) {
      finishSceneZeroGincanaAttempt("failed", "tempo esgotado");
      return;
    }

    const sequence = timer.sequence;
    sceneZeroGincanaTimer = setTimeout(() => {
      sceneZeroGincanaTimer = null;
      const current = ensureSceneZeroSuitcaseGame().gincana.timer;
      if (current.sequence !== sequence || current.status !== "running") return;
      const elapsedSeconds = finishSceneZeroGincanaAttempt("failed", "tempo esgotado");
      appendSceneZeroAction("gincana-timeout", `failed / ${elapsedSeconds}s`);
      emitSceneZero("scene-zero-gincana-timeout");
    }, delay);
  }

  function scheduleSceneZeroHangmanTimer() {
    clearSceneZeroHangmanTimer();
    const suitcaseGame = ensureSceneZeroSuitcaseGame();
    const timer = suitcaseGame.hangman.timer;
    if (suitcaseGame.hangman.status !== "active" || timer.status !== "running" || !timer.endsAt) return;

    const sequence = timer.sequence;
    const delay = Math.max(0, Date.parse(timer.endsAt) - Date.now());
    sceneZeroHangmanTimer = setTimeout(() => {
      sceneZeroHangmanTimer = null;
      const currentHangman = ensureSceneZeroSuitcaseGame().hangman;
      if (currentHangman.status !== "active" || currentHangman.timer?.sequence !== sequence) return;
      const timedOut = timeoutSceneZeroHangman(currentHangman);
      if (!timedOut) return;
      announceSceneZeroHangmanRetry(timedOut);
      appendSceneZeroAction("hangman_timeout", timedOut.wordId);
    }, delay);
  }

  function publishSceneZeroGincanaResult(outcome = null) {
    const gincana = ensureSceneZeroSuitcaseGame().gincana;
    const effect = outcome === "completed" ? "success" : outcome === "failed" ? "failure" : null;
    const text = outcome === "completed"
      ? SCENE_ZERO_GINCANA_SUCCESS_INSTRUCTION
      : SCENE_ZERO_GINCANA_FAILURE_INSTRUCTION;
    if (!effect || gincana.lastComment === text) return null;
    gincana.lastComment = text;
    return addMessage(
      "assistant",
      text,
      `scene-zero-gincana-result:${effect}`
    );
  }

  function finishSceneZeroGincanaAttempt(outcome = "failed", detail = "", completedAt = new Date()) {
    const gincana = ensureSceneZeroSuitcaseGame().gincana;
    const timer = gincana.timer;
    const normalizedOutcome = outcome === "completed" ? "completed" : "failed";
    const liveRemaining = timerRemainingSeconds(timer, completedAt.getTime());
    const elapsedSeconds = Math.max(0, (timer.durationSeconds || gincana.durationSeconds || 0) - liveRemaining);
    clearSceneZeroGincanaTimer();
    gincana.result = normalizedOutcome;
    gincana.observation = detail || null;
    gincana.elapsedSeconds = elapsedSeconds;
    gincana.soundtrack = {
      ...gincana.soundtrack,
      status: "stopped",
      stoppedAt: completedAt.toISOString(),
      sequence: Number(gincana.soundtrack?.sequence || 0) + 1
    };
    gincana.retry = {
      ...gincana.retry,
      status: "complete",
      messageId: null
    };
    gincana.timer = {
      ...timer,
      status: normalizedOutcome,
      remainingSeconds: liveRemaining,
      endsAt: null,
      completedAt: completedAt.toISOString(),
      sequence: Number(timer.sequence || 0) + 1
    };
    if (normalizedOutcome === "failed") announceSceneZeroGincanaRetry();
    else publishSceneZeroGincanaResult(normalizedOutcome);
    return elapsedSeconds;
  }

  function publishSceneZeroHangmanResult(hangman) {
    if (!hangman?.resultMessage) return null;
    const suitcaseGame = ensureSceneZeroSuitcaseGame();
    const revealedWord = `${hangman.revealedWord || ""}`.trim();
    const text = revealedWord
      ? `${hangman.resultMessage} A PALAVRA ERA ${revealedWord}.`
      : hangman.resultMessage;
    const effect = hangman.status === "won" ? "success" : hangman.status === "lost" ? "failure" : null;
    const source = hangman.status === "revealed" ? "scene-zero-hangman-result:revealed"
      : effect ? `scene-zero-hangman-result:${effect}` : "scene-zero-hangman-result";
    const message = addMessage("assistant", text, source);
    if (
      isSceneZeroHangmanConcluded(hangman)
      && suitcaseGame.choice?.status === "challenge"
      && suitcaseGame.choice.targetSuitcase === 1
    ) {
      suitcaseGame.choice = { ...suitcaseGame.choice, status: "challenge_result", messageId: message.id };
      appendSceneZeroAction("suitcase-choice-predraw-result", message.id);
    }
    return message;
  }

  function controlSceneZero(action, payload = {}, { source = "operator" } = {}) {
    const now = new Date();
    const nowIso = now.toISOString();
    const detail = `${payload.detail || ""}`.trim();
    const suitcaseGame = ensureSceneZeroSuitcaseGame();

    if (["instagram-post-preview", "instagram-comment-sent", "instagram-session-error"].includes(action)
      && suitcaseGame.instagram.status === "stopped") {
      return { applied: false, error: "INSTAGRAM_SESSION_STOPPED", state: publicSceneZeroSnapshot(state.sceneZero) };
    }

    if (action === "navigate") {
      const target = `${payload.target || ""}`;
      if (source !== "operator" || (!['boot', 'sound-check', 'warmup'].includes(target)
        && (!normalizeSceneZeroStage(target) || target === "idle"))) {
        return { applied: false, error: "SCENE ZERO NAVIGATION TARGET UNKNOWN", state: publicSceneZeroSnapshot(state.sceneZero) };
      }

      clearPlayUnlockTimers();
      clearAudienceWarmupTimer();
      clearSceneZeroTimer();
      clearSceneZeroGincanaTimer();
      clearSceneZeroHangmanTimer();
      clearSceneZeroParticipantTimers();
      clearSceneZeroCollectionTimers();
      const defaults = createInitialSceneZeroState();
      const previousUnlock = state.sceneZero.unlock;
      const previousWarmup = state.audienceWarmup;
      state.sceneZero.previousStage = state.sceneZero.stage;
      state.sceneZero.stage = "idle";
      state.sceneZero.stageStartedAt = nowIso;
      state.sceneZero.navigationSequence = Number(state.sceneZero.navigationSequence || 0) + 1;
      state.sceneZero.participantSelectionArmed = false;
      state.sceneZero.participantSelection = {
        ...defaults.participantSelection,
        sequence: Number(state.sceneZero.participantSelection?.sequence || 0) + 1
      };
      state.sceneZero.collection.activeCountdown = {
        ...defaults.collection.activeCountdown,
        sequence: Number(state.sceneZero.collection.activeCountdown?.sequence || 0) + 1
      };
      state.sceneZero.timer = { ...defaults.timer, sequence: Number(state.sceneZero.timer?.sequence || 0) + 1 };
      state.sceneZero.suitcaseGame = {
        ...defaults.suitcaseGame,
        openedSuitcases: target === "suitcases" ? [] : [...(suitcaseGame.openedSuitcases || [])],
        previousSuitcase: target === "suitcases" ? null : suitcaseGame.currentSuitcase || suitcaseGame.previousSuitcase,
        suitcaseSelectionSequence: Number(suitcaseGame.suitcaseSelectionSequence || 0) + 1,
        choice: { ...defaults.suitcaseGame.choice, sequence: Number(suitcaseGame.choice?.sequence || 0) + 1 },
        gincana: {
          ...defaults.suitcaseGame.gincana,
          usedTaskIds: [...(suitcaseGame.gincana?.usedTaskIds || [])],
          soundtrack: { ...defaults.suitcaseGame.gincana.soundtrack, sequence: Number(suitcaseGame.gincana?.soundtrack?.sequence || 0) + 1 },
          timer: { ...defaults.suitcaseGame.gincana.timer, sequence: Number(suitcaseGame.gincana?.timer?.sequence || 0) + 1 }
        },
        hangman: {
          ...defaults.suitcaseGame.hangman,
          sequence: Number(suitcaseGame.hangman?.sequence || 0) + 1,
          timer: { ...defaults.suitcaseGame.hangman.timer, sequence: Number(suitcaseGame.hangman?.timer?.sequence || 0) + 1 }
        },
        instagram: { ...defaults.suitcaseGame.instagram, status: "stopped" },
        morelBios: { ...defaults.suitcaseGame.morelBios, sequence: Number(suitcaseGame.morelBios?.sequence || 0) + 1 }
      };
      state.sceneZero.glitchLevel = "normal";
      state.sceneZero.instagramActive = false;
      state.sceneZero.airportActive = false;
      state.sceneZero.teaForTwo = {
        ...defaults.teaForTwo,
        sequence: Number(state.sceneZero.teaForTwo?.sequence || 0) + 1
      };
      state.sceneZero.unlock = {
        ...createInitialPlayUnlockState(nowIso),
        ...(target === "boot" ? {} : {
          status: PLAY_UNLOCK_STATES.WARMING_AUDIENCE,
          bootProgress: PLAY_UNLOCK_CONFIG.bootLimit,
          bootStep: PLAY_UNLOCK_CONFIG.bootSteps.length - 1,
          bootComplete: true,
          startedAt: previousUnlock.startedAt || nowIso,
          progress: Math.min(PLAY_UNLOCK_CONFIG.preFinalProgressLimit, Number(previousUnlock.progress) || 0),
          executedActionIds: [...(previousUnlock.executedActionIds || [])],
          scoredActionIds: [...(previousUnlock.scoredActionIds || [])]
        }),
        soundEnabled: previousUnlock.soundEnabled !== false,
        soundSequence: Number(previousUnlock.soundSequence || 0),
        eventSequence: Number(previousUnlock.eventSequence || 0),
        soundCheck: {
          ...defaults.unlock.soundCheck,
          sequence: Number(previousUnlock.soundCheck?.sequence || 0) + 1
        }
      };
      if (target === "sound-check") {
        state.sceneZero.unlock = restartPlayUnlockSoundCheck(state.sceneZero.unlock, nowIso);
      }
      state.audienceWarmup = {
        ...previousWarmup,
        active: false,
        phase: "idle",
        sequence: null,
        currentStep: -1,
        awaitingOperator: false,
        pendingAdvance: null,
        reaction: null,
        currentResponse: null,
        display: null,
        actionTimer: null,
        startChoice: { ...createInitialAudienceWarmupState().startChoice },
        minigame: {
          ...freshAudienceWarmup().minigame,
          durations: { ...(previousWarmup.minigame?.durations || {}) },
          timer: { ...freshAudienceWarmup().minigame.timer, sequence: Number(previousWarmup.minigame?.timer?.sequence || 0) + 1 }
        },
        updatedAt: nowIso
      };
      state.publicMessage = null;
      appendSceneZeroAction("navigate", detail || target);
      emitAudienceWarmup();
    } else if (action === "set-stage") {
      const stage = normalizeSceneZeroStage(payload.stage);
      if (!stage) {
        return { applied: false, error: "SCENE ZERO STAGE UNKNOWN", state: publicSceneZeroSnapshot(state.sceneZero) };
      }

      if (stage !== state.sceneZero.stage) {
        if (stage !== "participant" && ["waiting_volunteers", "preparing", "awaiting_invite", "ready_countdown", "countdown", "awaiting_decision", "ready_roulette", "roulette", "selected", "post_selection"].includes(state.sceneZero.participantSelection?.status)) {
          clearSceneZeroParticipantTimers();
          state.sceneZero.participantSelection = {
            ...state.sceneZero.participantSelection,
            status: "cancelled",
            countdownEndsAt: null,
            rouletteEndsAt: null
          };
        }
        state.sceneZero.previousStage = state.sceneZero.stage;
        state.sceneZero.stage = stage;
        state.sceneZero.stageStartedAt = nowIso;
        if (stage !== "collection" && ["awaiting_message", "running"].includes(state.sceneZero.collection?.activeCountdown?.status)) {
          clearSceneZeroCollectionTimers();
          state.sceneZero.collection.activeCountdown = {
            ...state.sceneZero.collection.activeCountdown,
            status: "cancelled",
            endsAt: null
          };
        }
      }
      state.sceneZero.airportActive = stage === "airport";
      if (stage === "instagram") state.sceneZero.instagramActive = true;
      appendSceneZeroAction(`enter_${stage}`, detail);
    } else if (action === "suitcase-manual-recover") {
      if (source !== "operator" || !state.audienceWarmup.manualMode) {
        return { applied: false, error: "RECUPERAÇÃO DAS MALAS EXIGE MODO MANUAL", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      clearSceneZeroTimer();
      clearSceneZeroGincanaTimer();
      clearSceneZeroHangmanTimer();
      const defaults = createInitialSceneZeroState().suitcaseGame;
      const openedSuitcases = openedSceneZeroSuitcases(suitcaseGame);
      state.sceneZero.suitcaseGame = {
        ...defaults,
        status: suitcaseGame.currentSuitcase ? "active" : "idle",
        currentSuitcase: suitcaseGame.currentSuitcase,
        previousSuitcase: suitcaseGame.previousSuitcase,
        openedSuitcases,
        suitcaseSelectionSequence: Number(suitcaseGame.suitcaseSelectionSequence || 0) + 1,
        choice: {
          ...defaults.choice,
          sequence: Number(suitcaseGame.choice?.sequence || 0) + 1
        },
        gincana: {
          ...defaults.gincana,
          soundtrack: {
            ...defaults.gincana.soundtrack,
            sequence: Number(suitcaseGame.gincana?.soundtrack?.sequence || 0) + 1,
            stoppedAt: nowIso
          },
          timer: {
            ...defaults.gincana.timer,
            sequence: Number(suitcaseGame.gincana?.timer?.sequence || 0) + 1
          }
        },
        hangman: {
          ...defaults.hangman,
          timer: {
            ...defaults.hangman.timer,
            sequence: Number(suitcaseGame.hangman?.timer?.sequence || 0) + 1
          },
          sequence: Number(suitcaseGame.hangman?.sequence || 0) + 1
        },
        morelBios: {
          ...defaults.morelBios,
          sequence: Number(suitcaseGame.morelBios?.sequence || 0) + 1
        }
      };
      state.sceneZero.glitchLevel = "normal";
      state.sceneZero.instagramActive = false;
      appendSceneZeroAction(action, detail || "recuperação manual");
    } else if (action === "interrupt-suitcases") {
      clearSceneZeroTimer();
      clearSceneZeroGincanaTimer();
      clearSceneZeroHangmanTimer();
      const defaults = createInitialSceneZeroState().suitcaseGame;
      state.sceneZero.suitcaseGame = {
        ...defaults,
        suitcaseSelectionSequence: Number(suitcaseGame.suitcaseSelectionSequence || 0) + 1,
        choice: {
          ...defaults.choice,
          sequence: Number(suitcaseGame.choice?.sequence || 0) + 1
        },
        gincana: {
          ...defaults.gincana,
          timer: {
            ...defaults.gincana.timer,
            sequence: Number(suitcaseGame.gincana?.timer?.sequence || 0) + 1
          }
        },
        hangman: {
          ...defaults.hangman,
          timer: {
            ...defaults.hangman.timer,
            sequence: Number(suitcaseGame.hangman?.timer?.sequence || 0) + 1
          },
          sequence: Number(suitcaseGame.hangman?.sequence || 0) + 1
        },
        morelBios: {
          ...defaults.morelBios,
          sequence: Number(suitcaseGame.morelBios?.sequence || 0) + 1
        }
      };
      state.sceneZero.glitchLevel = "normal";
      state.sceneZero.instagramActive = false;
      appendSceneZeroAction(action, detail || "retorno de etapa");
    } else if (action === "set-personality-guidance") {
      const currentGuidance = state.sceneZero.personalityGuidance || {};
      const text = Object.hasOwn(payload, "guidance")
        ? `${payload.guidance || ""}`.trim().replace(/\s+/g, " ").slice(0, 2000)
        : `${currentGuidance.text || ""}`;
      const quickDirections = Object.hasOwn(payload, "quickDirections")
        ? normalizeSceneZeroPersonalityDirections(payload.quickDirections)
        : normalizeSceneZeroPersonalityDirections(currentGuidance.quickDirections);
      state.sceneZero.personalityGuidance = {
        text,
        quickDirections,
        updatedAt: nowIso
      };
      appendSceneZeroAction(text || quickDirections.length ? "personality_guidance_updated" : "personality_guidance_cleared");
    } else if (action === "participant-volunteers") {
      state.sceneZero.participantSelectionArmed = true;
      appendSceneZeroAction(action, detail);
    } else if (action === "choose-participant" || action === "choose-another-participant") {
      const participant = selectSceneZeroParticipant({ chooseAnother: action === "choose-another-participant" });
      if (!participant) {
        return { applied: false, error: "SCENE ZERO PARTICIPANT POOL EMPTY", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      appendSceneZeroAction(action, participant.name);
    } else if (action === "participant-countdown-start") {
      if (!state.audienceWarmup.manualMode) {
        return { applied: false, error: "CONTAGEM MANUAL DISPONÍVEL SOMENTE NO MODO MANUAL", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      if (!beginSceneZeroParticipantCountdown(Number(payload.sequence))) {
        return { applied: false, error: "CONTAGEM DO PARTICIPANTE AINDA NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      return { applied: true, state: publicSceneZeroSnapshot(state.sceneZero) };
    } else if (action === "participant-roulette-start") {
      if (!beginSceneZeroParticipantRoulette(Number(payload.sequence))) {
        return { applied: false, error: "ROLETA DO PARTICIPANTE AINDA NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      return { applied: true, state: publicSceneZeroSnapshot(state.sceneZero) };
    } else if (action === "participant-continue") {
      return continueSceneZeroParticipantSelection(Number(payload.sequence), { source });
    } else if (action === "record-output") {
      const text = `${payload.text || ""}`.trim();
      if (payload.kind === "collection-question" && text) {
        clearSceneZeroCollectionTimers();
        const collectionData = payload.collectionData && typeof payload.collectionData === "object"
          ? payload.collectionData
          : {};
        const messageId = `${payload.messageId || ""}` || null;
        const waitSeconds = Number(collectionData.waitSeconds) >= 3
          ? Math.min(60, Math.round(Number(collectionData.waitSeconds)))
          : null;
        const question = {
          id: randomUUID(),
          text,
          requestedAction: collectionData.action || detail || null,
          topic: collectionData.topic || null,
          action: collectionData.action || null,
          expectedAnswerType: collectionData.expectedAnswerType || null,
          result: null,
          estimatedCount: null,
          intensity: Number(collectionData.intensity) || 0,
          sensitivity: collectionData.sensitivity || "low",
          locationContext: collectionData.locationContext || null,
          scope: collectionData.scope || "room",
          conditions: Array.isArray(collectionData.conditions) ? collectionData.conditions.slice(0, 5) : [],
          waitSeconds,
          messageId,
          timestamp: nowIso
        };
        const previousQuestions = payload.replaceLast
          ? state.sceneZero.collection.questions.slice(0, -1)
          : state.sceneZero.collection.questions;
        state.sceneZero.collection.questions = [...previousQuestions, question].slice(-30);
        state.sceneZero.collection.lastQuestion = text;
        state.sceneZero.collection.lastRequestedAction = question.action || detail || null;
        if (!payload.replaceLast) {
          state.sceneZero.collection.instructionCount = (state.sceneZero.collection.instructionCount || 0) + 1;
        }
        state.sceneZero.collection.activeCountdown = waitSeconds && messageId
          ? {
            status: "awaiting_message",
            messageId,
            durationSeconds: waitSeconds,
            startedAt: null,
            endsAt: null,
            completedAt: null,
            fallbackAt: new Date(now.getTime() + Math.max(
              20000,
              (robotMessageReadingMs(text, state.robotSound)) + 8000
            )).toISOString(),
            sequence: (state.sceneZero.collection.activeCountdown?.sequence || 0) + 1
          }
          : {
            status: "idle",
            messageId,
            durationSeconds: null,
            startedAt: null,
            endsAt: null,
          completedAt: null,
          fallbackAt: null,
          sequence: (state.sceneZero.collection.activeCountdown?.sequence || 0) + 1
          };
        if (waitSeconds && messageId) {
          const sequence = state.sceneZero.collection.activeCountdown.sequence;
          const fallbackDelayMs = Math.max(
            20000,
            (robotMessageReadingMs(text, state.robotSound)) + 8000
          );
          scheduleSceneZeroCollectionAction(() => {
            const active = state.sceneZero.collection.activeCountdown;
            if (active.sequence !== sequence || active.status !== "awaiting_message") return;
            beginSceneZeroCollectionCountdown(messageId);
          }, fallbackDelayMs);
        }
      }
      if (payload.kind === "collection-comment" && text) {
        state.sceneZero.collection.lastComment = text;
      }
    } else if (action === "collection-record-result") {
      const questions = state.sceneZero.collection.questions || [];
      const lastQuestion = questions.at(-1);
      if (!lastQuestion) {
        return { applied: false, error: "SCENE ZERO COLLECTION QUESTION MISSING", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      const allowedResults = new Set(["none", "few", "half", "many", "almost_all", "all", "count", "qualitative"]);
      const requestedResult = `${payload.result || "qualitative"}`.trim();
      const result = requestedResult === "qualitative" && lastQuestion.result
        ? lastQuestion.result
        : allowedResults.has(requestedResult) ? requestedResult : "qualitative";
      const resultLabel = {
        none: "ninguém",
        few: "poucos",
        half: "metade",
        many: "muitos",
        almost_all: "quase todos",
        all: "todos",
        count: "contagem informada",
        qualitative: "observação qualitativa"
      }[result];
      const estimatedCount = payload.estimatedCount === null || payload.estimatedCount === undefined || payload.estimatedCount === ""
        ? lastQuestion.estimatedCount || null
        : `${payload.estimatedCount}`.trim().slice(0, 20);
      const observationText = `${payload.observation || detail || ""}`.trim().replace(/\s+/g, " ").slice(0, 300);
      const updated = {
        ...lastQuestion,
        result,
        resultLabel,
        estimatedCount,
        observation: observationText || null,
        answeredAt: nowIso
      };
      state.sceneZero.collection.questions = [...questions.slice(0, -1), updated];
      if (observationText) {
        state.sceneZero.collection.observations = [...(state.sceneZero.collection.observations || []), {
          id: randomUUID(),
          text: observationText,
          questionId: updated.id,
          timestamp: nowIso
        }].slice(-30);
      }
      const segment = {
        id: randomUUID(),
        questionId: updated.id,
        topic: updated.topic,
        conditions: updated.conditions,
        result,
        resultLabel,
        estimatedCount,
        description: observationText || `${result} respondeu à intervenção sobre ${updated.topic || "tema não classificado"}`,
        timestamp: nowIso
      };
      const priorSegments = (state.sceneZero.collection.segments || []).filter((item) => item.questionId !== updated.id);
      state.sceneZero.collection.segments = [...priorSegments, segment].slice(-20);
      state.sceneZero.collection.obedience = collectionObedienceFromQuestions(state.sceneZero.collection.questions);
      clearSceneZeroCollectionTimers();
      state.sceneZero.collection.activeCountdown = {
        ...state.sceneZero.collection.activeCountdown,
        status: "idle",
        endsAt: null,
        completedAt: null,
        fallbackAt: null,
        sequence: (state.sceneZero.collection.activeCountdown?.sequence || 0) + 1
      };
      appendSceneZeroAction(action, [result, estimatedCount, observationText].filter(Boolean).join(" / "));
    } else if (action === "collection-local-context-loading") {
      state.sceneZero.collection.localContext = {
        ...state.sceneZero.collection.localContext,
        status: "loading",
        error: null
      };
      appendSceneZeroAction(action);
    } else if (action === "collection-local-context-ready") {
      state.sceneZero.collection.localContext = {
        status: "ready",
        summary: `${payload.summary || ""}`.slice(0, 1600),
        facts: Array.isArray(payload.facts) ? payload.facts.slice(0, 10) : [],
        sources: Array.isArray(payload.sources) ? payload.sources.slice(0, 10) : [],
        updatedAt: payload.updatedAt || nowIso,
        error: null
      };
      appendSceneZeroAction(action);
    } else if (action === "collection-local-context-error") {
      state.sceneZero.collection.localContext = {
        ...state.sceneZero.collection.localContext,
        status: "error",
        error: `${payload.error || "falha ao atualizar"}`.slice(0, 180)
      };
      appendSceneZeroAction(action);
    } else if (["collection-new-question", "collection-rephrase", "collection-comment"].includes(action)) {
      clearSceneZeroCollectionTimers();
      state.sceneZero.collection.activeCountdown = {
        ...state.sceneZero.collection.activeCountdown,
        status: "idle",
        endsAt: null,
        completedAt: null,
        fallbackAt: null,
        sequence: (state.sceneZero.collection.activeCountdown?.sequence || 0) + 1
      };
      appendSceneZeroAction(action, detail);
    } else if (action === "collection-end") {
      clearSceneZeroCollectionTimers();
      state.sceneZero.collection.activeCountdown = {
        ...state.sceneZero.collection.activeCountdown,
        status: "cancelled",
        endsAt: null,
        fallbackAt: null,
        sequence: (state.sceneZero.collection.activeCountdown?.sequence || 0) + 1
      };
      state.sceneZero.collection.endedAt = nowIso;
      appendSceneZeroAction(action, detail);
    } else if (action === "suitcase-choice-emergence-ready") {
      const targetSuitcase = Number(payload.targetSuitcase);
      if (
        suitcaseGame.choice?.status !== "idle"
        || targetSuitcase !== nextSceneZeroSuitcase(suitcaseGame)
      ) {
        return { applied: false, error: "LAPSO DA PRÓXIMA MALA NÃO ESTÁ PRONTO", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = {
        status: "emergence_ready",
        targetSuitcase,
        messageId: payload.messageId || null,
        briefingIndex: null,
        sequence: Number(suitcaseGame.choice?.sequence || 0) + 1
      };
      appendSceneZeroAction(action, `${targetSuitcase}`);
    } else if (action === "suitcase-choice-briefing") {
      const targetSuitcase = Number(payload.targetSuitcase);
      if (targetSuitcase !== nextSceneZeroSuitcase(suitcaseGame)) {
        return { applied: false, error: "SCENE ZERO SUITCASE BRIEFING OUT OF ORDER", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      if (!["idle", "emergence_ready", "briefing", "briefing_ready"].includes(suitcaseGame.choice?.status)) {
        return { applied: false, error: "SCENE ZERO SUITCASE BRIEFING ALREADY PASSED", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = {
        status: "briefing",
        targetSuitcase,
        messageId: payload.messageId || null,
        briefingIndex: Math.max(0, Number(payload.briefingIndex) || 0),
        sequence: ["emergence_ready", "briefing", "briefing_ready"].includes(suitcaseGame.choice?.status)
          ? Number(suitcaseGame.choice.sequence || 0)
          : Number(suitcaseGame.choice?.sequence || 0) + 1
      };
      appendSceneZeroAction(action, `${targetSuitcase} / ${suitcaseGame.choice.briefingIndex}`);
    } else if (action === "suitcase-choice-briefing-ready") {
      if (suitcaseGame.choice?.status !== "briefing" || suitcaseGame.choice.messageId !== payload.messageId) {
        return { applied: false, error: "INSTRUÇÃO GERAL NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = { ...suitcaseGame.choice, status: "briefing_ready" };
      appendSceneZeroAction(action, `${suitcaseGame.choice.targetSuitcase} / ${suitcaseGame.choice.briefingIndex}`);
    } else if (action === "suitcase-choice-briefing-complete") {
      if (!["briefing", "briefing_ready"].includes(suitcaseGame.choice?.status) || suitcaseGame.choice.messageId !== payload.messageId) {
        return { applied: false, error: "EXPLICAÇÃO DA MALA NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = { ...suitcaseGame.choice, status: "ready" };
      appendSceneZeroAction(action, `${suitcaseGame.choice.targetSuitcase}`);
    } else if (action === "suitcase-choice-predraw-start") {
      if (
        !["briefing", "briefing_ready"].includes(suitcaseGame.choice?.status)
        || suitcaseGame.choice.targetSuitcase !== 1
        || suitcaseGame.choice.messageId !== payload.messageId
        || nextSceneZeroSuitcase(suitcaseGame) !== 1
      ) {
        return { applied: false, error: "DESAFIO ANTERIOR À SEGUNDA MALA NÃO ESTÁ PRONTO", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = { ...suitcaseGame.choice, status: "challenge_preparing" };
      appendSceneZeroAction(action, "forca antes da mala 1");
    } else if (action === "suitcase-choice-predraw-instruction") {
      if (
        suitcaseGame.choice?.status !== "challenge_preparing"
        || suitcaseGame.choice.targetSuitcase !== 1
        || suitcaseGame.choice.sequence !== Number(payload.choiceSequence)
        || suitcaseGame.hangman?.status !== "ready"
      ) {
        return { applied: false, error: "INSTRUÇÃO DA FORCA PRÉ-SORTEIO NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = { ...suitcaseGame.choice, status: "challenge_instruction", messageId: payload.messageId || null };
      appendSceneZeroAction(action, `${suitcaseGame.hangman.wordId}`);
    } else if (action === "suitcase-choice-predraw-hangman-ready") {
      if (suitcaseGame.choice?.status !== "challenge_instruction" || suitcaseGame.choice.messageId !== payload.messageId) {
        return { applied: false, error: "FORCA PRÉ-SORTEIO NÃO ESTÁ AGUARDANDO OPERADOR", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = { ...suitcaseGame.choice, status: "challenge_ready" };
      appendSceneZeroAction(action, `${suitcaseGame.hangman.wordId}`);
    } else if (action === "suitcase-choice-predraw-hangman-start") {
      if (
        !["challenge_instruction", "challenge_ready"].includes(suitcaseGame.choice?.status)
        || suitcaseGame.choice.messageId !== payload.messageId
        || suitcaseGame.hangman?.status !== "ready"
      ) {
        return { applied: false, error: "FORCA PRÉ-SORTEIO NÃO PODE COMEÇAR", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      const started = startSceneZeroHangman(suitcaseGame.hangman);
      if (!started) {
        return { applied: false, error: "SCENE ZERO HANGMAN NOT CONFIGURED", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.hangman = started;
      suitcaseGame.choice = { ...suitcaseGame.choice, status: "challenge", messageId: null };
      appendSceneZeroAction(action, started.wordId);
      scheduleSceneZeroHangmanTimer();
    } else if (action === "suitcase-choice-predraw-complete") {
      if (
        suitcaseGame.choice?.status !== "challenge_result"
        || suitcaseGame.choice.messageId !== payload.messageId
        || !isSceneZeroHangmanConcluded(suitcaseGame.hangman)
      ) {
        return { applied: false, error: "FORCA PRÉ-SORTEIO AINDA NÃO TERMINOU", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = { ...suitcaseGame.choice, status: "challenge_complete" };
      appendSceneZeroAction(action, `${suitcaseGame.hangman.wordId}`);
    } else if (action === "suitcase-choice-announce") {
      const targetSuitcase = Number(payload.targetSuitcase);
      if (targetSuitcase !== nextSceneZeroSuitcase(suitcaseGame)) {
        return { applied: false, error: "SCENE ZERO SUITCASE CHOICE OUT OF ORDER", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = {
        status: "announcing",
        targetSuitcase,
        messageId: payload.messageId || null,
        briefingIndex: null,
        sequence: Number(suitcaseGame.choice?.sequence || 0) + 1
      };
      appendSceneZeroAction(action, `${targetSuitcase}`);
    } else if (["suitcase-choice-ready", "suitcase-choice-start", "suitcase-choice-retry"].includes(action)) {
      const expectedStatus = action === "suitcase-choice-ready" ? "announcing" : action === "suitcase-choice-start" ? "ready" : "starting";
      if (suitcaseGame.choice?.status !== expectedStatus || suitcaseGame.choice.messageId !== payload.messageId) {
        return { applied: false, error: "ESCOLHA DE MALA NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.choice = {
        ...suitcaseGame.choice,
        status: action === "suitcase-choice-start" ? "starting" : "ready"
      };
      appendSceneZeroAction(action, `${suitcaseGame.choice.targetSuitcase}`);
    } else if (action === "suitcase-content-instruction-reset") {
      suitcaseGame.contentInstruction = {
        status: "idle",
        kind: null,
        messageId: null,
        stepIndex: null,
        selectionSequence: suitcaseGame.suitcaseSelectionSequence
      };
      appendSceneZeroAction(action, `${suitcaseGame.currentSuitcase || ""}`);
    } else if (action === "suitcase-content-instruction-announce") {
      const selectionSequence = Number(payload.selectionSequence);
      if (!suitcaseGame.currentSuitcase || selectionSequence !== suitcaseGame.suitcaseSelectionSequence) {
        return { applied: false, error: "INSTRUÇÃO DA MALA NÃO ESTÁ MAIS ATIVA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.contentInstruction = {
        status: "announcing",
        kind: `${payload.kind || ""}`,
        messageId: payload.messageId || null,
        stepIndex: Math.max(0, Number(payload.stepIndex) || 0),
        selectionSequence
      };
      appendSceneZeroAction(action, `${suitcaseGame.currentSuitcase} / ${suitcaseGame.contentInstruction.kind} / ${suitcaseGame.contentInstruction.stepIndex}`);
    } else if (action === "suitcase-content-instruction-ready") {
      const instruction = suitcaseGame.contentInstruction;
      if (
        instruction?.status !== "announcing"
        || instruction.messageId !== payload.messageId
        || instruction.selectionSequence !== suitcaseGame.suitcaseSelectionSequence
      ) {
        return { applied: false, error: "INSTRUÇÃO DA MALA NÃO ESTÁ AGUARDANDO OPERADOR", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.contentInstruction = { ...instruction, status: "ready" };
      appendSceneZeroAction(action, `${suitcaseGame.currentSuitcase} / ${instruction.kind} / ${instruction.stepIndex}`);
    } else if (action === "suitcase-content-instruction-complete") {
      const instruction = suitcaseGame.contentInstruction;
      if (
        instruction?.status !== "announcing"
        || instruction.messageId !== payload.messageId
        || instruction.selectionSequence !== suitcaseGame.suitcaseSelectionSequence
      ) {
        return { applied: false, error: "INSTRUÇÃO DA MALA NÃO ESTÁ PENDENTE", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.contentInstruction = { ...instruction, status: "complete" };
      appendSceneZeroAction(action, `${suitcaseGame.currentSuitcase} / ${instruction.kind}`);
    } else if (action === "suitcase-select") {
      const suitcaseNumber = Number(payload.suitcase);
      const suitcase = SCENE_ZERO_SUITCASES[suitcaseNumber];
      if (!suitcase) {
        return { applied: false, error: "SCENE ZERO SUITCASE UNKNOWN", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      const forceSelection = payload.force === true;
      if (forceSelection && (source !== "operator" || !state.audienceWarmup.manualMode)) {
        return { applied: false, error: "SORTEIO DIRETO EXIGE MODO MANUAL", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      const expectedSuitcase = nextSceneZeroSuitcase(suitcaseGame);
      if (!forceSelection && suitcaseGame.currentSuitcase !== suitcaseNumber && suitcaseNumber !== expectedSuitcase) {
        return {
          applied: false,
          error: expectedSuitcase
            ? `A PRÓXIMA ESCOLHA DO ROBÔ É A MALA ${expectedSuitcase}`
            : "TODAS AS MALAS JÁ FORAM ESCOLHIDAS",
          state: publicSceneZeroSnapshot(state.sceneZero)
        };
      }
      const openedSuitcases = openedSceneZeroSuitcases(suitcaseGame);
      state.publicMessage = null;
      if (suitcaseGame.currentSuitcase !== suitcaseNumber) {
        suitcaseGame.previousSuitcase = suitcaseGame.currentSuitcase;
      }
      suitcaseGame.currentSuitcase = suitcaseNumber;
      if (suitcaseNumber !== 2 && suitcaseGame.gincana.soundtrack?.status === "playing") {
        suitcaseGame.gincana.soundtrack = {
          ...suitcaseGame.gincana.soundtrack,
          status: "stopped",
          stoppedAt: nowIso,
          sequence: Number(suitcaseGame.gincana.soundtrack.sequence || 0) + 1
        };
      }
      suitcaseGame.openedSuitcases = [...new Set([...openedSuitcases, suitcaseNumber])];
      suitcaseGame.suitcaseSelectedAt = nowIso;
      suitcaseGame.suitcaseSelectionSequence = (suitcaseGame.suitcaseSelectionSequence || 0) + 1;
      suitcaseGame.cuePhase = state.audienceWarmup.manualMode ? "drawing" : "automatic";
      suitcaseGame.currentGame = suitcase.game;
      suitcaseGame.startedAt = nowIso;
      suitcaseGame.status = "active";
      suitcaseGame.choice = {
        ...suitcaseGame.choice,
        status: "idle",
        targetSuitcase: null,
        messageId: null,
        briefingIndex: null
      };
      suitcaseGame.contentInstruction = {
        status: "idle",
        kind: null,
        messageId: null,
        stepIndex: null,
        selectionSequence: suitcaseGame.suitcaseSelectionSequence
      };
      suitcaseGame.endedAt = null;
      appendSceneZeroAction(action, `${suitcaseNumber} / ${suitcase.label}`);
    } else if (["suitcase-cue-selected", "suitcase-cue-open", "suitcase-cue-continue"].includes(action)) {
      const expectedPhase = action === "suitcase-cue-selected" ? "drawing" : action === "suitcase-cue-open" ? "selected" : "open";
      if (suitcaseGame.cuePhase !== expectedPhase || Number(payload.selectionSequence) !== suitcaseGame.suitcaseSelectionSequence) {
        return { applied: false, error: "INDICAÇÃO DA MALA NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.cuePhase = action === "suitcase-cue-selected" ? "selected" : action === "suitcase-cue-open" ? "open" : "complete";
      appendSceneZeroAction(action, `${suitcaseGame.currentSuitcase}`);
    } else if (action === "gincana-draw") {
      const task = publicGincanaTask(payload.task);
      const durationSeconds = sceneZeroGincanaDuration(task, payload.durationSeconds);
      if (!task) {
        return { applied: false, error: "SCENE ZERO GINCANA MISSING", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      clearSceneZeroGincanaTimer();
      suitcaseGame.gincana = {
        ...suitcaseGame.gincana,
        currentTask: task,
        usedTaskIds: [...new Set([...(suitcaseGame.gincana.usedTaskIds || []), task.id])],
        durationSeconds,
        instruction: task.instruction,
        result: null,
        observation: null,
        elapsedSeconds: null,
        lastComment: null,
        soundtrack: {
          status: "idle",
          sequence: Number(suitcaseGame.gincana.soundtrack?.sequence || 0) + 1,
          startedAt: null,
          stoppedAt: null
        },
        retry: {
          status: "idle",
          messageId: null,
          durationSeconds,
          count: 0
        },
        timer: {
          status: "idle",
          durationSeconds,
          remainingSeconds: durationSeconds,
          startedAt: null,
          endsAt: null,
          pausedAt: null,
          completedAt: null,
          sequence: (suitcaseGame.gincana.timer?.sequence || 0) + 1
        }
      };
      appendSceneZeroAction(action, `${task.id} / ${durationSeconds}s`);
    } else if (action === "gincana-retry-start") {
      if (!startSceneZeroGincanaRetry(payload.messageId || suitcaseGame.gincana.retry?.messageId)) {
        return { applied: false, error: "REPETIÇÃO DA MALA 2 NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
    } else if (action === "gincana-timer-start" || action === "gincana-timer-restart") {
      if (action === "gincana-timer-start" && (
        suitcaseGame.contentInstruction?.status !== "complete"
        || suitcaseGame.contentInstruction.kind !== "first-suitcase"
        || suitcaseGame.contentInstruction.selectionSequence !== suitcaseGame.suitcaseSelectionSequence
      )) {
        return { applied: false, error: "AGUARDE AS INSTRUÇÕES DA PRIMEIRA MALA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      const durationSeconds = suitcaseGame.gincana.durationSeconds;
      if (!suitcaseGame.gincana.currentTask || !durationSeconds) {
        return { applied: false, error: "SCENE ZERO GINCANA NOT DRAWN", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      clearSceneZeroGincanaTimer();
      suitcaseGame.gincana.timer = {
        ...suitcaseGame.gincana.timer,
        status: "running",
        durationSeconds,
        remainingSeconds: durationSeconds,
        ...timerStartTiming(durationSeconds, now),
        pausedAt: null,
        completedAt: null,
        sequence: (suitcaseGame.gincana.timer?.sequence || 0) + 1
      };
      suitcaseGame.gincana.result = null;
      suitcaseGame.gincana.observation = null;
      suitcaseGame.gincana.elapsedSeconds = null;
      const startSoundtrack = suitcaseGame.currentSuitcase === 2
        && suitcaseGame.gincana.currentTask.id === "bexigas-chave";
      suitcaseGame.gincana.soundtrack = {
        ...suitcaseGame.gincana.soundtrack,
        status: startSoundtrack ? "playing" : "idle",
        startedAt: startSoundtrack ? nowIso : null,
        stoppedAt: null,
        sequence: Number(suitcaseGame.gincana.soundtrack?.sequence || 0) + 1
      };
      suitcaseGame.gincana.retry = {
        ...suitcaseGame.gincana.retry,
        status: "idle",
        messageId: null
      };
      appendSceneZeroAction(action, `${durationSeconds}s`);
      addMessage("assistant", "VALENDO!", "scene-zero-gincana-start");
      scheduleSceneZeroGincanaTimer();
    } else if (action === "gincana-timer-pause" && suitcaseGame.gincana.timer.status === "running") {
      const remainingSeconds = timerRemainingSeconds(suitcaseGame.gincana.timer, now.getTime());
      clearSceneZeroGincanaTimer();
      suitcaseGame.gincana.timer = {
        ...suitcaseGame.gincana.timer,
        status: remainingSeconds === 0 ? "complete" : "paused",
        remainingSeconds,
        endsAt: null,
        pausedAt: nowIso,
        completedAt: remainingSeconds === 0 ? nowIso : null
      };
      suitcaseGame.gincana.soundtrack = {
        ...suitcaseGame.gincana.soundtrack,
        status: "stopped",
        stoppedAt: nowIso
      };
      appendSceneZeroAction(action);
    } else if (action === "gincana-timer-resume" && suitcaseGame.gincana.timer.status === "paused") {
      const remainingSeconds = Math.max(0, suitcaseGame.gincana.timer.remainingSeconds || 0);
      suitcaseGame.gincana.timer = {
        ...suitcaseGame.gincana.timer,
        status: remainingSeconds ? "running" : "complete",
        ...(remainingSeconds ? timerStartTiming(remainingSeconds, now) : { endsAt: null }),
        pausedAt: null,
        completedAt: remainingSeconds ? null : nowIso,
        sequence: suitcaseGame.gincana.timer.sequence + 1
      };
      if (remainingSeconds && suitcaseGame.currentSuitcase === 2
        && suitcaseGame.gincana.currentTask?.id === "bexigas-chave") {
        suitcaseGame.gincana.soundtrack = {
          ...suitcaseGame.gincana.soundtrack,
          status: "playing",
          startedAt: suitcaseGame.gincana.soundtrack.startedAt || suitcaseGame.gincana.timer.startedAt || nowIso,
          stoppedAt: null
        };
      }
      appendSceneZeroAction(action);
      if (remainingSeconds) scheduleSceneZeroGincanaTimer();
    } else if (action === "gincana-timer-add") {
      return { applied: false, error: "A MALA 2 TEM EXATAMENTE 15 SEGUNDOS", state: publicSceneZeroSnapshot(state.sceneZero) };
    } else if (action === "gincana-soundtrack-play") {
      if (suitcaseGame.currentSuitcase !== 2 || suitcaseGame.gincana.timer.status !== "running") {
        return { applied: false, error: "INICIE O CRONÔMETRO DA MALA 2 ANTES DA MÚSICA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.gincana.soundtrack = {
        status: "playing",
        sequence: Number(suitcaseGame.gincana.soundtrack?.sequence || 0) + 1,
        startedAt: nowIso,
        stoppedAt: null
      };
      appendSceneZeroAction(action);
    } else if (action === "gincana-soundtrack-stop") {
      suitcaseGame.gincana.soundtrack = {
        ...suitcaseGame.gincana.soundtrack,
        status: "stopped",
        stoppedAt: nowIso,
        sequence: Number(suitcaseGame.gincana.soundtrack?.sequence || 0) + 1
      };
      appendSceneZeroAction(action);
    } else if (action === "gincana-timer-cancel") {
      clearSceneZeroGincanaTimer();
      suitcaseGame.gincana.timer = {
        ...suitcaseGame.gincana.timer,
        status: "cancelled",
        remainingSeconds: suitcaseGame.gincana.durationSeconds,
        endsAt: null,
        pausedAt: null,
        completedAt: null,
        sequence: suitcaseGame.gincana.timer.sequence + 1
      };
      suitcaseGame.gincana.soundtrack = {
        ...suitcaseGame.gincana.soundtrack,
        status: "stopped",
        stoppedAt: nowIso,
        sequence: Number(suitcaseGame.gincana.soundtrack?.sequence || 0) + 1
      };
      appendSceneZeroAction(action);
    } else if (action === "gincana-finish") {
      if (!suitcaseGame.gincana.currentTask) {
        return { applied: false, error: "SCENE ZERO GINCANA NOT DRAWN", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      if (suitcaseGame.gincana.result) {
        return { applied: false, error: "SCENE ZERO GINCANA ALREADY FINISHED", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      const outcome = payload.outcome === "completed" ? "completed" : "failed";
      const elapsedSeconds = finishSceneZeroGincanaAttempt(outcome, detail, now);
      appendSceneZeroAction(action, `${outcome} / ${elapsedSeconds}s / ${detail}`);
    } else if (action === "hangman-retry-start") {
      if (!startSceneZeroHangmanRetry(payload.messageId || suitcaseGame.hangman.retry?.messageId)) {
        return { applied: false, error: "REPETIÇÃO DA FORCA NÃO ESTÁ PRONTA", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
    } else if (action === "hangman-theme-draw") {
      clearSceneZeroHangmanTimer();
      suitcaseGame.hangman = startSceneZeroHangmanThemeDraw(suitcaseGame.hangman);
      appendSceneZeroAction(action);
    } else if (action === "hangman-configure") {
      clearSceneZeroHangmanTimer();
      const configured = configureSceneZeroHangman(suitcaseGame.hangman, payload.wordId, { start: false });
      if (!configured) {
        return { applied: false, error: "SCENE ZERO HANGMAN WORD UNKNOWN", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.hangman = configured;
      appendSceneZeroAction(action, configured.wordId);
    } else if (action === "hangman-start") {
      const started = startSceneZeroHangman(suitcaseGame.hangman);
      if (!started) {
        return { applied: false, error: "SCENE ZERO HANGMAN NOT CONFIGURED", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.hangman = started;
      appendSceneZeroAction(action, started.wordId);
      scheduleSceneZeroHangmanTimer();
    } else if (action === "hangman-guess") {
      const guessed = guessSceneZeroHangman(suitcaseGame.hangman, payload.guess);
      if (!guessed) {
        return { applied: false, error: "SCENE ZERO HANGMAN NOT ACTIVE", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      appendSceneZeroAction(action, `${payload.guess || ""} / ${guessed.lastResult}`);
      if (guessed.status === "lost") {
        announceSceneZeroHangmanRetry(guessed);
      } else {
        suitcaseGame.hangman = guessed.status === "won"
          ? { ...guessed, retry: { ...guessed.retry, status: "complete", messageId: null } }
          : guessed;
        if (guessed.status === "won") {
          clearSceneZeroHangmanTimer();
          publishSceneZeroHangmanResult(suitcaseGame.hangman);
        }
      }
    } else if (action === "hangman-error") {
      const failed = addSceneZeroHangmanError(suitcaseGame.hangman);
      if (!failed) {
        return { applied: false, error: "SCENE ZERO HANGMAN NOT ACTIVE", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      appendSceneZeroAction(action, `${failed.errorCount}`);
      if (failed.status === "lost") {
        announceSceneZeroHangmanRetry(failed);
      } else {
        suitcaseGame.hangman = failed;
      }
    } else if (action === "hangman-reveal") {
      clearSceneZeroHangmanTimer();
      const revealed = revealSceneZeroHangman(suitcaseGame.hangman);
      if (!revealed) {
        return { applied: false, error: "SCENE ZERO HANGMAN NOT CONFIGURED", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.hangman = {
        ...revealed,
        retry: { ...revealed.retry, status: "complete", messageId: null }
      };
      publishSceneZeroHangmanResult(suitcaseGame.hangman);
      appendSceneZeroAction(action, revealed.wordId);
    } else if (action === "hangman-win") {
      clearSceneZeroHangmanTimer();
      const won = winSceneZeroHangman(suitcaseGame.hangman);
      if (!won) {
        return { applied: false, error: "SCENE ZERO HANGMAN NOT CONFIGURED", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.hangman = {
        ...won,
        retry: { ...won.retry, status: "complete", messageId: null }
      };
      publishSceneZeroHangmanResult(suitcaseGame.hangman);
      appendSceneZeroAction(action, won.wordId);
    } else if (action === "hangman-lose") {
      clearSceneZeroHangmanTimer();
      const lost = loseSceneZeroHangman(suitcaseGame.hangman);
      if (!lost) {
        return { applied: false, error: "SCENE ZERO HANGMAN NOT CONFIGURED", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      announceSceneZeroHangmanRetry(lost);
      appendSceneZeroAction(action, lost.wordId);
    } else if (action === "hangman-restart") {
      clearSceneZeroHangmanTimer();
      const restarted = configureSceneZeroHangman(suitcaseGame.hangman, suitcaseGame.hangman.wordId, { start: true });
      if (!restarted) {
        return { applied: false, error: "SCENE ZERO HANGMAN NOT CONFIGURED", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.hangman = restarted;
      appendSceneZeroAction(action, restarted.wordId);
      scheduleSceneZeroHangmanTimer();
    } else if (action === "hangman-cancel") {
      clearSceneZeroHangmanTimer();
      suitcaseGame.hangman = cancelSceneZeroHangman(suitcaseGame.hangman);
      appendSceneZeroAction(action, suitcaseGame.hangman?.wordId || "");
    } else if (action === "suitcase-comment") {
      const text = `${payload.text || ""}`.trim().slice(0, 2000);
      suitcaseGame.lastComment = text || suitcaseGame.lastComment;
      if (payload.kind === "gincana") suitcaseGame.gincana.lastComment = text || suitcaseGame.gincana.lastComment;
      appendSceneZeroAction(action, payload.kind || "");
    } else if (action === "morel-bios-start") {
      const durationMs = Math.max(5000, Math.min(SCENE_ZERO_MOREL_BIOS_DURATION_MS, Number(payload.durationMs) || SCENE_ZERO_MOREL_BIOS_DURATION_MS));
      suitcaseGame.morelBios = {
        status: "running",
        startedAt: nowIso,
        endsAt: new Date(now.getTime() + durationMs).toISOString(),
        completedAt: null,
        sequence: (suitcaseGame.morelBios?.sequence || 0) + 1
      };
      appendSceneZeroAction(action, `${durationMs}ms`);
    } else if (action === "morel-bios-stop") {
      suitcaseGame.morelBios = {
        ...suitcaseGame.morelBios,
        status: "stopped",
        endsAt: null,
        completedAt: nowIso,
        sequence: (suitcaseGame.morelBios?.sequence || 0) + 1
      };
      appendSceneZeroAction(action);
    } else if (action === "instagram-session-start") {
      const profile = payload.profile && typeof payload.profile === "object" ? {
        id: `${payload.profile.id || ""}`.slice(0, 40),
        label: `${payload.profile.label || ""}`.slice(0, 80),
        username: `${payload.profile.username || ""}`.replace(/^@/, "").slice(0, 30)
      } : null;
      if (!profile?.id || !profile.username) {
        return { applied: false, error: "SCENE ZERO INSTAGRAM PROFILE INVALID", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.instagram = {
        ...suitcaseGame.instagram,
        previousProfile: suitcaseGame.instagram.currentProfile,
        currentProfile: profile,
        currentPostIndex: 1,
        currentPost: null,
        pendingComment: null,
        status: "loading",
        paused: false,
        lastError: null
      };
      state.sceneZero.instagramActive = true;
      appendSceneZeroAction(action, `${profile.label} / @${profile.username}`);
    } else if (action === "instagram-post-loading") {
      suitcaseGame.instagram.currentPostIndex = Math.max(1, Math.min(10, Math.round(Number(payload.index) || 1)));
      suitcaseGame.instagram.status = "loading";
      suitcaseGame.instagram.pendingComment = null;
      suitcaseGame.instagram.lastError = null;
      appendSceneZeroAction(action, `${suitcaseGame.instagram.currentPostIndex}`);
    } else if (action === "instagram-post-preview") {
      const post = payload.post && typeof payload.post === "object" ? {
        key: `${payload.post.key || ""}`.slice(0, 500),
        url: `${payload.post.url || ""}`.slice(0, 500),
        index: Math.max(1, Math.min(10, Math.round(Number(payload.post.index) || 1))),
        digest: `${payload.post.digest || ""}`.slice(0, 4000),
        visualAnalysis: `${payload.post.visualAnalysis || ""}`.slice(0, 1600)
      } : null;
      const comment = `${payload.comment || ""}`.trim().replace(/\s+/g, " ").slice(0, 220);
      if (!post?.key || !comment) {
        return { applied: false, error: "SCENE ZERO INSTAGRAM PREVIEW INVALID", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      suitcaseGame.instagram.currentPostIndex = post.index;
      suitcaseGame.instagram.currentPost = post;
      suitcaseGame.instagram.pendingComment = comment;
      suitcaseGame.instagram.status = "preview";
      suitcaseGame.instagram.processedPostKeys = [...new Set([...(suitcaseGame.instagram.processedPostKeys || []), post.key])];
      appendSceneZeroAction(action, post.key);
    } else if (action === "instagram-comment-sent") {
      const postKey = `${payload.postKey || ""}`;
      if (!postKey || postKey !== suitcaseGame.instagram.currentPost?.key || !suitcaseGame.instagram.pendingComment) {
        return { applied: false, error: "SCENE ZERO INSTAGRAM COMMENT STATE MISMATCH", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      if (suitcaseGame.instagram.commentedPostKeys.includes(postKey)) {
        return { applied: false, error: "SCENE ZERO INSTAGRAM COMMENT DUPLICATE", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      const entry = {
        profile: suitcaseGame.instagram.currentProfile?.label || "",
        username: suitcaseGame.instagram.currentProfile?.username || "",
        postKey,
        postIndex: suitcaseGame.instagram.currentPostIndex,
        comment: suitcaseGame.instagram.pendingComment,
        status: `${payload.status || "commented"}`.slice(0, 80),
        timestamp: nowIso
      };
      suitcaseGame.instagram.commentedPostKeys = [...suitcaseGame.instagram.commentedPostKeys, postKey];
      suitcaseGame.instagram.recentComments = [...suitcaseGame.instagram.recentComments, entry].slice(-20);
      suitcaseGame.instagram.status = "sent";
      suitcaseGame.instagram.pendingComment = null;
      suitcaseGame.lastComment = entry.comment;
      appendSceneZeroAction(action, postKey);
    } else if (action === "instagram-session-pause") {
      suitcaseGame.instagram.paused = true;
      suitcaseGame.instagram.status = "paused";
      appendSceneZeroAction(action);
    } else if (action === "instagram-session-stop") {
      suitcaseGame.instagram.paused = false;
      suitcaseGame.instagram.status = "stopped";
      suitcaseGame.instagram.pendingComment = null;
      state.sceneZero.instagramActive = false;
      appendSceneZeroAction(action);
    } else if (action === "instagram-session-error") {
      suitcaseGame.instagram.status = "error";
      suitcaseGame.instagram.lastError = `${payload.error || "falha no Instagram"}`.slice(0, 300);
      appendSceneZeroAction(action, suitcaseGame.instagram.lastError);
    } else if (action === "timer-start" || action === "timer-restart") {
      clearSceneZeroTimer();
      state.sceneZero.timer = {
        ...state.sceneZero.timer,
        status: "running",
        remainingSeconds: 15,
        startedAt: nowIso,
        endsAt: new Date(now.getTime() + 15000).toISOString(),
        pausedAt: null,
        completedAt: null,
        sequence: state.sceneZero.timer.sequence + 1
      };
      appendSceneZeroAction(action);
      scheduleSceneZeroTimer();
    } else if (action === "timer-pause" && state.sceneZero.timer.status === "running") {
      const remainingMs = Math.max(0, Date.parse(state.sceneZero.timer.endsAt) - now.getTime());
      clearSceneZeroTimer();
      state.sceneZero.timer = {
        ...state.sceneZero.timer,
        status: "paused",
        remainingSeconds: Math.ceil(remainingMs / 1000),
        endsAt: null,
        pausedAt: nowIso
      };
      appendSceneZeroAction(action);
    } else if (action === "timer-resume" && state.sceneZero.timer.status === "paused") {
      const remainingSeconds = Math.max(0, state.sceneZero.timer.remainingSeconds);
      state.sceneZero.timer = {
        ...state.sceneZero.timer,
        status: remainingSeconds === 0 ? "complete" : "running",
        endsAt: remainingSeconds === 0 ? null : new Date(now.getTime() + remainingSeconds * 1000).toISOString(),
        pausedAt: null,
        sequence: state.sceneZero.timer.sequence + 1
      };
      appendSceneZeroAction(action);
      if (remainingSeconds > 0) scheduleSceneZeroTimer();
    } else if (action === "timer-cancel") {
      clearSceneZeroTimer();
      state.sceneZero.timer = {
        ...state.sceneZero.timer,
        status: "cancelled",
        remainingSeconds: 15,
        endsAt: null,
        pausedAt: null,
        completedAt: null,
        sequence: state.sceneZero.timer.sequence + 1
      };
      appendSceneZeroAction(action);
    } else if (action === "set-glitch") {
      const level = normalizeSceneZeroGlitchLevel(payload.level);
      if (!level) {
        return { applied: false, error: "SCENE ZERO GLITCH LEVEL UNKNOWN", state: publicSceneZeroSnapshot(state.sceneZero) };
      }
      state.sceneZero.glitchLevel = level;
      appendSceneZeroAction(action, level);
    } else if (action === "step-glitch") {
      const currentIndex = sceneZeroGlitchIndex(state.sceneZero.glitchLevel);
      const nextIndex = Math.max(0, Math.min(5, currentIndex + (Number(payload.delta) < 0 ? -1 : 1)));
      state.sceneZero.glitchLevel = ["normal", "glitch-1", "glitch-2", "glitch-3", "glitch-4", "collapse"][nextIndex];
      appendSceneZeroAction(action, state.sceneZero.glitchLevel);
    } else if (action === "instagram-start" || action === "instagram-stop") {
      state.sceneZero.instagramActive = action === "instagram-start";
      appendSceneZeroAction(action, detail);
    } else if (["tea-play", "tea-restart", "tea-stop"].includes(action)) {
      state.sceneZero.teaForTwo = {
        status: action === "tea-stop" ? "stopped" : "playing",
        sequence: state.sceneZero.teaForTwo.sequence + 1,
        startedAt: action === "tea-stop" ? null : nowIso
      };
      appendSceneZeroAction(action);
    } else if (action !== "record-output") {
      appendSceneZeroAction(action, detail);
    }

    emitSceneZero();
    return { applied: true, source, state: publicSceneZeroSnapshot(state.sceneZero) };
  }

  function scheduleGlitchStop(delayMs, sequence) {
    const timer = setTimeout(() => {
      glitchTimers.delete(timer);

      if (state.glitch.sequence !== sequence) {
        return;
      }

      state.glitch = {
        ...state.glitch,
        active: false,
        mode: "idle",
        scope: "default",
        autoStopAt: null,
        updatedAt: new Date().toISOString(),
        video: {
          ...state.glitch.video,
          active: false,
          takeover: false
        }
      };
      emit({ type: "glitch-stop", glitch: publicGlitchSnapshot(state.glitch) });
    }, Math.max(0, delayMs));

    glitchTimers.add(timer);
  }

  function scheduleQuedaAviaoTimer(callback, delayMs) {
    const timer = setTimeout(() => {
      quedaAviaoTimers.delete(timer);
      callback();
    }, Math.max(0, delayMs));

    quedaAviaoTimers.add(timer);
  }

  function emitQuedaAviao(type = "queda-aviao") {
    emit({ type, quedaAviao: publicQuedaAviaoSnapshot(state.quedaAviao) });
  }

  function controlGlitch(action, payload = {}, { source = "operator" } = {}) {
    const normalizedAction = `${action || ""}`.toLowerCase();
    const now = new Date();
    const timestamp = now.toISOString();
    const nextSequence = (state.glitch.sequence || 0) + 1;

    clearGlitchTimers();

    if (normalizedAction === "update") {
      const nextPreset = payload.preset || state.glitch.preset || "normal";
      const nextParams = normalizeGlitchParams(payload.params || payload, state.glitch.params);

      state.glitch = {
        ...state.glitch,
        preset: nextPreset,
        params: nextParams,
        audio: glitchAudioForPreset(nextPreset, payload.audio),
        updatedAt: timestamp
      };
      emit({ type: "glitch-update", glitch: publicGlitchSnapshot(state.glitch) });
      return { applied: true, state: publicGlitchSnapshot(state.glitch) };
    }

    if (normalizedAction === "stop" || normalizedAction === "video-stop") {
      state.glitch = {
        ...state.glitch,
        active: false,
        mode: "idle",
        autoStopAt: null,
        updatedAt: timestamp,
        sequence: nextSequence,
        video: {
          ...state.glitch.video,
          active: false,
          takeover: false
        }
      };
      logPerformance({ type: "GLITCH_STOP", source, public: true });
      emit({ type: "glitch-stop", glitch: publicGlitchSnapshot(state.glitch) });
      return { applied: true, state: publicGlitchSnapshot(state.glitch) };
    }

    if (normalizedAction === "trigger" || normalizedAction === "start" || normalizedAction === "continuous" || normalizedAction === "video") {
      const preset = payload.preset || (
        normalizedAction === "continuous" ? "continuous" : normalizedAction === "video" ? "video" : "normal"
      );
      const params = presetParams(preset, payload.params || {});
      const requestedDuration = Number(payload.durationMs || params.averageDurationMs);
      const isContinuous = normalizedAction === "start" || normalizedAction === "continuous" || payload.continuous;
      const isVideo = normalizedAction === "video" || payload.video;
      const file = payload.file || payload.videoFile || state.glitch.video?.file || null;
      const transitionMs = Math.round(Math.max(600, Math.min(30000, Number(payload.transitionMs || 5200))));
      const durationMs = isVideo
        ? null
        : isContinuous
          ? null
          : Math.round(Math.max(80, Math.min(12000, requestedDuration)));
      const autoStopAt = durationMs ? new Date(now.getTime() + durationMs).toISOString() : null;

      state.glitch = {
        ...state.glitch,
        active: true,
        mode: isVideo ? "video" : isContinuous ? "continuous" : "normal",
        scope: payload.scope === "full-frame" ? "full-frame" : "default",
        preset,
        sequence: nextSequence,
        startedAt: timestamp,
        updatedAt: timestamp,
        autoStopAt,
        params,
        audio: glitchAudioForPreset(preset, payload.audio),
        video: {
          active: isVideo,
          file: isVideo ? file : state.glitch.video?.file || null,
          src: isVideo ? glitchVideoSrc(file) : state.glitch.video?.src || null,
          loop: Boolean(payload.loop),
          takeover: isVideo,
          transitionMs
        }
      };

      if (durationMs) {
        scheduleGlitchStop(durationMs, nextSequence);
      }

      logPerformance({
        type: isVideo ? "GLITCH_VIDEO" : isContinuous ? "GLITCH_CONTINUOUS" : "GLITCH_TRIGGER",
        source,
        public: true,
        preset,
        videoFile: state.glitch.video.file,
        durationMs
      });
      emit({ type: "glitch", glitch: publicGlitchSnapshot(state.glitch) });
      return { applied: true, state: publicGlitchSnapshot(state.glitch) };
    }

    return {
      applied: false,
      error: "GLITCH ACTION UNKNOWN",
      state: publicGlitchSnapshot(state.glitch)
    };
  }

  function controlRobotSound(patch = {}) {
    const now = new Date().toISOString();
    const outputResetSequence = patch.reconnectOutput
      ? (state.robotSound.outputResetSequence || 0) + 1
      : state.robotSound.outputResetSequence || 0;
    state.robotSound = normalizeSoundSettings({
      ...state.robotSound,
      ...patch,
      outputResetSequence,
      sequence: (state.robotSound.sequence || 0) + 1,
      updatedAt: now
    }, state.robotSound);
    emit({ type: "robot-sound", robotSound: soundSettingsSnapshot(state.robotSound) });
    return soundSettingsSnapshot(state.robotSound);
  }

  function refreshRobotSoundSettings(normalize, publicSnapshot) {
    normalizeSoundSettings = normalize;
    soundSettingsSnapshot = publicSnapshot;
    const normalized = normalize(state.robotSound);
    if (JSON.stringify(normalized) !== JSON.stringify(state.robotSound)) {
      state.robotSound = normalized;
      emit({ type: "robot-sound", robotSound: soundSettingsSnapshot(state.robotSound) });
    }
  }

  function controlDisplayBlackout(target, enabled = true, { source = "operator" } = {}) {
    const normalizedTarget = normalizeDisplayBlackoutTarget(target);

    if (!normalizedTarget) {
      return {
        applied: false,
        error: "BLACKOUT TARGET UNKNOWN",
        state: publicDisplayBlackoutSnapshot(state.displayBlackout)
      };
    }

    const targets = { ...state.displayBlackout.targets };
    const currentValue = normalizedTarget === "all"
      ? Object.values(targets).some(Boolean)
      : Boolean(targets[normalizedTarget]);
    const nextEnabled = enabled === "toggle" ? !currentValue : Boolean(enabled);

    if (normalizedTarget === "all") {
      for (const targetId of displayBlackoutTargetIds()) {
        targets[targetId] = nextEnabled;
      }
    } else {
      targets[normalizedTarget] = nextEnabled;
    }

    state.displayBlackout = {
      targets,
      updatedAt: new Date().toISOString(),
      updatedBy: source,
      sequence: (state.displayBlackout.sequence || 0) + 1
    };

    logPerformance({
      type: "DISPLAY_BLACKOUT",
      source,
      public: true,
      target: normalizedTarget,
      enabled: nextEnabled
    });

    setTimeout(() => {
      emit({ type: "display-blackout", displayBlackout: publicDisplayBlackoutSnapshot(state.displayBlackout) });
    }, 0);

    return {
      applied: true,
      target: normalizedTarget,
      enabled: nextEnabled,
      state: publicDisplayBlackoutSnapshot(state.displayBlackout)
    };
  }

  function emitSceneCue(type = "scene-cue") {
    emit({ type, sceneCue: publicSceneCueSnapshot(state.sceneCue) });
  }

  function triggerSceneCue({ controllerId, cue, source = "controller" } = {}) {
    const normalizedControllerId = `${controllerId || ""}`.trim();

    if (!normalizedControllerId || !cue) {
      return { applied: false, error: "SCENE CUE INVALID", state: publicSceneCueSnapshot(state.sceneCue) };
    }

    const normalizedCue = normalizeSceneCue(cue);
    const sequence = (state.sceneCue.sequence || 0) + 1;
    const triggeredAt = new Date().toISOString();
    const clearAt = normalizedCue.durationMs > 0
      ? new Date(Date.now() + normalizedCue.durationMs).toISOString()
      : null;

    if (normalizedCue.type === "audio") {
      const currentAudioCues = Array.isArray(state.sceneCue.audioCues) ? state.sceneCue.audioCues : [];
      const withoutExistingLoop = normalizedCue.loop
        ? currentAudioCues.filter((item) => !(item.controllerId === normalizedControllerId && item.id === normalizedCue.id && item.loop))
        : currentAudioCues;
      const audioCue = {
        ...normalizedCue,
        controllerId: normalizedControllerId,
        triggeredAt,
        sequence
      };

      state.sceneCue = {
        ...state.sceneCue,
        audioCues: [...withoutExistingLoop, audioCue].slice(-64),
        sequence
      };
      emitSceneCue();

      logPerformance({
        type: "SCENE_CUE",
        source,
        public: true,
        controllerId: normalizedControllerId,
        cueId: normalizedCue.id,
        playbackId: normalizedCue.playbackId,
        action: "play"
      });

      return {
        applied: true,
        playbackId: normalizedCue.playbackId,
        state: publicSceneCueSnapshot(state.sceneCue)
      };
    }

    clearSceneCueTimers();
    state.sceneCue = {
      controllerId: normalizedControllerId,
      cue: normalizedCue,
      audioCues: Array.isArray(state.sceneCue.audioCues) ? state.sceneCue.audioCues : [],
      triggeredAt,
      clearAt,
      sequence
    };
    emitSceneCue();

    if (normalizedCue.durationMs > 0) {
      const timer = setTimeout(() => {
        sceneCueTimers.delete(timer);

        if (state.sceneCue.cue?.playbackId !== normalizedCue.playbackId) {
          return;
        }

        state.sceneCue = {
          ...createInitialSceneCueState(),
          audioCues: Array.isArray(state.sceneCue.audioCues) ? state.sceneCue.audioCues : [],
          sequence
        };
        emitSceneCue("scene-cue-stop");
      }, normalizedCue.durationMs);

      sceneCueTimers.add(timer);
    }

    logPerformance({
      type: "SCENE_CUE",
      source,
      public: true,
      controllerId: normalizedControllerId,
      cueId: normalizedCue.id,
      action: "play"
    });

    return { applied: true, state: publicSceneCueSnapshot(state.sceneCue) };
  }

  function stopSceneCue({ controllerId, cueId, playbackId, source = "controller" } = {}) {
    const normalizedControllerId = `${controllerId || ""}`.trim();
    const audioCues = Array.isArray(state.sceneCue.audioCues) ? state.sceneCue.audioCues : [];
    const nextAudioCues = audioCues.filter((item) => {
      if (item.controllerId !== normalizedControllerId) {
        return true;
      }
      if (playbackId) {
        return item.playbackId !== playbackId;
      }
      return cueId ? item.id !== cueId : false;
    });
    const stoppedAudio = nextAudioCues.length !== audioCues.length;
    const activeCue = state.sceneCue.cue;
    const matchesActiveCue = activeCue
      && state.sceneCue.controllerId === normalizedControllerId
      && (!cueId || activeCue.id === cueId);

    if (!matchesActiveCue && !stoppedAudio) {
      return { applied: true, stopped: false, state: publicSceneCueSnapshot(state.sceneCue) };
    }

    state.sceneCue = {
      ...state.sceneCue,
      ...(matchesActiveCue ? {
        controllerId: null,
        cue: null,
        triggeredAt: null,
        clearAt: null
      } : {}),
      audioCues: nextAudioCues
    };
    emitSceneCue("scene-cue-stop");

    logPerformance({
      type: "SCENE_CUE",
      source,
      public: true,
      controllerId: normalizedControllerId,
      cueId: cueId || activeCue?.id || null,
      playbackId: playbackId || null,
      action: "stop"
    });

    return { applied: true, stopped: true, state: publicSceneCueSnapshot(state.sceneCue) };
  }

  function updateSceneAudioCue({ controllerId, cueId, patch = {}, source = "controller" } = {}) {
    const normalizedControllerId = `${controllerId || ""}`.trim();
    let updated = false;
    const fadePlaybackIds = [];
    const audioCues = (Array.isArray(state.sceneCue.audioCues) ? state.sceneCue.audioCues : []).map((item) => {
      if (item.controllerId !== normalizedControllerId || item.id !== `${cueId || ""}`.trim()) {
        return item;
      }

      updated = true;
      if (patch.fadeOutMs !== undefined) fadePlaybackIds.push(item.playbackId);
      return {
        ...item,
        ...(patch.loop === undefined ? {} : { loop: Boolean(patch.loop) }),
        ...(patch.volume === undefined ? {} : {
          volume: Math.max(0, Math.min(1, Number.isFinite(Number(patch.volume)) ? Number(patch.volume) : item.volume))
        }),
        ...(patch.audioEffects === undefined ? {} : {
          audioEffects: normalizeSceneAudioEffects(patch.audioEffects, item.audioEffects)
        }),
        ...(patch.fadeOutMs === undefined ? {} : {
          fadeOutMs: Math.max(100, Math.min(10000, Number(patch.fadeOutMs) || 2000)),
          fadeOutSequence: Number(item.fadeOutSequence || 0) + 1
        })
      };
    });

    if (updated) {
      state.sceneCue = { ...state.sceneCue, audioCues };
      emitSceneCue("scene-cue-update");
      logPerformance({
        type: "SCENE_CUE",
        source,
        public: true,
        controllerId: normalizedControllerId,
        cueId,
        action: "update"
      });

      if (fadePlaybackIds.length > 0) {
        const fadeDuration = Math.max(100, Math.min(10000, Number(patch.fadeOutMs) || 2000));
        const fading = new Set(fadePlaybackIds);
        setTimeout(() => {
          const currentAudioCues = Array.isArray(state.sceneCue.audioCues) ? state.sceneCue.audioCues : [];
          const remaining = currentAudioCues.filter((item) => !fading.has(item.playbackId));
          if (remaining.length === currentAudioCues.length) return;
          state.sceneCue = { ...state.sceneCue, audioCues: remaining };
          emitSceneCue("scene-cue-fade-complete");
        }, fadeDuration);
      }
    }

    return { applied: true, updated, state: publicSceneCueSnapshot(state.sceneCue) };
  }

  function controlForcaGShaders(action, payload = {}, { source = "controller" } = {}) {
    const normalizedAction = `${action || ""}`.toLowerCase();
    const current = state.forcaGShaders;
    let next = { ...current };

    if (["tunnel", "redout", "distortion"].includes(normalizedAction)) {
      next[normalizedAction] = payload.enabled === undefined ? !current[normalizedAction] : Boolean(payload.enabled);
    } else if (normalizedAction === "intensity") {
      next.intensity = Math.max(0, Math.min(100, Number(payload.intensity) || 0));
    } else if (normalizedAction === "clear") {
      next = {
        ...createInitialForcaGShaderState(),
        intensity: current.intensity
      };
    } else {
      return { applied: false, error: "FORCA G SHADER ACTION UNKNOWN", state: publicForcaGShaderSnapshot(current) };
    }

    state.forcaGShaders = {
      ...next,
      updatedAt: new Date().toISOString(),
      sequence: (current.sequence || 0) + 1
    };

    logPerformance({
      type: "FORCA_G_SHADER",
      source,
      public: true,
      action: normalizedAction,
      state: publicForcaGShaderSnapshot(state.forcaGShaders)
    });
    emit({ type: "forca-g-shaders", forcaGShaders: publicForcaGShaderSnapshot(state.forcaGShaders) });

    return { applied: true, state: publicForcaGShaderSnapshot(state.forcaGShaders) };
  }

  function controlForcaGSampler(action, payload = {}, { source = "controller" } = {}) {
    const result = reduceForcaGSamplerState(state.forcaGSampler, action, payload);
    if (!result.applied) {
      return { ...result, state: publicForcaGSamplerSnapshot(state.forcaGSampler) };
    }

    state.forcaGSampler = result.state;
    logPerformance({
      type: "FORCA_G_SAMPLER",
      source,
      public: true,
      action: `${action || ""}`.toLowerCase(),
      itemId: payload.item?.id || payload.itemId || null,
      category: payload.item?.category || payload.category || null
    });
    emit({ type: "forca-g-sampler", forcaGSampler: publicForcaGSamplerSnapshot(state.forcaGSampler) });
    return { applied: true, state: publicForcaGSamplerSnapshot(state.forcaGSampler) };
  }

  function registerProjectionWindow({ id, path, userAgent = null } = {}) {
    const projectionWindowId = `${id || nextProjectionWindowId(state.projection.windows)}`.trim();
    const currentPath = normalizeProjectionPath(path);
    const screen = getProjectionScreenByPath(currentPath);

    if (!screen) {
      return { applied: false, error: "PROJECTION ROUTE INVALID", state: publicProjectionSnapshot(state.projection) };
    }

    const timestamp = new Date().toISOString();
    const existing = state.projection.windows[projectionWindowId] || {};

    state.projection.windows[projectionWindowId] = {
      id: projectionWindowId,
      createdAt: existing.createdAt || timestamp,
      connectedAt: existing.connectedAt || timestamp,
      lastHeartbeatAt: timestamp,
      disconnectedAt: null,
      connected: true,
      currentPath,
      currentLabel: screen.label,
      userAgent: userAgent || existing.userAgent || null
    };
    state.projection.activeProjectionWindowId = projectionWindowId;

    emit({ type: "projection:register", projection: publicProjectionSnapshot(state.projection), projectionWindowId });
    return { applied: true, projectionWindowId, state: publicProjectionSnapshot(state.projection) };
  }

  function heartbeatProjectionWindow({ id, path } = {}) {
    const projectionWindowId = `${id || ""}`.trim();
    const existing = state.projection.windows[projectionWindowId];

    if (!projectionWindowId || !existing) {
      return { applied: false, error: "PROJECTION WINDOW UNKNOWN", state: publicProjectionSnapshot(state.projection) };
    }

    const currentPath = normalizeProjectionPath(path || existing.currentPath);
    const screen = getProjectionScreenByPath(currentPath);

    if (!screen) {
      return { applied: false, error: "PROJECTION ROUTE INVALID", state: publicProjectionSnapshot(state.projection) };
    }

    state.projection.windows[projectionWindowId] = {
      ...existing,
      connected: true,
      disconnectedAt: null,
      lastHeartbeatAt: new Date().toISOString(),
      currentPath,
      currentLabel: screen.label
    };

    emit({ type: "projection:heartbeat", projection: publicProjectionSnapshot(state.projection), projectionWindowId });
    return { applied: true, state: publicProjectionSnapshot(state.projection) };
  }

  function disconnectProjectionWindow(id) {
    const projectionWindowId = `${id || ""}`.trim();
    const existing = state.projection.windows[projectionWindowId];

    if (!projectionWindowId || !existing) {
      return { applied: false, error: "PROJECTION WINDOW UNKNOWN", state: publicProjectionSnapshot(state.projection) };
    }

    state.projection.windows[projectionWindowId] = {
      ...existing,
      connected: false,
      disconnectedAt: new Date().toISOString()
    };

    emit({ type: "projection:disconnect", projection: publicProjectionSnapshot(state.projection), projectionWindowId });
    return { applied: true, state: publicProjectionSnapshot(state.projection) };
  }

  function navigateProjectionWindow({ id, path } = {}) {
    const projectionWindowId = `${id || state.projection.activeProjectionWindowId || ""}`.trim();
    const currentPath = normalizeProjectionPath(path);
    const screen = getProjectionScreenByPath(currentPath);
    const projectionWindow = state.projection.windows[projectionWindowId];

    if (!projectionWindowId) {
      return { applied: false, error: "NO ACTIVE PROJECTION WINDOW", state: publicProjectionSnapshot(state.projection) };
    }

    if (!projectionWindow) {
      return { applied: false, error: "PROJECTION WINDOW UNKNOWN", state: publicProjectionSnapshot(state.projection) };
    }

    const projectionSnapshot = publicProjectionSnapshot(state.projection);
    const publicWindow = projectionSnapshot.windows[projectionWindowId];

    if (!publicWindow?.connected) {
      return { applied: false, error: "PROJECTION WINDOW DISCONNECTED", state: projectionSnapshot };
    }

    if (!screen) {
      return { applied: false, error: "PROJECTION ROUTE INVALID", state: projectionSnapshot };
    }

    const command = {
      id: randomUUID(),
      type: "projection:navigate",
      projectionWindowId,
      path: currentPath,
      label: screen.label,
      sequence: (state.projection.commandSequence || 0) + 1,
      createdAt: new Date().toISOString()
    };

    state.projection.commandSequence = command.sequence;
    state.projection.lastCommand = command;
    state.projection.activeProjectionWindowId = projectionWindowId;

    if (!["/pos-demo", "/pos-demo/controle"].includes(currentPath) && state.postDemo.active) postDemoController.pause("projection-left");
    emit({ type: "projection:navigate", projection: publicProjectionSnapshot(state.projection), command });
    return { applied: true, command, state: publicProjectionSnapshot(state.projection) };
  }

  function scheduleQuedaAviaoPlayback() {
    clearQuedaAviaoTimers();

    const snapshot = publicQuedaAviaoSnapshot(state.quedaAviao);

    if (!snapshot.currentSegment) {
      return;
    }

    const sequence = snapshot.playbackSequence;
    const fadeMs = snapshot.fadeMs;
    const holdMs = snapshot.currentSegment.holdMs;

    if (fadeMs <= 0) {
      if (state.quedaAviao.phase !== QUEDA_AVIAO_PHASES.VISIBLE) {
        state.quedaAviao = {
          ...state.quedaAviao,
          phase: QUEDA_AVIAO_PHASES.VISIBLE,
          updatedAt: new Date().toISOString()
        };
        emitQuedaAviao();
      }

      if (!snapshot.autoPlay) {
        return;
      }

      scheduleQuedaAviaoTimer(() => {
        if (state.quedaAviao.playbackSequence !== sequence || !state.quedaAviao.autoPlay) {
          return;
        }

        state.quedaAviao = advanceQuedaAviao(state.quedaAviao, 1);
        emitQuedaAviao();
        scheduleQuedaAviaoPlayback();
      }, holdMs);
      return;
    }

    if (snapshot.phase === QUEDA_AVIAO_PHASES.ENTERING) {
      scheduleQuedaAviaoTimer(() => {
        if (state.quedaAviao.playbackSequence !== sequence) {
          return;
        }

        state.quedaAviao = {
          ...state.quedaAviao,
          phase: QUEDA_AVIAO_PHASES.VISIBLE,
          updatedAt: new Date().toISOString()
        };
        emitQuedaAviao();
        scheduleQuedaAviaoPlayback();
      }, 30);
      return;
    }

    if (!snapshot.autoPlay) {
      return;
    }

    if (snapshot.phase === QUEDA_AVIAO_PHASES.VISIBLE) {
      scheduleQuedaAviaoTimer(() => {
        if (state.quedaAviao.playbackSequence !== sequence || !state.quedaAviao.autoPlay) {
          return;
        }

        state.quedaAviao = {
          ...state.quedaAviao,
          phase: QUEDA_AVIAO_PHASES.EXITING,
          updatedAt: new Date().toISOString()
        };
        emitQuedaAviao();
        scheduleQuedaAviaoPlayback();
      }, holdMs + fadeMs);
      return;
    }

    scheduleQuedaAviaoTimer(() => {
      if (state.quedaAviao.playbackSequence !== sequence || !state.quedaAviao.autoPlay) {
        return;
      }

      state.quedaAviao = advanceQuedaAviao(state.quedaAviao, 1);
      emitQuedaAviao();
      scheduleQuedaAviaoPlayback();
    }, fadeMs);
  }

  function controlQuedaAviao(action, payload = {}, { source = "controller" } = {}) {
    const normalizedAction = `${action || ""}`.toLowerCase();

    if (normalizedAction === "update") {
      state.quedaAviao = updateQuedaAviaoState(state.quedaAviao, payload);
    } else if (normalizedAction === "play") {
      state.quedaAviao = updateQuedaAviaoState(state.quedaAviao, {
        autoPlay: true,
        phase: state.quedaAviao.fadeMs > 0 ? QUEDA_AVIAO_PHASES.ENTERING : QUEDA_AVIAO_PHASES.VISIBLE
      });
    } else if (normalizedAction === "pause") {
      state.quedaAviao = updateQuedaAviaoState(state.quedaAviao, {
        autoPlay: false,
        phase: QUEDA_AVIAO_PHASES.VISIBLE
      });
    } else if (normalizedAction === "next") {
      state.quedaAviao = advanceQuedaAviao(state.quedaAviao, 1);
    } else if (normalizedAction === "previous" || normalizedAction === "prev") {
      state.quedaAviao = advanceQuedaAviao(state.quedaAviao, -1);
    } else if (normalizedAction === "set-index") {
      state.quedaAviao = setQuedaAviaoIndex(state.quedaAviao, payload.index);
    } else if (normalizedAction === "reset") {
      state.quedaAviao = resetQuedaAviaoState(state.quedaAviao);
    } else {
      return {
        applied: false,
        error: "QUEDA AVIAO ACTION UNKNOWN",
        state: publicQuedaAviaoSnapshot(state.quedaAviao)
      };
    }

    logPerformance({
      type: "QUEDA_AVIAO_CONTROL",
      source,
      public: false,
      action: normalizedAction
    });
    emitQuedaAviao();
    scheduleQuedaAviaoPlayback();

    return {
      applied: true,
      state: publicQuedaAviaoSnapshot(state.quedaAviao)
    };
  }

  function setQuedaAviaoDisplayConnection(connected) {
    state.quedaAviao = setQuedaAviaoDisplayConnectionState(state.quedaAviao, connected);
    emitQuedaAviao("queda-aviao-display");
    scheduleQuedaAviaoPlayback();
    return publicQuedaAviaoSnapshot(state.quedaAviao);
  }

  function scheduleBaralhoMorbidoPhase(phase, delayMs, sequence) {
    const timer = setTimeout(() => {
      baralhoMorbidoTimers.delete(timer);

      if (state.baralhoMorbido.drawSequence !== sequence) {
        return;
      }

      if (!state.baralhoMorbido.currentCard) {
        return;
      }

      const isFinalCard = state.baralhoMorbido.usedIds.length >= state.baralhoMorbido.totalCards;
      const nextPhase = phase === BARALHO_MORBIDO_PHASES.PLAYING && isFinalCard
        ? BARALHO_MORBIDO_PHASES.FINISHED
        : phase;

      state.baralhoMorbido = setBaralhoMorbidoPhase(state.baralhoMorbido, nextPhase);
      emit({ type: "baralho-morbido", baralhoMorbido: publicBaralhoMorbidoSnapshot(state.baralhoMorbido) });
    }, delayMs);

    baralhoMorbidoTimers.add(timer);
  }

  function scheduleBaralhoMorbidoTimeline(sequence) {
    clearBaralhoMorbidoTimers();
    scheduleBaralhoMorbidoPhase(BARALHO_MORBIDO_PHASES.SELECTING, BARALHO_MORBIDO_TIMELINE_MS.selecting, sequence);
    scheduleBaralhoMorbidoPhase(BARALHO_MORBIDO_PHASES.REVEALING, BARALHO_MORBIDO_TIMELINE_MS.revealing, sequence);
    scheduleBaralhoMorbidoPhase(BARALHO_MORBIDO_PHASES.PLAYING, BARALHO_MORBIDO_TIMELINE_MS.playing, sequence);
  }

  function drawBaralhoMorbidoCard({ source = "controller" } = {}) {
    const result = drawBaralhoMorbidoCardState(state.baralhoMorbido);
    state.baralhoMorbido = result.state;

    if (result.applied) {
      logPerformance({
        type: "BARALHO_MORBIDO_DRAW",
        source,
        public: false,
        cardId: result.card.id,
        sequence: state.baralhoMorbido.drawSequence,
        usedIds: state.baralhoMorbido.usedIds
      });
      scheduleBaralhoMorbidoTimeline(state.baralhoMorbido.drawSequence);
      emit({ type: "baralho-morbido", baralhoMorbido: publicBaralhoMorbidoSnapshot(state.baralhoMorbido) });
    } else if (result.reason === "finished") {
      clearBaralhoMorbidoTimers();
      emit({ type: "baralho-morbido", baralhoMorbido: publicBaralhoMorbidoSnapshot(state.baralhoMorbido) });
    }

    return {
      ...result,
      state: publicBaralhoMorbidoSnapshot(state.baralhoMorbido)
    };
  }

  function syncBaralhoMorbidoCards(cards, { source = "assets" } = {}) {
    const previousCurrentCardId = state.baralhoMorbido.currentCard?.id || null;
    const result = syncBaralhoMorbidoCardsState(state.baralhoMorbido, cards);
    state.baralhoMorbido = result.state;

    if (result.changed) {
      if (previousCurrentCardId && !state.baralhoMorbido.currentCard) {
        clearBaralhoMorbidoTimers();
      }
      logPerformance({
        type: "BARALHO_MORBIDO_ASSETS",
        source,
        public: false,
        totalCards: state.baralhoMorbido.totalCards
      });
      emit({ type: "baralho-morbido", baralhoMorbido: publicBaralhoMorbidoSnapshot(state.baralhoMorbido) });
    }

    return {
      changed: result.changed,
      state: publicBaralhoMorbidoSnapshot(state.baralhoMorbido)
    };
  }

  function resetBaralhoMorbido({ source = "controller", cards = state.baralhoMorbido.cards } = {}) {
    clearBaralhoMorbidoTimers();
    const displayConnectionState = {
      displayConnections: state.baralhoMorbido.displayConnections || 0,
      displayConnectedAt: state.baralhoMorbido.displayConnectedAt || null,
      displayDisconnectedAt: state.baralhoMorbido.displayDisconnectedAt || null
    };
    state.baralhoMorbido = {
      ...createInitialBaralhoMorbidoState(cards),
      ...displayConnectionState,
      lastEvent: {
        type: "reset",
        source,
        timestamp: new Date().toISOString()
      }
    };

    logPerformance({
      type: "BARALHO_MORBIDO_RESET",
      source,
      public: false
    });
    emit({ type: "baralho-morbido", baralhoMorbido: publicBaralhoMorbidoSnapshot(state.baralhoMorbido) });
    return publicBaralhoMorbidoSnapshot(state.baralhoMorbido);
  }

  function setBaralhoMorbidoDisplayConnection(connected) {
    const nextConnections = connected
      ? (state.baralhoMorbido.displayConnections || 0) + 1
      : Math.max(0, (state.baralhoMorbido.displayConnections || 0) - 1);

    state.baralhoMorbido = {
      ...state.baralhoMorbido,
      displayConnections: nextConnections,
      displayConnectedAt: connected ? new Date().toISOString() : state.baralhoMorbido.displayConnectedAt,
      displayDisconnectedAt: connected ? state.baralhoMorbido.displayDisconnectedAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    emit({ type: "baralho-morbido-display", baralhoMorbido: publicBaralhoMorbidoSnapshot(state.baralhoMorbido) });
    return publicBaralhoMorbidoSnapshot(state.baralhoMorbido);
  }

  function addMemory(content, { source = "operator", type = "memory", metadata = {} } = {}) {
    const memory = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      source,
      type,
      content,
      ...metadata
    };

    state.memories.push(memory);

    const inferredPresence = presenceFromMemory(content);
    const inferredParticipants = inferSessionParticipantsFromMemory(content);
    const savedAudienceParticipants = saveAudienceParticipants(inferredParticipants);

    memory.participants = {
      inferred: inferredParticipants,
      savedToPublico: savedAudienceParticipants
    };

    for (const name of inferredParticipants) {
      state.participants.session = addParticipantToSession(state.participants.session, name, {
        present: inferredPresence,
        lastSeenAt: memory.timestamp,
        firstSeenAt: memory.timestamp
      });
    }

    emit({ type: "memory", memory });
    return memory;
  }

  function addResearchDiscovery(discovery = {}) {
    if (!discovery.summary) return null;
    const duplicate = [...state.memories].reverse().find((memory) => (
      memory.type === "discovery" &&
      `${memory.content || ""}`.trim().toLowerCase() === `${discovery.summary}`.trim().toLowerCase()
    ));
    if (duplicate) return duplicate;
    return addMemory(discovery.summary, {
      source: "research",
      type: "discovery",
      metadata: {
        discovery: { ...discovery },
        expiresAt: discovery.expiresAt || null,
        relatedParticipants: [...(discovery.relatedParticipants || [])],
        callbackPotential: discovery.interest?.callback_potential || 0,
        dramaturgicalRelevance: discovery.interest?.dramaturgical_relevance || 0
      }
    });
  }

  function addResearchOpenLoop(openLoop = {}) {
    if (!openLoop.fact) return null;
    const duplicate = [...state.research.openLoops].reverse().find((loop) => (
      loop.status === "open" &&
      `${loop.subject}:${loop.fact}`.trim().toLowerCase() === `${openLoop.subject}:${openLoop.fact}`.trim().toLowerCase()
    ));
    if (duplicate) return duplicate;
    const record = {
      id: randomUUID(),
      ...openLoop,
      createdAt: openLoop.createdAt || new Date().toISOString(),
      status: "open"
    };
    state.research.openLoops.push(record);
    state.research.openLoops = state.research.openLoops.slice(-40);
    addMemory(`${record.subject}: ${record.fact}`, {
      source: "research",
      type: "open_loop",
      metadata: {
        openLoopId: record.id,
        relatedParticipants: [...(record.relatedParticipants || [])],
        callbackPotential: record.interest?.callback_potential || 0,
        dramaturgicalRelevance: record.interest?.dramaturgical_relevance || 0
      }
    });
    emit({ type: "research-open-loop", openLoop: record });
    return record;
  }

  function recordResearchActivity(activity = {}) {
    const record = {
      id: randomUUID(),
      timestamp: activity.timestamp || new Date().toISOString(),
      ...activity
    };
    state.research.activity.push(record);
    state.research.activity = state.research.activity.slice(-40);
    logPerformance({
      type: "RESEARCH_ACTIVITY",
      source: "research",
      public: false,
      channel: record.channel,
      action: record.action || record.mode,
      status: record.status,
      text: record.query || record.target || ""
    });
    emit({ type: "research-activity", researchActivity: record });
    return record;
  }

  function controlResearch(patch = {}, { source = "operator" } = {}) {
    state.research = updateResearchSettings(state.research, patch);
    const record = recordResearchActivity({
      channel: "system",
      action: "settings",
      status: "updated",
      source,
      settings: {
        researchEnabled: state.research.researchEnabled,
        autonomousInstagramEnabled: state.research.autonomousInstagramEnabled,
        performativeResearchEnabled: state.research.performativeResearchEnabled,
        budgetMode: state.research.budgetMode
      }
    });
    return { research: { ...state.research }, activity: record };
  }

  function clearAudienceWarmupTimer() {
    if (audienceWarmupTimer) clearTimeout(audienceWarmupTimer);
    audienceWarmupTimer = null;
  }

  function clearPlayUnlockTimers() {
    if (playUnlockTimer) clearTimeout(playUnlockTimer);
    if (playUnlockAnimationTimer) clearInterval(playUnlockAnimationTimer);
    playUnlockTimer = null;
    playUnlockAnimationTimer = null;
  }

  function emitPlayUnlock(type = "play-unlock") {
    emit({
      type,
      sceneZero: publicSceneZeroSnapshot(state.sceneZero),
      playUnlock: { ...state.sceneZero.unlock }
    });
  }

  function finishPlayUnlock(source = "operator") {
    clearPlayUnlockTimers();
    state.sceneZero.unlock = completePlayUnlock(state.sceneZero.unlock, { source });
    appendSceneZeroAction("play-unlocked", source);
    emit({
      type: "play-unlocked",
      sceneZero: publicSceneZeroSnapshot(state.sceneZero),
      onPlayUnlocked: { ...state.sceneZero.unlock.onPlayUnlocked }
    });
    return state.sceneZero.unlock;
  }

  function schedulePlayUnlockSequence(source = "progress") {
    clearPlayUnlockTimers();
    const sequenceLines = playUnlockSequenceLines(source);
    state.sceneZero.unlock = {
      ...state.sceneZero.unlock,
      status: PLAY_UNLOCK_STATES.UNLOCKING,
      progress: 100,
      animation: null,
      unlockSequenceIndex: 0,
      unlockSequenceSource: source,
      lastProgressAction: state.sceneZero.unlock.lastProgressAction || "participação suficiente",
      soundSequence: Number(state.sceneZero.unlock.soundSequence || 0) + 1,
      updatedAt: new Date().toISOString()
    };
    appendSceneZeroAction("play-unlocking", source);
    emitPlayUnlock("play-unlocking");

    const advanceSequence = () => {
      const current = state.sceneZero.unlock;
      if (current.status !== PLAY_UNLOCK_STATES.UNLOCKING) return;
      const nextIndex = Number(current.unlockSequenceIndex || 0) + 1;
      if (nextIndex >= sequenceLines.length) {
        finishPlayUnlock(source);
        return;
      }
      state.sceneZero.unlock = {
        ...current,
        unlockSequenceIndex: nextIndex,
        soundSequence: Number(current.soundSequence || 0) + 1,
        updatedAt: new Date().toISOString()
      };
      emitPlayUnlock("play-unlock-sequence");
      const stepDuration = source === "suitcases-finished"
        ? PLAY_UNLOCK_CONFIG.tutorialCompleteDurationMs
        : PLAY_UNLOCK_CONFIG.unlockStepMs;
      playUnlockTimer = setTimeout(advanceSequence, stepDuration);
    };
    const stepDuration = source === "suitcases-finished"
      ? PLAY_UNLOCK_CONFIG.tutorialCompleteDurationMs
      : PLAY_UNLOCK_CONFIG.unlockStepMs;
    playUnlockTimer = setTimeout(advanceSequence, stepDuration);
  }

  function schedulePlayUnlockBoot() {
    if (state.sceneZero.unlock.status !== PLAY_UNLOCK_STATES.BOOTING || state.sceneZero.unlock.bootPaused) return;
    if (playUnlockTimer) clearTimeout(playUnlockTimer);
    const nextStep = PLAY_UNLOCK_CONFIG.bootSteps[Number(state.sceneZero.unlock.bootStep ?? -1) + 1];
    const delayMs = nextStep?.durationMs ?? PLAY_UNLOCK_CONFIG.unlockStepMs;
    playUnlockTimer = setTimeout(() => {
      playUnlockTimer = null;
      const advanced = advancePlayUnlockBoot(state.sceneZero.unlock);
      if (!advanced.advanced) {
        state.sceneZero.unlock = stallPlayUnlockBoot(state.sceneZero.unlock);
        appendSceneZeroAction("play-unlock-waiting", `BIOS ${PLAY_UNLOCK_CONFIG.bootLimit}% / espetáculo 0%`);
        emitPlayUnlock("play-unlock-failed");
        return;
      }
      state.sceneZero.unlock = advanced.state;
      emitPlayUnlock("play-unlock-boot-step");
      schedulePlayUnlockBoot();
    }, delayMs);
  }

  function emitAudienceWarmup() {
    emit({ type: "audience-warmup", audienceWarmup: publicAudienceWarmupSnapshot(state.audienceWarmup) });
  }

  function audienceSoundCheckReadingDelay(text, minimumMs = 0) {
    return Math.max(
      Math.max(0, Number(minimumMs) || 0),
      robotMessageReadingMs(text, state.robotSound) + 650
    );
  }

  function scheduleAudienceWarmupStartChoiceReady() {
    const choice = state.audienceWarmup.startChoice;
    if (choice?.status !== "presenting" || !choice.readyAt) return;
    clearAudienceWarmupTimer();
    const messageId = choice.messageId;
    audienceWarmupTimer = setTimeout(() => {
      audienceWarmupTimer = null;
      const current = state.audienceWarmup.startChoice;
      if (current?.status !== "presenting" || current.messageId !== messageId) return;
      const now = new Date().toISOString();
      state.audienceWarmup = {
        ...state.audienceWarmup,
        awaitingOperator: true,
        startChoice: {
          ...current,
          status: "awaiting",
          readyAt: null,
          updatedAt: now
        },
        updatedAt: now
      };
      emitAudienceWarmup();
    }, Math.max(0, Date.parse(choice.readyAt) - Date.now()));
  }

  function publishAudienceWarmupStartChoiceComment(selectedId, messageId) {
    const selection = state.audienceWarmup.startChoice;
    if (selection?.status !== "selected" || selection.selectedId !== selectedId || selection.messageId !== messageId) return false;
    const choice = AUDIENCE_WARMUP_START_CHOICES.find((candidate) => candidate.id === selectedId);
    if (!choice) return false;
    const comment = chooseAudienceWarmupStartChoiceComment(
      choice.id,
      state.conversation.map((message) => message.content)
    );
    const responseMessage = publishAudienceWarmupSystemText(
      comment,
      "transition",
      `audience-warmup-start-choice:${choice.id}`,
      { effect: `choice-${choice.id}` }
    );
    const choiceAt = new Date().toISOString();
    state.audienceWarmup = {
      ...state.audienceWarmup,
      startChoice: {
        status: "commenting",
        selectedId: choice.id,
        comment,
        messageId: responseMessage.id,
        readyAt: null,
        updatedAt: choiceAt
      },
      updatedAt: choiceAt
    };
    armAudienceWarmupAdvance(
      "questions-start",
      {},
      audienceSoundCheckReadingDelay(comment, 2800),
      "INICIAR PRIMEIRO DESAFIO",
      { lockUntilDue: true }
    );
    return true;
  }

  function scheduleAudienceWarmupStartChoiceComment() {
    const selection = state.audienceWarmup.startChoice;
    if (selection?.status !== "selected" || !selection.readyAt) return;
    clearAudienceWarmupTimer();
    const selectedId = selection.selectedId;
    const messageId = selection.messageId;
    audienceWarmupTimer = setTimeout(() => {
      audienceWarmupTimer = null;
      publishAudienceWarmupStartChoiceComment(selectedId, messageId);
    }, Math.max(0, Date.parse(selection.readyAt) - Date.now()));
  }

  function armAudienceWarmupAdvance(kind, payload = {}, delayMs = 0, label = kind, options = {}) {
    clearAudienceWarmupTimer();
    const safeDelayMs = Math.max(0, Number(delayMs) || 0);
    const forceAutomatic = Boolean(options.forceAutomatic);
    const pendingAdvance = {
      id: randomUUID(),
      kind,
      payload,
      label,
      forceAutomatic,
      lockUntilDue: Boolean(options.lockUntilDue),
      createdAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + safeDelayMs).toISOString()
    };
    state.audienceWarmup = {
      ...state.audienceWarmup,
      pendingAdvance,
      awaitingOperator: Boolean(state.audienceWarmup.manualMode && !forceAutomatic),
      updatedAt: new Date().toISOString()
    };
    emitAudienceWarmup();
    if (!state.audienceWarmup.manualMode || forceAutomatic) {
      audienceWarmupTimer = setTimeout(() => {
        audienceWarmupTimer = null;
        const manualBlock = state.audienceWarmup.manualMode && !pendingAdvance.forceAutomatic;
        if (manualBlock || state.audienceWarmup.pendingAdvance?.id !== pendingAdvance.id) {
          if (manualBlock) {
            state.audienceWarmup = { ...state.audienceWarmup, awaitingOperator: true, updatedAt: new Date().toISOString() };
            emitAudienceWarmup();
          }
          return;
        }
        executeAudienceWarmupAdvance();
      }, safeDelayMs);
    }
    return pendingAdvance;
  }

  function completeAudienceWarmup() {
    clearAudienceWarmupTimer();
    state.audienceWarmup = {
      ...state.audienceWarmup,
      active: false,
      phase: "complete",
      pendingAdvance: null,
      awaitingOperator: false,
      reaction: null,
      updatedAt: new Date().toISOString()
    };
    emitAudienceWarmup();
  }

  function executeAudienceWarmupAdvance() {
    const pending = state.audienceWarmup.pendingAdvance;
    if (!pending) return { applied: false, reason: "WARMUP_NO_PENDING_ADVANCE" };
    if (pending.lockUntilDue && Date.now() < Date.parse(pending.dueAt || "")) {
      return { applied: false, reason: "AGUARDE A DEMONSTRAÇÃO TERMINAR" };
    }
    clearAudienceWarmupTimer();
    state.audienceWarmup = {
      ...state.audienceWarmup,
      pendingAdvance: null,
      awaitingOperator: false,
      reaction: null,
      updatedAt: new Date().toISOString()
    };

    if (pending.kind === "start-choice-comment") {
      if (!publishAudienceWarmupStartChoiceComment(pending.payload?.selectedId, pending.payload?.messageId)) {
        return { applied: false, reason: "START_CHOICE_COMMENT_NOT_READY" };
      }
    } else if (pending.kind === "sound-check-listen") {
      const listening = listenForPlayUnlockAudience(state.sceneZero.unlock);
      if (listening === state.sceneZero.unlock) return { applied: false, reason: "SOUND_CHECK_NOT_WAITING" };
      state.sceneZero.unlock = listening;
      appendSceneZeroAction("audience-sound-check-listening", PLAY_UNLOCK_CONFIG.soundCheck.instruction);
      addMessage("assistant", PLAY_UNLOCK_CONFIG.soundCheck.question, "audience-sound-check");
      emitPlayUnlock("play-unlock-sound-check-listening");
      const commentOrder = shuffledSoundCheckCommentOrder();
      const firstWaitingComment = PLAY_UNLOCK_CONFIG.soundCheck.waitingComments?.[commentOrder[0]];
      if (firstWaitingComment) {
        armAudienceWarmupAdvance(
          "sound-check-comment",
          { commentIndex: 0, commentOrder },
          audienceSoundCheckReadingDelay(PLAY_UNLOCK_CONFIG.soundCheck.question, firstWaitingComment.delayMs),
          "COMENTÁRIO SONORO 1"
        );
      }
    } else if (pending.kind === "sound-check-comment") {
      if (
        state.sceneZero.unlock.status !== PLAY_UNLOCK_STATES.SOUND_CHECK
        || state.sceneZero.unlock.soundCheck?.phase !== "listening"
      ) return { applied: false, reason: "SOUND_CHECK_NOT_LISTENING" };
      const commentIndex = Math.max(0, Number(pending.payload?.commentIndex) || 0);
      const commentOrder = pending.payload?.commentOrder;
      const comment = PLAY_UNLOCK_CONFIG.soundCheck.waitingComments?.[commentOrder?.[commentIndex] ?? commentIndex];
      if (!comment?.text) return { applied: false, reason: "SOUND_CHECK_COMMENT_NOT_FOUND" };
      addMessage("assistant", comment.text, "audience-sound-check");
      appendSceneZeroAction("audience-sound-check-comment", comment.text);
      const nextComment = PLAY_UNLOCK_CONFIG.soundCheck.waitingComments?.[commentOrder?.[commentIndex + 1] ?? commentIndex + 1];
      if (nextComment) {
        armAudienceWarmupAdvance(
          "sound-check-comment",
          { commentIndex: commentIndex + 1, commentOrder },
          audienceSoundCheckReadingDelay(comment.text, nextComment.delayMs),
          `COMENTÁRIO SONORO ${commentIndex + 2}`
        );
      }
    } else if (pending.kind === "human-verification") {
      if (!startHumanVerificationIntro()) return { applied: false, reason: "HUMAN_VERIFICATION_NOT_READY" };
    } else if (pending.kind === "questions-start") {
      if (state.sceneZero.unlock.status !== PLAY_UNLOCK_STATES.HUMAN_VERIFICATION) return { applied: false, reason: "QUESTIONS_NOT_READY" };
      if (pending.payload?.automaticStart) {
        state.audienceWarmup.startChoice = {
          status: "complete", selectedId: "start", messageId: state.publicMessage?.id,
          readyAt: null, updatedAt: new Date().toISOString()
        };
        appendSceneZeroAction("audience-warmup-start-choice", "start automático");
      }
      state.sceneZero.unlock = readyPlayUnlockAudience(state.sceneZero.unlock);
      emitPlayUnlock("play-unlock-ready");
      launchRequiredAudienceWarmupQuestion();
    } else if (pending.kind === "required-action-start") {
      const timer = state.audienceWarmup.actionTimer;
      if (timer?.status !== "awaiting_start" || timer.messageId !== pending.payload?.messageId) {
        return { applied: false, reason: "REQUIRED_ACTION_TIMER_NOT_WAITING" };
      }
      const now = new Date();
      const timing = timerStartTiming(timer.durationSeconds, now);
      state.audienceWarmup = {
        ...state.audienceWarmup,
        actionTimer: {
          ...timer,
          status: "running",
          ...timing
        },
        display: {
          ...state.audienceWarmup.display,
          endsAt: timing.endsAt
        },
        updatedAt: now.toISOString()
      };
      emitAudienceWarmup();
      audienceWarmupTimer = setTimeout(() => {
        audienceWarmupTimer = null;
        if (state.audienceWarmup.actionTimer?.messageId === timer.messageId) {
          completeAudienceWarmupTimedAction();
        }
      }, Date.parse(timing.endsAt) - now.getTime());
    } else if (pending.kind === "first-provocation") {
      launchFirstAudienceWarmupProvocation();
    } else if (pending.kind === "draw-and-publish") {
      const prompt = drawAudienceWarmupSelection(
        state.audienceWarmup,
        { intensity: pending.payload.intensity }
      );
      publishSelectedAudienceWarmupPrompt(prompt);
    } else if (pending.kind === "system-sequence") {
      publishAudienceWarmupSystemSequence(
        pending.payload.lines,
        pending.payload.completionKind,
        pending.payload.stepIndex,
        pending.payload.sourcePrefix
      );
    } else if (pending.kind === "minigame-ready-for-draw") {
      const minigame = state.audienceWarmup.minigame;
      state.audienceWarmup = {
        ...state.audienceWarmup,
        active: false,
        phase: "minigame",
        minigame: { ...minigame, status: "ready_for_draw", updatedAt: new Date().toISOString() },
        updatedAt: new Date().toISOString()
      };
      emitAudienceWarmup();
    } else if (pending.kind === "minigame-reveal") {
      revealAudienceWarmupMinigame(pending.payload.gameId, pending.payload.mode);
    } else if (pending.kind === "minigame-present-rules") {
      presentAudienceWarmupMinigameRules();
    } else if (pending.kind === "minigame-ready") {
      const minigame = state.audienceWarmup.minigame;
      state.audienceWarmup = {
        ...state.audienceWarmup,
        active: false,
        minigame: { ...minigame, status: "ready", round: 1, updatedAt: new Date().toISOString() },
        updatedAt: new Date().toISOString()
      };
      emitAudienceWarmup();
    } else if (["minigame-finish", "minigame-exchange", "minigame-ready-round-two"].includes(pending.kind)) {
      // Older recovery snapshots may still contain a second-round transition.
      return finishAudienceWarmupMinigame(pending.payload || {});
    } else if (pending.kind === "warmup-complete") {
      completeAudienceWarmup();
    } else if (pending.kind === "reaction-resume") {
      const continuation = pending.payload?.continuation;
      if (continuation?.kind) {
        const remainingDelayMs = continuation.dueAt
          ? Math.max(0, Date.parse(continuation.dueAt) - Date.now())
          : 0;
        armAudienceWarmupAdvance(
          continuation.kind,
          continuation.payload,
          remainingDelayMs,
          continuation.label,
          {
            forceAutomatic: continuation.forceAutomatic,
            lockUntilDue: continuation.lockUntilDue
          }
        );
      } else {
        emitAudienceWarmup();
      }
    } else if (pending.kind === "reaction-complete") {
      state.audienceWarmup = {
        ...state.audienceWarmup,
        active: false,
        awaitingOperator: false,
        reaction: null,
        updatedAt: new Date().toISOString()
      };
      emitAudienceWarmup();
    } else if (pending.kind === "question-step") {
      publishAudienceWarmupStep(pending.payload.stepIndex);
    } else {
      return { applied: false, reason: "WARMUP_PENDING_ADVANCE_UNKNOWN" };
    }
    return { applied: true, kind: pending.kind };
  }

  function publishAudienceWarmupReaction(kind, response = null) {
    const current = state.audienceWarmup;
    if (!["questions", "briefing", "minigame", "transition"].includes(current.phase)) {
      return { applied: false, reason: "WARMUP_REACTION_NOT_AVAILABLE" };
    }
    const rawPendingAdvance = current.pendingAdvance ? { ...current.pendingAdvance } : null;
    const pendingAdvance = rawPendingAdvance?.kind === "reaction-resume"
      ? rawPendingAdvance.payload?.continuation || null
      : rawPendingAdvance?.kind === "reaction-complete"
        ? null
        : rawPendingAdvance;
    clearAudienceWarmupTimer();
    const text = chooseAudienceWarmupReaction(kind, current.usedReactionTexts || current.lastReactionText || []);
    const message = addMessage("assistant", text, "audience-warmup-reaction");
    const now = new Date().toISOString();
    state.audienceWarmup = {
      ...current,
      active: true,
      awaitingOperator: Boolean(current.manualMode),
      reaction: {
        kind,
        text,
        context: response?.promptText || current.display?.text || getAudienceWarmupMinigame(current.minigame?.selectedId)?.name || null,
        response,
        sequence: Number(current.reactionSequence || 0) + 1,
        timestamp: now
      },
      reactionSequence: Number(current.reactionSequence || 0) + 1,
      lastReactionText: text,
      usedReactionTexts: [...(current.usedReactionTexts || []), text],
      display: {
        messageId: message.id,
        text,
        action: "reaction",
        actionLabel: response?.label || (kind === "many" ? "MUITOS REAGIRAM" : "POUCOS REAGIRAM"),
        icon: kind === "many" ? "++" : "--",
        kind: "reaction"
      },
      pendingAdvance,
      history: [...(current.history || []), {
        id: randomUUID(),
        sequenceId: `reaction-${Number(current.reactionSequence || 0) + 1}`,
        step: -1,
        text,
        repeated: false,
        timestamp: now
      }].slice(-40),
      updatedAt: now
    };
    const reactionDelayMs = Math.max(1500, robotMessageReadingMs(text, state.robotSound) + 800);
    if (current.manualMode && pendingAdvance) {
      armAudienceWarmupAdvance(
        pendingAdvance.kind,
        pendingAdvance.payload,
        reactionDelayMs,
        pendingAdvance.label,
        { lockUntilDue: true }
      );
    } else if (pendingAdvance) {
      armAudienceWarmupAdvance(
        "reaction-resume",
        { continuation: pendingAdvance },
        reactionDelayMs,
        pendingAdvance.label
      );
    } else {
      armAudienceWarmupAdvance("reaction-complete", {}, reactionDelayMs, "CONCLUIR REAÇÃO", { lockUntilDue: true });
    }
    return { applied: true, text };
  }

  function publishAudienceWarmupSystemText(text, kind = "system", source = "audience-warmup-minigame", options = {}) {
    const message = addMessage("assistant", text, source);
    const now = new Date().toISOString();
    const durationSeconds = Math.max(0, Number(options.durationSeconds) || 0);
    const timing = durationSeconds > 0 ? timerStartTiming(durationSeconds, now) : null;
    state.audienceWarmup = {
      ...state.audienceWarmup,
      active: true,
      sequence: null,
      currentStep: -1,
      awaitingOperator: false,
      display: {
        messageId: message.id,
        text,
        action: "gesture",
        actionLabel: kind === "transition" ? "PROTOCOLO" : "TESTE MOTOR",
        icon: "◇",
        kind,
        effect: options.effect || null,
        durationSeconds: durationSeconds || null,
        endsAt: timing?.endsAt || null
      },
      actionTimer: timing ? {
        status: "running",
        durationSeconds,
        remainingSeconds: durationSeconds,
        ...timing,
        sequence: Number(state.audienceWarmup.actionTimer?.sequence || 0) + 1
      } : null,
      history: [...(state.audienceWarmup.history || []), {
        id: randomUUID(),
        sequenceId: `minigame-${state.audienceWarmup.minigame?.timer?.sequence || 0}`,
        step: -1,
        text,
        repeated: false,
        timestamp: now
      }].slice(-40),
      updatedAt: now
    };
    emitAudienceWarmup();
    return message;
  }

  function publishAudienceWarmupSilentStep(line, source) {
    const now = new Date().toISOString();
    state.publicMessage = null;
    state.audienceWarmup = {
      ...state.audienceWarmup,
      active: true,
      sequence: null,
      currentStep: -1,
      awaitingOperator: false,
      display: {
        messageId: null,
        text: "",
        action: "pause",
        actionLabel: "PROTOCOLO",
        icon: "_",
        kind: "silent",
        effect: line.effect,
        cueId: randomUUID(),
        source
      },
      actionTimer: null,
      updatedAt: now
    };
    emitAudienceWarmup();
  }

  function publishAudienceWarmupSystemSequence(lines, completionKind, stepIndex = 0, sourcePrefix = "audience-warmup-minigame") {
    // Read the current configured duration when its instruction reaches the screen.
    if (completionKind === "minigame-ready") lines = audienceWarmupMinigameRules(state.audienceWarmup.minigame);
    const line = lines[stepIndex];
    const text = typeof line === "string" ? line : line?.text;
    const silentStep = line?.kind === "silent";
    if (!text && !silentStep) {
      if (completionKind) armAudienceWarmupAdvance(completionKind, {}, 0, "CONCLUIR ETAPA");
      return;
    }
    const source = sourcePrefix === "audience-warmup-minigame"
      ? sourcePrefix
      : `${sourcePrefix}:${line?.id || stepIndex + 1}`;
    const durationSeconds = Math.max(0, Number(line?.durationSeconds) || 0);
    const holdMs = Math.max(0, Number(line?.holdMs) || 0);
    let message = null;
    if (silentStep) {
      publishAudienceWarmupSilentStep(line, source);
    } else {
      message = publishAudienceWarmupSystemText(text, "transition", source, {
        effect: line?.effect,
        durationSeconds
      });
    }
    const readingMs = silentStep
      ? Math.max(AUDIENCE_WARMUP_MINIGAME_STEP_DURATION_MS, holdMs)
      : Math.max(
        AUDIENCE_WARMUP_MINIGAME_STEP_DURATION_MS,
        robotMessageReadingMs(text, state.robotSound) + 650,
        durationSeconds > 0 ? Date.parse(state.audienceWarmup.actionTimer.endsAt) - Date.now() : 0
      );
    if (line?.requiresOperatorChoice) {
      const now = new Date().toISOString();
      state.audienceWarmup = {
        ...state.audienceWarmup,
        pendingAdvance: null,
        awaitingOperator: false,
        startChoice: {
          status: "presenting",
          selectedId: null,
          messageId: message.id,
          readyAt: new Date(Date.now() + readingMs).toISOString(),
          updatedAt: now
        },
        updatedAt: now
      };
      emitAudienceWarmup();
      scheduleAudienceWarmupStartChoiceReady();
      return;
    }
    if (stepIndex + 1 < lines.length) {
      armAudienceWarmupAdvance(
        "system-sequence",
        { lines, completionKind, stepIndex: stepIndex + 1, sourcePrefix },
        readingMs,
        `FALA ${stepIndex + 2}/${lines.length}`,
        { lockUntilDue: !silentStep || durationSeconds > 0 || Boolean(line?.lockUntilDue) }
      );
    } else if (completionKind) {
      const automaticStart = sourcePrefix === "audience-warmup-agreements" && completionKind === "questions-start";
      armAudienceWarmupAdvance(completionKind, { automaticStart }, readingMs, "CONCLUIR ETAPA", {
        lockUntilDue: !silentStep || durationSeconds > 0 || Boolean(line?.lockUntilDue)
      });
    }
  }

  function completeAudienceWarmupTimedAction() {
    if (state.audienceWarmup.sequence?.completionKind === "first-provocation") {
      state.audienceWarmup = {
        ...state.audienceWarmup,
        actionTimer: null,
        updatedAt: new Date().toISOString()
      };
      publishAudienceWarmupSystemSequence(
        [AUDIENCE_WARMUP_REQUIRED_ACKNOWLEDGEMENT],
        "first-provocation"
      );
      return;
    }
    state.audienceWarmup = {
      ...state.audienceWarmup,
      active: false,
      awaitingOperator: false,
      actionTimer: {
        ...state.audienceWarmup.actionTimer,
        status: "complete",
        remainingSeconds: 0,
        endsAt: null
      },
      updatedAt: new Date().toISOString()
    };
    emitAudienceWarmup();
  }

  function prepareRequiredAudienceWarmupTimer(messageId) {
    const timer = state.audienceWarmup.actionTimer;
    if (timer?.status !== "awaiting_message" || timer.messageId !== messageId) return false;
    clearAudienceWarmupTimer();
    state.audienceWarmup = {
      ...state.audienceWarmup,
      actionTimer: {
        ...timer,
        status: "awaiting_start"
      },
      updatedAt: new Date().toISOString()
    };
    const manualMode = state.audienceWarmup.manualMode;
    armAudienceWarmupAdvance(
      "required-action-start",
      { messageId },
      manualMode ? 0 : AUDIENCE_WARMUP_REQUIRED_TIMER_DELAY_MS,
      "INICIAR TIMER DA AÇÃO",
      { lockUntilDue: !manualMode }
    );
    return true;
  }

  function startAudienceWarmupBriefing({ includeResultsComment = false } = {}) {
    state.audienceWarmup = {
      ...state.audienceWarmup,
      phase: "briefing",
      minigame: {
        ...state.audienceWarmup.minigame,
        status: "briefing",
        updatedAt: new Date().toISOString()
      },
      updatedAt: new Date().toISOString()
    };
    const lines = includeResultsComment
      ? [AUDIENCE_WARMUP_QUESTIONS_RESULT_COMMENT, ...AUDIENCE_WARMUP_MINIGAME_INTRO]
      : AUDIENCE_WARMUP_MINIGAME_INTRO;
    if (state.audienceWarmup.manualMode) {
      armAudienceWarmupAdvance(
        "system-sequence",
        { lines, completionKind: "minigame-ready-for-draw", stepIndex: 0 },
        0,
        `FALA 1/${lines.length}`
      );
    } else {
      publishAudienceWarmupSystemSequence(lines, "minigame-ready-for-draw");
    }
  }

  function startHumanVerificationIntro() {
    clearPlayUnlockTimers();
    if (
      state.sceneZero.unlock.status !== PLAY_UNLOCK_STATES.SOUND_CHECK
      || state.sceneZero.unlock.soundCheck?.phase !== "confirmed"
    ) return false;
    state.sceneZero.unlock = beginPlayUnlockHumanVerification(state.sceneZero.unlock);
    appendSceneZeroAction("human-verification-title", PLAY_UNLOCK_CONFIG.questionsIntroduction);
    addMessage("assistant", PLAY_UNLOCK_CONFIG.questionsIntroduction, "audience-warmup-introduction");
    emitPlayUnlock("play-unlock-human-verification");
    armAudienceWarmupAdvance(
      "system-sequence",
      {
        lines: AUDIENCE_WARMUP_AGREEMENTS,
        completionKind: "questions-start",
        stepIndex: 0,
        sourcePrefix: "audience-warmup-agreements"
      },
      audienceSoundCheckReadingDelay(PLAY_UNLOCK_CONFIG.questionsIntroduction, PLAY_UNLOCK_CONFIG.verificationTitleDurationMs),
      "INICIAR COMBINADOS"
    );
    return true;
  }

  function startAudienceSoundCheck() {
    clearPlayUnlockTimers();
    if (state.sceneZero.unlock.status !== PLAY_UNLOCK_STATES.BOOT_FAILED || !state.sceneZero.unlock.bootComplete) return false;
    const handoffRemainingMs = Date.parse(state.sceneZero.unlock.handoffUntil || "") - Date.now();
    if (handoffRemainingMs > 0) {
      playUnlockTimer = setTimeout(startAudienceSoundCheck, handoffRemainingMs);
      return true;
    }
    state.sceneZero.unlock = beginPlayUnlockSoundCheck(state.sceneZero.unlock);
    appendSceneZeroAction("audience-sound-check", PLAY_UNLOCK_CONFIG.soundCheck.greeting);
    addMessage("assistant", PLAY_UNLOCK_CONFIG.soundCheck.greeting, "audience-sound-check");
    emitPlayUnlock("play-unlock-sound-check-greeting");
    armAudienceWarmupAdvance(
      "sound-check-listen",
      {},
      audienceSoundCheckReadingDelay(PLAY_UNLOCK_CONFIG.soundCheck.greeting, PLAY_UNLOCK_CONFIG.soundCheck.greetingDurationMs),
      "ATIVAR MEDIDOR"
    );
    return true;
  }

  function finishAudienceSoundCheck({ source = "operator", detectedLevel = null } = {}) {
    const completed = completePlayUnlockSoundCheck(state.sceneZero.unlock, { source, detectedLevel });
    if (!completed.applied) return completed;
    clearPlayUnlockTimers();
    state.sceneZero.unlock = completed.state;
    appendSceneZeroAction("audience-sound-check-complete", `${source} / ${completed.state.soundCheck.comment}`);
    addMessage("assistant", completed.state.soundCheck.comment, "audience-sound-check");
    emitPlayUnlock("play-unlock-sound-check-complete");
    armAudienceWarmupAdvance(
      "human-verification",
      {},
      audienceSoundCheckReadingDelay(completed.state.soundCheck.comment, PLAY_UNLOCK_CONFIG.soundCheck.confirmationDurationMs),
      "VERIFICAÇÃO HUMANA"
    );
    return completed;
  }

  function recordAudienceWarmupSequence(sequence, { source = "operator" } = {}) {
    const result = recordPlayUnlockAudienceAction(state.sceneZero.unlock, {
      label: sequence.steps?.[0]?.text || sequence.label,
      progressId: sequence.progressId,
      progressValue: sequence.progressValue,
      repeatableProgress: sequence.repeatableProgress,
      feedbackOverride: sequence.feedbackOverride,
      externalInput: { source, type: "audience-warmup-question", sequenceId: sequence.id, automaticDetection: true }
    });
    if (!result.applied) return result;
    state.sceneZero.unlock = result.state;
    appendSceneZeroAction("play-unlock-warmup", `${sequence.progressId} / +${PLAY_UNLOCK_CONFIG.questionProgressValue}% automáticos`);
    emitPlayUnlock("play-unlock-warming");
    return result;
  }

  function scoreAudienceWarmupQuestion(sequence) {
    const result = adjustPlayUnlockProgress(state.sceneZero.unlock, PLAY_UNLOCK_CONFIG.questionProgressValue, {
      label: sequence.steps?.[0]?.text || sequence.label || "pergunta do aquecimento",
      evaluationId: sequence.progressId,
      repeatableProgress: false,
      allowWithoutAction: true,
      source: "audience-warmup-question"
    });
    if (!result.applied) return result;
    state.sceneZero.unlock = result.state;
    appendSceneZeroAction(
      "play-unlock-progress",
      `+${PLAY_UNLOCK_CONFIG.questionProgressValue}% / ${state.sceneZero.unlock.progress}%`
    );
    emitPlayUnlock("play-unlock-progress");
    return result;
  }

  function queuePlayUnlockProgress(delta, options = {}) {
    const prepared = preparePlayUnlockProgress(state.sceneZero.unlock, delta, options);
    if (!prepared.applied) return prepared;
    state.sceneZero.unlock = prepared.state;
    appendSceneZeroAction("play-unlock-feedback", state.sceneZero.unlock.technicalFeedback);
    emitPlayUnlock("play-unlock-feedback");
    if (playUnlockTimer) clearTimeout(playUnlockTimer);
    playUnlockTimer = setTimeout(() => {
      playUnlockTimer = null;
      const committed = commitPlayUnlockProgress(state.sceneZero.unlock);
      if (!committed.applied) return;
      state.sceneZero.unlock = committed.state;
      appendSceneZeroAction("play-unlock-progress", `${delta > 0 ? "+" : ""}${delta}% / ${state.sceneZero.unlock.progress}%`);
      emitPlayUnlock("play-unlock-progress");
    }, PLAY_UNLOCK_CONFIG.feedbackLeadMs);
    return prepared;
  }

  function animatePlayUnlockProgress(source = "operator-complete") {
    clearPlayUnlockTimers();
    const finalSuitcase = source === "suitcases-finished";
    const targetProgress = finalSuitcase ? 100 : PLAY_UNLOCK_CONFIG.preFinalProgressLimit;
    const showCompletedBarThenSequence = () => {
      if (!finalSuitcase) {
        emitPlayUnlock("play-unlock-animation");
        return;
      }
      emitPlayUnlock("play-unlock-animation");
      playUnlockTimer = setTimeout(
        () => schedulePlayUnlockSequence(source),
        PLAY_UNLOCK_CONFIG.tutorialCompleteLeadMs
      );
    };
    const from = Number(state.sceneZero.unlock.progress || 0);
    if (from >= targetProgress) {
      showCompletedBarThenSequence();
      return;
    }
    const startedAt = Date.now();
    state.sceneZero.unlock = {
      ...state.sceneZero.unlock,
      status: PLAY_UNLOCK_STATES.WARMING_AUDIENCE,
      animation: {
        kind: "complete",
        from,
        to: targetProgress,
        durationMs: PLAY_UNLOCK_CONFIG.completeAnimationMs,
        startedAt: new Date(startedAt).toISOString()
      },
      lastProgressAction: source === "suitcases-finished" ? "fim do Jogo das Malas" : "completar barra",
      lastIncreaseAction: source === "suitcases-finished" ? "fim do Jogo das Malas" : "completar barra",
      updatedAt: new Date().toISOString()
    };
    emitPlayUnlock("play-unlock-animation");
    const tickMs = Math.max(50, Math.round(PLAY_UNLOCK_CONFIG.completeAnimationMs / PLAY_UNLOCK_CONFIG.animationFrames));
    playUnlockAnimationTimer = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const ratio = Math.min(1, elapsed / PLAY_UNLOCK_CONFIG.completeAnimationMs);
      const eased = 1 - ((1 - ratio) ** 3);
      state.sceneZero.unlock = {
        ...state.sceneZero.unlock,
        progress: Math.round(from + (targetProgress - from) * eased),
        animation: ratio >= 1 ? null : state.sceneZero.unlock.animation,
        updatedAt: new Date().toISOString()
      };
      if (ratio >= 1) {
        clearInterval(playUnlockAnimationTimer);
        playUnlockAnimationTimer = null;
        showCompletedBarThenSequence();
        return;
      }
      emitPlayUnlock("play-unlock-animation");
    }, tickMs);
  }

  function controlPlayUnlock(action, payload = {}, { source = "operator" } = {}) {
    const microphoneAction = source === "microphone" && ["sound-check-complete", "sound-check-level"].includes(action);
    if (source !== "operator" && !microphoneAction) {
      return { ok: false, error: "PLAY UNLOCK OPERATOR ONLY", state: { ...state.sceneZero.unlock } };
    }
    const current = state.sceneZero.unlock;
    if (microphoneAction && (
      (payload.soundCheckSequence !== undefined && Number(payload.soundCheckSequence) !== Number(current.soundCheck?.sequence))
      || (payload.soundCheckStartedAt !== undefined && payload.soundCheckStartedAt !== current.soundCheck?.startedAt)
    )) {
      return { ok: false, error: "STALE_SOUND_CHECK", state: { ...current } };
    }
    if (microphoneAction && action === "sound-check-complete" && current.soundCheck?.phase !== "listening") {
      return { ok: false, error: "SOUND_CHECK_NOT_LISTENING", state: { ...current } };
    }
    let message = `DESBLOQUEIO ${`${action || ""}`.toUpperCase()}`;

    if (action === "boot") {
      if (current.status !== PLAY_UNLOCK_STATES.STANDBY) return { ok: false, error: "BIOS ALREADY STARTED", state: { ...current } };
      state.sceneZero.unlock = startPlayUnlockBoot(current);
      appendSceneZeroAction("play-unlock-boot", "BOOT");
      emitPlayUnlock("play-unlock-boot");
      schedulePlayUnlockBoot();
      message = "BOOT INICIADO";
    } else if (action === "pause-boot") {
      if (current.status !== PLAY_UNLOCK_STATES.BOOTING) return { ok: false, error: "BIOS NOT BOOTING", state: { ...current } };
      if (playUnlockTimer) clearTimeout(playUnlockTimer);
      playUnlockTimer = null;
      state.sceneZero.unlock = { ...current, bootPaused: true, updatedAt: new Date().toISOString() };
      message = "BIOS PAUSADA";
      emitPlayUnlock("play-unlock-boot-paused");
    } else if (action === "resume-boot") {
      if (current.status !== PLAY_UNLOCK_STATES.BOOTING) return { ok: false, error: "BIOS NOT BOOTING", state: { ...current } };
      state.sceneZero.unlock = { ...current, bootPaused: false, updatedAt: new Date().toISOString() };
      schedulePlayUnlockBoot();
      message = "BIOS RETOMADA";
      emitPlayUnlock("play-unlock-boot-resumed");
    } else if (action === "advance-boot") {
      if (current.status !== PLAY_UNLOCK_STATES.BOOTING) return { ok: false, error: "BIOS NOT BOOTING", state: { ...current } };
      if (playUnlockTimer) clearTimeout(playUnlockTimer);
      playUnlockTimer = null;
      const advanced = advancePlayUnlockBoot(current);
      if (advanced.advanced) {
        state.sceneZero.unlock = advanced.state;
        emitPlayUnlock("play-unlock-boot-step");
        if (!state.sceneZero.unlock.bootPaused) schedulePlayUnlockBoot();
      } else {
        state.sceneZero.unlock = stallPlayUnlockBoot(current);
        emitPlayUnlock("play-unlock-failed");
      }
      message = advanced.advanced ? "BIOS AVANÇADA" : "BIOS AGUARDANDO PLATEIA";
    } else if (action === "rewind-boot") {
      if (![PLAY_UNLOCK_STATES.BOOTING, PLAY_UNLOCK_STATES.BOOT_FAILED].includes(current.status) || current.bootComplete || current.bootStep <= 0) {
        return { ok: false, error: "BIOS HAS NO PREVIOUS STEP", state: { ...current } };
      }
      clearPlayUnlockTimers();
      const bootStep = current.bootStep - 1;
      state.sceneZero.unlock = {
        ...current,
        status: PLAY_UNLOCK_STATES.BOOTING,
        bootStep,
        bootProgress: PLAY_UNLOCK_CONFIG.bootSteps[bootStep].progress,
        bootPaused: true,
        handoffUntil: null,
        technicalFeedback: null,
        technicalFeedbackUntil: null,
        lastProgressAction: `BIOS / ${PLAY_UNLOCK_CONFIG.bootSteps[bootStep].id}`,
        soundSequence: Number(current.soundSequence || 0) + 1,
        updatedAt: new Date().toISOString()
      };
      appendSceneZeroAction("play-unlock-boot-rewind", `BIOS ${state.sceneZero.unlock.bootProgress}%`);
      emitPlayUnlock("play-unlock-boot-rewind");
      message = "BIOS VOLTOU UMA ETAPA · PAUSADA";
    } else if (action === "end-bios" || action === "start-warmup") {
      if (current.status !== PLAY_UNLOCK_STATES.BOOT_FAILED || current.bootComplete) {
        return { ok: false, error: "BIOS NOT WAITING FOR END", state: { ...current } };
      }
      clearPlayUnlockTimers();
      state.sceneZero.unlock = completePlayUnlockBoot(current);
      appendSceneZeroAction("play-unlock-bios-ended", "ENCERRAR BIOS");
      emitPlayUnlock("play-unlock-bios-ending");
      startAudienceSoundCheck();
      message = "BIOS ENCERRADA · PRÓXIMA ETAPA INICIADA";
    } else if (action === "return-to-sound-check") {
      if (!current.bootComplete) {
        return { ok: false, error: "COMPLETE BIOS BEFORE SOUND CHECK", state: { ...current } };
      }
      clearPlayUnlockTimers();
      clearAudienceWarmupTimer();
      state.sceneZero.unlock = restartPlayUnlockSoundCheck(current);
      state.audienceWarmup = freshAudienceWarmup();
      state.publicMessage = null;
      appendSceneZeroAction("play-unlock-return-to-sound-check", "ESCUTA DE DECIBÉIS");
      emitPlayUnlock("play-unlock-return-to-sound-check");
      message = "ESCUTA DE DECIBÉIS RETOMADA";
    } else if (action === "sound-check-level") {
      if (source !== "microphone") {
        return { ok: false, error: "SOUND CHECK LEVEL REQUIRES CONTROLLER MICROPHONE", state: { ...current } };
      }
      const result = updatePlayUnlockSoundCheckLevel(current, {
        level: payload.level,
        holdProgress: payload.holdProgress,
        microphoneStatus: payload.microphoneStatus
      });
      if (!result.applied) return { ok: false, error: result.reason, state: { ...current } };
      state.sceneZero.unlock = result.state;
      emitPlayUnlock("play-unlock-sound-check-level");
      message = "NÍVEL SONORO ATUALIZADO";
    } else if (action === "sound-check-complete" || action === "sound-check-skip") {
      if (source !== "operator" && source !== "microphone") {
        return { ok: false, error: "SOUND CHECK SOURCE NOT ALLOWED", state: { ...current } };
      }
      const result = finishAudienceSoundCheck({
        source: action === "sound-check-skip" ? "operator-skip" : source,
        detectedLevel: payload.detectedLevel
      });
      if (!result.applied) return { ok: false, error: result.reason, state: { ...current } };
      message = source === "microphone"
        ? "SINAL DE VIDA DETECTADO"
        : action === "sound-check-skip"
          ? "ETAPA SONORA PULADA PELO OPERADOR"
          : "ETAPA SONORA CONCLUÍDA PELO OPERADOR";
    } else if (action === "increment" || action === "decrement") {
      const direction = action === "increment" ? 1 : -1;
      const configuredValue = Number(current.externalInput?.progressValue);
      const amount = Math.max(1, Math.round(Number(payload.amount) || configuredValue || PLAY_UNLOCK_CONFIG.manualProgressStep));
      const result = queuePlayUnlockProgress(direction * amount, {
        label: payload.label || current.externalInput?.progressId || (direction > 0 ? "ação aumentou o carregamento" : "ação diminuiu o carregamento"),
        feedbackOverride: payload.feedbackOverride || current.externalInput?.feedbackOverride,
        source: "human-verification"
      });
      if (!result.applied) return { ok: false, error: result.reason, state: { ...current } };
      message = `FEEDBACK ENVIADO · CARREGAMENTO ${direction > 0 ? "+" : "-"}${amount}%`;
    } else if (action === "increase-participation" || action === "decrease-participation") {
      const direction = action === "increase-participation" ? 1 : -1;
      const amount = Math.max(1, Math.round(Number(payload.amount) || PLAY_UNLOCK_CONFIG.manualProgressStep));
      const result = queuePlayUnlockProgress(direction * amount, {
        label: payload.label || "ajuste manual de participação",
        evaluationId: `manual-${Date.now()}`,
        repeatableProgress: true,
        allowWithoutAction: true,
        source: "operator-participation"
      });
      if (!result.applied) return { ok: false, error: result.reason, state: { ...current } };
      message = `PARTICIPAÇÃO ${direction > 0 ? "+" : "-"}${amount}%`;
    } else if (action === "set-progress") {
      if (![PLAY_UNLOCK_STATES.WAITING_FOR_AUDIENCE, PLAY_UNLOCK_STATES.WARMING_AUDIENCE].includes(current.status)) {
        return { ok: false, error: "HUMAN VERIFICATION NOT READY", state: { ...current } };
      }
      clearPlayUnlockTimers();
      const progress = Math.max(0, Math.min(PLAY_UNLOCK_CONFIG.preFinalProgressLimit, Math.round(Number(payload.progress) || 0)));
      state.sceneZero.unlock = {
        ...current,
        status: PLAY_UNLOCK_STATES.WARMING_AUDIENCE,
        progress,
        pendingProgress: null,
        lastProgressAction: "progresso definido pelo operador",
        lastIncreaseAction: progress > current.progress ? "progresso definido pelo operador" : current.lastIncreaseAction,
        updatedAt: new Date().toISOString()
      };
      emitPlayUnlock("play-unlock-progress-set");
      message = `PROGRESSO DEFINIDO: ${progress}%`;
    } else if (action === "complete") {
      if (![PLAY_UNLOCK_STATES.WAITING_FOR_AUDIENCE, PLAY_UNLOCK_STATES.WARMING_AUDIENCE].includes(current.status)) {
        return { ok: false, error: "HUMAN VERIFICATION NOT READY", state: { ...current } };
      }
      animatePlayUnlockProgress("operator-complete");
      message = `BARRA PREPARADA ATÉ ${PLAY_UNLOCK_CONFIG.preFinalProgressLimit}%`;
    } else if (action === "unlock-now") {
      if (![PLAY_UNLOCK_STATES.WAITING_FOR_AUDIENCE, PLAY_UNLOCK_STATES.WARMING_AUDIENCE].includes(current.status)) {
        return { ok: false, error: "HUMAN VERIFICATION NOT READY", state: { ...current } };
      }
      const suitcaseGame = ensureSceneZeroSuitcaseGame();
      if (suitcaseGame.status !== "finished") {
        return { ok: false, error: "UNLOCK REQUIRES LAST SUITCASE", state: { ...current } };
      }
      animatePlayUnlockProgress("suitcases-finished");
      message = "DESBLOQUEIO FINAL RETOMADO";
    } else if (action === "toggle-sound") {
      state.sceneZero.unlock = { ...current, soundEnabled: Boolean(payload.enabled), updatedAt: new Date().toISOString() };
      emitPlayUnlock("play-unlock-sound");
      message = `ÁUDIO DA BIOS ${payload.enabled ? "LIGADO" : "DESLIGADO"}`;
    } else if (action === "reset") {
      clearPlayUnlockTimers();
      clearAudienceWarmupTimer();
      const soundEnabled = current.soundEnabled;
      state.sceneZero.unlock = createInitialPlayUnlockState();
      state.sceneZero.unlock.soundEnabled = soundEnabled;
      state.audienceWarmup = freshAudienceWarmup();
      const suitcaseGame = ensureSceneZeroSuitcaseGame();
      suitcaseGame.status = suitcaseGame.currentSuitcase ? "active" : "idle";
      suitcaseGame.endedAt = null;
      appendSceneZeroAction("play-unlock-reset");
      emitPlayUnlock("play-unlock-reset");
      message = "DESBLOQUEIO EM STANDBY";
    } else {
      return { ok: false, error: "PLAY UNLOCK ACTION UNKNOWN", state: { ...current } };
    }

    return { ok: true, message, state: { ...state.sceneZero.unlock } };
  }

  function publishAudienceWarmupStep(stepIndex, { repeated = false } = {}) {
    const sequence = state.audienceWarmup.sequence;
    const step = sequence?.steps?.[stepIndex];
    if (!step) return null;
    clearAudienceWarmupTimer();

    const action = getAudienceWarmupAction(step.action || sequence.action);
    const message = addMessage("assistant", step.text, repeated ? "audience-warmup-repeat" : "audience-warmup");
    const now = new Date().toISOString();
    const nextStep = sequence.steps[stepIndex + 1];
    const durationSeconds = Number(step.durationSeconds ?? (stepIndex === 0 ? sequence.durationSeconds : 0)) || 0;
    const waitForTypingBeforeTimer = Boolean(durationSeconds > 0 && sequence.waitForTypingBeforeTimer);
    const actionTimer = durationSeconds > 0 ? {
      status: waitForTypingBeforeTimer ? "awaiting_message" : "running",
      durationSeconds,
      remainingSeconds: durationSeconds,
      messageId: waitForTypingBeforeTimer ? message.id : null,
      ...(waitForTypingBeforeTimer ? { startedAt: null, countdownStartsAt: null, endsAt: null } : timerStartTiming(durationSeconds, now))
    } : null;
    const countdownMustContinue = Boolean(sequence.requiresCountdown && (
      nextStep?.kind === "count"
      || (step.kind === "count" && nextStep?.kind === "reaction")
    ));
    const shouldAutoAdvance = Boolean(nextStep && !state.audienceWarmup.manualMode && (state.audienceWarmup.automatic || countdownMustContinue));
    const shouldManualAdvance = Boolean(nextStep && state.audienceWarmup.manualMode);
    state.audienceWarmup = {
      ...state.audienceWarmup,
      active: true,
      currentStep: stepIndex,
      publishedPromptIds: stepIndex === 0 && !repeated && sequence.promptId
        ? [...new Set([...publishedWarmupPromptIds(state.audienceWarmup, AUDIENCE_WARMUP_PROMPTS), sequence.promptId])]
        : publishedWarmupPromptIds(state.audienceWarmup, AUDIENCE_WARMUP_PROMPTS),
      pendingAdvance: null,
      reaction: null,
      awaitingOperator: Boolean(nextStep) && !shouldAutoAdvance,
      actionTimer,
      display: {
        messageId: message.id,
        text: step.text,
        action: action.id,
        actionLabel: action.label,
        icon: action.icon,
        kind: step.kind,
        category: sequence.category,
        intensity: sequence.intensity,
        interactionType: sequence.interactionType,
        durationSeconds: durationSeconds || null,
        endsAt: actionTimer?.endsAt || null
      },
      history: [...state.audienceWarmup.history, {
        id: randomUUID(),
        sequenceId: sequence.id,
        promptId: sequence.promptId,
        step: stepIndex,
        text: step.text,
        repeated,
        timestamp: now
      }].slice(-40),
      updatedAt: now
    };

    if (step.kind === "instruction" && !repeated) {
      const recorded = recordAudienceWarmupSequence(sequence);
      if (recorded.applied) scoreAudienceWarmupQuestion(sequence);
    }

    if (shouldAutoAdvance) {
      const delayMs = audienceWarmupAutoAdvanceDelay({
        sequence,
        stepIndex,
        intervalMs: state.audienceWarmup.intervalMs,
        typingIntervalMs: robotTypingIntervalMs(state.robotSound)
      });
      const configuredReadingMs = state.robotSound.typingPauseMs || robotMessageGapMs(state.robotSound)
        ? robotMessageReadingMs(step.text, state.robotSound) + 650 : 0;
      const timerMs = actionTimer?.endsAt ? Date.parse(actionTimer.endsAt) - Date.now() : 0;
      armAudienceWarmupAdvance("question-step", { stepIndex: stepIndex + 1 }, Math.max(delayMs, configuredReadingMs, timerMs), `PASSO ${stepIndex + 2}/${sequence.steps.length}`);
    } else if (shouldManualAdvance) {
      const timerMs = actionTimer?.endsAt ? Date.parse(actionTimer.endsAt) - Date.now() : 0;
      const readingMs = Math.max(650, robotMessageReadingMs(step.text, state.robotSound) + 650, timerMs);
      armAudienceWarmupAdvance(
        "question-step",
        { stepIndex: stepIndex + 1 },
        readingMs,
        `PASSO ${stepIndex + 2}/${sequence.steps.length}`,
        { lockUntilDue: true }
      );
    } else if (nextStep && durationSeconds > 0) {
      clearAudienceWarmupTimer();
      audienceWarmupTimer = setTimeout(() => {
        state.audienceWarmup = {
          ...state.audienceWarmup,
          actionTimer: { ...state.audienceWarmup.actionTimer, status: "complete", remainingSeconds: 0, endsAt: null },
          updatedAt: new Date().toISOString()
        };
        emitAudienceWarmup();
      }, Date.parse(actionTimer.endsAt) - Date.now());
    } else if (waitForTypingBeforeTimer) {
      audienceWarmupTimer = setTimeout(() => {
        audienceWarmupTimer = null;
        prepareRequiredAudienceWarmupTimer(message.id);
      }, audienceSoundCheckReadingDelay(step.text));
    } else if (!nextStep && durationSeconds > 0) {
      clearAudienceWarmupTimer();
      audienceWarmupTimer = setTimeout(() => {
        completeAudienceWarmupTimedAction();
      }, Date.parse(actionTimer.endsAt) - Date.now());
    } else if (!nextStep) {
      state.audienceWarmup.active = false;
      state.audienceWarmup.awaitingOperator = false;
    }
    return message;
  }

  function createLibraryAudienceWarmupSequence(prompt) {
    return createAudienceWarmupSequence({
      text: prompt.text,
      action: prompt.action,
      countdown: prompt.countdown,
      promptId: prompt.id,
      category: prompt.category,
      intensity: prompt.intensity,
      interactionType: prompt.interactionType,
      tags: prompt.tags,
      durationSeconds: prompt.durationSeconds,
      progressValue: prompt.progressValue,
      repeatableProgress: prompt.repeatableProgress,
      feedbackOverride: prompt.feedbackOverride,
      steps: prompt.steps,
      reaction: prompt.reaction
    });
  }

  function currentAffairsDue(current) {
    const publishedIds = publishedWarmupPromptIds(current, AUDIENCE_WARMUP_PROMPTS);
    return publishedIds.length >= AUDIENCE_WARMUP_CURRENT_AFFAIRS_SLOT - 1
      && !publishedIds.some((promptId) => promptId.startsWith("atualidades-"));
  }

  function findAudienceWarmupPrompt(promptId, current = state.audienceWarmup) {
    return AUDIENCE_WARMUP_PROMPTS.find((prompt) => prompt.id === promptId)
      || audienceWarmupCurrentAffairsStore.snapshot().prompts.find((prompt) => prompt.id === promptId)
      || (current.previewPrompt?.id === promptId ? current.previewPrompt : null)
      || (current.sequence?.promptId === promptId ? {
        ...current.sequence, id: promptId, text: current.sequence.steps?.[0]?.text, reaction: false
      } : null);
  }

  function drawAudienceWarmupSelection(current, { selectedAction = null, intensity = null } = {}, now = new Date().toISOString()) {
    const action = selectedAction ? getAudienceWarmupAction(selectedAction).id : null;
    const validIntensities = ["play", "personal", "exposed", "provocative", "social_pressure"];
    const safeIntensity = validIntensities.includes(intensity) ? intensity : "play";
    const newsSlot = currentAffairsDue(current);
    const prompt = chooseAudienceWarmupPrompt({
      action: newsSlot ? null : action,
      intensity: newsSlot ? null : safeIntensity,
      prompts: newsSlot ? audienceWarmupCurrentAffairsStore.snapshot().prompts : AUDIENCE_WARMUP_PROMPTS,
      excludeId: current.previewPromptId,
      recentPromptIds: current.recentPromptIds
    });
    clearAudienceWarmupTimer();
    state.audienceWarmup = {
      ...current,
      active: false,
      selectedAction: prompt.action,
      intensity: prompt.intensity,
      preview: prompt.text,
      previewPromptId: prompt.id,
      previewPrompt: prompt,
      actionTimer: null,
      recentPromptIds: [...(current.recentPromptIds || []), prompt.id],
      updatedAt: now
    };
    return prompt;
  }

  function publishSelectedAudienceWarmupPrompt(prompt) {
    if (currentAffairsDue(state.audienceWarmup) && prompt.category !== "atualidades") {
      prompt = drawAudienceWarmupSelection(state.audienceWarmup);
    }
    const current = state.audienceWarmup;
    const sequence = createLibraryAudienceWarmupSequence(prompt);
    state.audienceWarmup = {
      ...current,
      active: true,
      sequence,
      currentStep: -1,
      awaitingOperator: !current.automatic,
      currentResponse: null,
      updatedAt: new Date().toISOString()
    };
    publishAudienceWarmupStep(0);
    return prompt;
  }

  function presentAudienceWarmupMinigameRules() {
    const minigame = state.audienceWarmup.minigame;
    const game = getAudienceWarmupMinigame(minigame.selectedId);
    if (!game || minigame.status !== "selected") return;
    const rules = audienceWarmupMinigameRules(minigame);
    state.audienceWarmup = {
      ...state.audienceWarmup,
      minigame: { ...minigame, status: "instructions", updatedAt: new Date().toISOString() },
      updatedAt: new Date().toISOString()
    };
    publishAudienceWarmupSystemSequence(rules, "minigame-ready");
  }

  function revealAudienceWarmupMinigame(gameId, mode) {
    clearAudienceWarmupTimer();
    const selected = selectAudienceWarmupMinigame(state.audienceWarmup.minigame, gameId, { mode });
    if (!selected.applied) return selected;
    state.audienceWarmup = {
      ...state.audienceWarmup,
      active: true,
      phase: "minigame",
      minigame: selected.state,
      sequence: null,
      currentStep: -1,
      awaitingOperator: false,
      updatedAt: new Date().toISOString()
    };
    emitAudienceWarmup();
    armAudienceWarmupAdvance("minigame-present-rules", {}, AUDIENCE_WARMUP_MINIGAME_REVEAL_DURATION_MS, "APRESENTAR REGRAS");
    return selected;
  }

  function drawAudienceWarmupMinigame() {
    const current = state.audienceWarmup.minigame;
    if (current.status !== "ready_for_draw") {
      return { applied: false, reason: "MINIGAME_DRAW_NOT_AVAILABLE", state: current };
    }
    clearAudienceWarmupTimer();
    const game = AUDIENCE_WARMUP_MINIGAMES[Math.floor(Math.random() * AUDIENCE_WARMUP_MINIGAMES.length)];
    const now = new Date();
    state.audienceWarmup = {
      ...state.audienceWarmup,
      active: true,
      phase: "minigame",
      sequence: null,
      currentStep: -1,
      awaitingOperator: false,
      minigame: {
        ...current,
        status: "drawing",
        selectedId: game.id,
        selectionMode: "random",
        drawStartedAt: now.toISOString(),
        drawEndsAt: new Date(now.getTime() + AUDIENCE_WARMUP_MINIGAME_DRAW_DURATION_MS).toISOString(),
        revealedAt: null,
        round: 0,
        completedAt: null,
        skipped: false,
        updatedAt: now.toISOString()
      },
      updatedAt: now.toISOString()
    };
    emitAudienceWarmup();
    armAudienceWarmupAdvance("minigame-reveal", { gameId: game.id, mode: "random" }, AUDIENCE_WARMUP_MINIGAME_DRAW_DURATION_MS, "REVELAR MINI GAME");
    return { applied: true, game, state: state.audienceWarmup.minigame };
  }

  function scheduleAudienceWarmupMinigameExpiry() {
    clearAudienceWarmupTimer();
    const minigame = state.audienceWarmup.minigame;
    if (minigame.timer?.status !== "running" || !minigame.timer.endsAt) return;
    const delayMs = Math.max(0, Date.parse(minigame.timer.endsAt) - Date.now());
    armAudienceWarmupAdvance("minigame-finish", {}, delayMs, "ENCERRAR MINI GAME");
  }

  function launchRequiredAudienceWarmupQuestion() {
    const current = state.audienceWarmup;
    const prompt = AUDIENCE_WARMUP_PROMPTS.find((candidate) => candidate.id === AUDIENCE_WARMUP_REQUIRED_PROMPT_ID);
    if (!prompt) throw new Error("AUDIENCE_WARMUP_REQUIRED_PROMPT_NOT_FOUND");
    const sequence = {
      ...createLibraryAudienceWarmupSequence(prompt),
      completionKind: "first-provocation",
      waitForTypingBeforeTimer: true
    };
    state.audienceWarmup = {
      ...current,
      active: true,
      phase: "questions",
      selectedAction: prompt.action,
      intensity: prompt.intensity,
      preview: prompt.text,
      previewPromptId: prompt.id,
      previewPrompt: prompt,
      sequence,
      currentStep: -1,
      awaitingOperator: !current.automatic,
      startChoice: {
        ...current.startChoice,
        status: "complete",
        updatedAt: new Date().toISOString()
      },
      recentPromptIds: [...(current.recentPromptIds || []), prompt.id],
      updatedAt: new Date().toISOString()
    };
    publishAudienceWarmupStep(0);
    emitAudienceWarmup();
    return prompt;
  }

  function launchFirstAudienceWarmupProvocation() {
    const prompt = drawAudienceWarmupSelection(
      state.audienceWarmup,
      { intensity: AUDIENCE_WARMUP_FIRST_QUESTION_INTENSITY }
    );
    publishSelectedAudienceWarmupPrompt(prompt);
    return prompt;
  }

  function reactThenDrawAudienceWarmupPrompt(intensity) {
    const current = state.audienceWarmup;
    const response = current.currentResponse;
    if (!response || response.promptId !== current.sequence?.promptId) {
      return { applied: false, reason: "REGISTRE A RESPOSTA DESTA PERGUNTA ANTES DE SORTEAR" };
    }
    armAudienceWarmupAdvance(
      "draw-and-publish",
      { intensity },
      0,
      "SORTEAR E DISPARAR PRÓXIMA PERGUNTA"
    );
    return publishAudienceWarmupReaction(response.kind, response);
  }

  function finishAudienceWarmupMinigame({ skipped = false } = {}) {
    const current = state.audienceWarmup.minigame;
    if (current.status === "completed") return { applied: false, reason: "MINIGAME_ALREADY_COMPLETED", state: current };
    if (!skipped && !getAudienceWarmupMinigame(current.selectedId)) return { applied: false, reason: "MINIGAME_NOT_SELECTED", state: current };
    clearAudienceWarmupTimer();
    const now = new Date().toISOString();
    state.audienceWarmup = {
      ...state.audienceWarmup,
      active: true,
      phase: "transition",
      minigame: {
        ...current,
        status: "completed",
        timer: { ...current.timer, status: "complete", remainingSeconds: 0, endsAt: null },
        completedAt: now,
        skipped,
        updatedAt: now
      },
      updatedAt: now
    };
    if (!skipped) {
      queuePlayUnlockProgress(AUDIENCE_WARMUP_MINIGAME_PROGRESS_VALUE, {
        label: `minigame ${getAudienceWarmupMinigame(current.selectedId)?.name || "em dupla"} concluído`,
        evaluationId: "audience-warmup-minigame",
        repeatableProgress: false,
        allowWithoutAction: true,
        source: "human-verification"
      });
    }
    const resultComment = audienceWarmupMinigameResultComment(current.selectedId, { skipped });
    const transition = skipped
      ? ["MINIGAME IGNORADO.", resultComment, "AQUECIMENTO CONCLUÍDO."]
      : ["FIM.", resultComment, "AQUECIMENTO CONCLUÍDO."];
    if (state.audienceWarmup.manualMode) {
      armAudienceWarmupAdvance(
        "system-sequence",
        { lines: transition, completionKind: "warmup-complete", stepIndex: 0 },
        0,
        `FALA 1/${transition.length}`
      );
    } else {
      publishAudienceWarmupSystemSequence(transition, "warmup-complete");
    }
    return { applied: true, state: state.audienceWarmup.minigame };
  }

  function freshAudienceWarmup() {
    return applyOperatorPreferences({ audienceWarmup: createInitialAudienceWarmupState() }, {
      audienceWarmup: extractOperatorPreferences(state).audienceWarmup
    }).audienceWarmup;
  }

  function controlAudienceWarmup(action, payload = {}, { source = "operator" } = {}) {
    if (source !== "operator") return { ok: false, error: "WARMUP OPERATOR ONLY", state: publicAudienceWarmupSnapshot(state.audienceWarmup) };
    const current = state.audienceWarmup;
    const now = new Date().toISOString();
    let message = `WARMUP ${`${action || ""}`.toUpperCase()}`;
    const requiresBoot = ["configure-and-generate", "generate", "draw", "skip", "surprise", "send", "trigger-preview", "trigger-prompt", "next", "repeat", "add-time", "end-action"].includes(action);
    if (requiresBoot && [
      PLAY_UNLOCK_STATES.STANDBY,
      PLAY_UNLOCK_STATES.BOOTING,
      PLAY_UNLOCK_STATES.BOOT_FAILED,
      PLAY_UNLOCK_STATES.SOUND_CHECK,
      PLAY_UNLOCK_STATES.HUMAN_VERIFICATION
    ].includes(state.sceneZero.unlock.status)) {
      return { ok: false, error: "CONCLUA A BIOS ANTES DE PROJETAR O AQUECIMENTO", state: publicAudienceWarmupSnapshot(current) };
    }
    const questionActions = ["configure-and-generate", "generate", "draw", "skip", "surprise", "send", "trigger-preview", "trigger-prompt", "next", "repeat", "add-time", "end-action"];
    if (questionActions.includes(action) && current.phase !== "questions") {
      return { ok: false, error: "A RODADA DE PERGUNTAS NÃO ESTÁ ATIVA", state: publicAudienceWarmupSnapshot(current) };
    }
    const minigameActions = ["minigame-draw", "minigame-select", "minigame-start", "minigame-pause", "minigame-resume", "minigame-adjust-time", "minigame-restart", "minigame-end", "minigame-skip"];
    if (minigameActions.includes(action) && ![
      PLAY_UNLOCK_STATES.WAITING_FOR_AUDIENCE,
      PLAY_UNLOCK_STATES.WARMING_AUDIENCE
    ].includes(state.sceneZero.unlock.status)) {
      return { ok: false, error: "MINIGAME FORA DA VERIFICAÇÃO HUMANA", state: publicAudienceWarmupSnapshot(current) };
    }
    if (minigameActions.includes(action) && !["briefing", "minigame"].includes(current.phase)) {
      return { ok: false, error: "CONCLUA A RODADA DE PERGUNTAS ANTES DO MINI GAME", state: publicAudienceWarmupSnapshot(current) };
    }

    if (action === "agreements-start-choice") {
      const choice = AUDIENCE_WARMUP_START_CHOICES.find((candidate) => candidate.id === payload.choiceId);
      if (!choice) {
        return { ok: false, error: "ESCOLHA DE INÍCIO INVÁLIDA", state: publicAudienceWarmupSnapshot(current) };
      }
      if (
        state.sceneZero.unlock.status !== PLAY_UNLOCK_STATES.HUMAN_VERIFICATION
        || current.startChoice?.status !== "awaiting"
      ) {
        return { ok: false, error: "ESCOLHA DE INÍCIO NÃO ESTÁ DISPONÍVEL", state: publicAudienceWarmupSnapshot(current) };
      }
      clearAudienceWarmupTimer();
      const choiceAt = new Date().toISOString();
      state.audienceWarmup = {
        ...state.audienceWarmup,
        awaitingOperator: false,
        startChoice: {
          status: "selected",
          selectedId: choice.id,
          messageId: current.startChoice.messageId,
          readyAt: new Date(Date.now() + AUDIENCE_WARMUP_START_CHOICE_CONFIRMATION_MS).toISOString(),
          updatedAt: choiceAt
        },
        updatedAt: choiceAt
      };
      appendSceneZeroAction("audience-warmup-start-choice", choice.id);
      emitAudienceWarmup();
      if (current.manualMode) {
        armAudienceWarmupAdvance(
          "start-choice-comment",
          { selectedId: choice.id, messageId: current.startChoice.messageId },
          AUDIENCE_WARMUP_START_CHOICE_CONFIRMATION_MS,
          "MOSTRAR COMENTÁRIO DA ESCOLHA",
          { lockUntilDue: true }
        );
      } else {
        scheduleAudienceWarmupStartChoiceComment();
      }
      message = `ESCOLHA ${choice.label} CONFIRMADA`;
    } else if (action === "resume-questions") {
      clearAudienceWarmupTimer();
      clearPlayUnlockTimers();
      const promptId = current.sequence?.promptId || current.previewPromptId;
      const existingPrompt = findAudienceWarmupPrompt(promptId, current);
      const freshMinigame = freshAudienceWarmup().minigame;
      state.sceneZero.unlock = {
        ...state.sceneZero.unlock,
        status: PLAY_UNLOCK_STATES.WARMING_AUDIENCE,
        progress: Math.min(PLAY_UNLOCK_CONFIG.preFinalProgressLimit, Number(state.sceneZero.unlock.progress) || 0),
        handoffUntil: null,
        technicalFeedback: null,
        technicalFeedbackUntil: null,
        animation: null,
        pendingProgress: null,
        unlockSequenceIndex: -1,
        unlockSequenceSource: null,
        unlockedAt: null,
        onPlayUnlocked: null,
        updatedAt: now
      };
      state.audienceWarmup = {
        ...current,
        active: false,
        phase: "questions",
        sequence: null,
        currentStep: -1,
        pendingAdvance: null,
        awaitingOperator: false,
        reaction: null,
        currentResponse: null,
        display: null,
        actionTimer: null,
        minigame: freshMinigame,
        updatedAt: now
      };
      const prompt = existingPrompt || drawAudienceWarmupSelection(
        state.audienceWarmup,
        { intensity: current.intensity || AUDIENCE_WARMUP_FIRST_QUESTION_INTENSITY },
        now
      );
      publishSelectedAudienceWarmupPrompt(prompt);
      appendSceneZeroAction("return_to_warmup", prompt.id);
      emitPlayUnlock("play-unlock-return-to-warmup");
      message = `AQUECIMENTO RETOMADO: ${prompt.id}`;
    } else if (action === "set-manual-mode") {
      clearAudienceWarmupTimer();
      const manualMode = Boolean(payload.manualMode);
      state.audienceWarmup = {
        ...current,
        manualMode,
        awaitingOperator: manualMode && Boolean(current.pendingAdvance) && !current.pendingAdvance?.forceAutomatic,
        updatedAt: now
      };
      if (current.pendingAdvance && (!manualMode || current.pendingAdvance.forceAutomatic)) {
        armAudienceWarmupAdvance(
          current.pendingAdvance.kind,
          current.pendingAdvance.payload,
          current.pendingAdvance.lockUntilDue
            ? Math.max(0, Date.parse(current.pendingAdvance.dueAt || "") - Date.now())
            : current.reaction ? 900 : 350,
          current.pendingAdvance.label,
          {
            forceAutomatic: current.pendingAdvance.forceAutomatic,
            lockUntilDue: current.pendingAdvance.lockUntilDue
          }
        );
      } else if (current.startChoice?.status === "presenting") {
        scheduleAudienceWarmupStartChoiceReady();
      } else if (current.startChoice?.status === "selected") {
        if (manualMode) {
          armAudienceWarmupAdvance(
            "start-choice-comment",
            { selectedId: current.startChoice.selectedId, messageId: current.startChoice.messageId },
            Math.max(0, Date.parse(current.startChoice.readyAt || "") - Date.now()),
            "MOSTRAR COMENTÁRIO DA ESCOLHA",
            { lockUntilDue: true }
          );
        } else {
          scheduleAudienceWarmupStartChoiceComment();
        }
      }
      message = `MODO MANUAL ${manualMode ? "ATIVO" : "DESLIGADO"}`;
    } else if (action === "primary-next") {
      if (current.pendingAdvance) {
        const advanced = executeAudienceWarmupAdvance();
        if (!advanced.applied) return { ok: false, error: advanced.reason, state: publicAudienceWarmupSnapshot(state.audienceWarmup) };
        message = `SETA → · ${advanced.kind.replaceAll("-", " ").toUpperCase()}`;
      } else if (current.phase === "questions" && current.sequence?.completionKind === "first-provocation" && current.actionTimer?.status === "running") {
        clearAudienceWarmupTimer();
        completeAudienceWarmupTimedAction();
        message = current.manualMode
          ? "SETA → · AÇÃO CONCLUÍDA · AGUARDANDO PRÓXIMO AVANÇO"
          : "SETA → · AÇÃO CONCLUÍDA · PRÓXIMA PERGUNTA PREPARADA";
      } else if (current.phase === "questions") {
        const reaction = reactThenDrawAudienceWarmupPrompt(AUDIENCE_WARMUP_FIRST_QUESTION_INTENSITY);
        if (!reaction.applied) return { ok: false, error: reaction.reason, state: publicAudienceWarmupSnapshot(state.audienceWarmup) };
        message = `SETA → · REAÇÃO: ${reaction.text} · PRÓXIMO SORTEIO INTENSIDADE 4`;
      } else {
        return { ok: false, error: "NENHUM AVANÇO DISPONÍVEL PARA A SETA →", state: publicAudienceWarmupSnapshot(current) };
      }
    } else if (action === "manual-next") {
      if (!current.manualMode) return { ok: false, error: "MODO MANUAL DESLIGADO", state: publicAudienceWarmupSnapshot(current) };
      const advanced = executeAudienceWarmupAdvance();
      if (!advanced.applied) return { ok: false, error: advanced.reason, state: publicAudienceWarmupSnapshot(state.audienceWarmup) };
      message = `NEXT · ${advanced.kind.replaceAll("-", " ").toUpperCase()}`;
    } else if (action === "questions-complete") {
      if (current.phase !== "questions") return { ok: false, error: "RODADA DE PERGUNTAS NÃO ESTÁ ATIVA", state: publicAudienceWarmupSnapshot(current) };
      clearAudienceWarmupTimer();
      state.audienceWarmup = {
        ...current,
        active: true,
        phase: "transition",
        sequence: null,
        currentStep: -1,
        actionTimer: null,
        pendingAdvance: null,
        awaitingOperator: false,
        reaction: null,
        updatedAt: now
      };
      startAudienceWarmupBriefing({ includeResultsComment: true });
      message = "PERGUNTAS CONCLUÍDAS · MINI GAME EM PREPARAÇÃO";
    } else if (["reaction-none", "reaction-few", "reaction-many", "record-response"].includes(action)) {
      const kind = action === "reaction-many" || payload.kind === "many" ? "many" : "few";
      const promptId = current.sequence?.promptId;
      const prompt = findAudienceWarmupPrompt(promptId, current);
      if (current.phase !== "questions" || !prompt) {
        return { ok: false, error: "NENHUMA PERGUNTA ATIVA PARA REGISTRAR", state: publicAudienceWarmupSnapshot(current) };
      }
      const label = audienceWarmupResponseOptions(prompt.action).find((option) => option.kind === kind)?.label
        || (kind === "many" ? "MUITOS REAGIRAM" : "POUCOS REAGIRAM");
      const response = {
        id: randomUUID(),
        promptId,
        promptText: prompt.text,
        action: prompt.action,
        kind,
        label,
        timestamp: now
      };
      state.audienceWarmup = {
        ...current,
        currentResponse: response,
        responseHistory: [...(current.responseHistory || []).filter((item) => item.promptId !== promptId), response].slice(-40),
        updatedAt: now
      };
      message = `RESPOSTA REGISTRADA: ${label}`;
    } else if (action === "minigame-draw") {
      const result = drawAudienceWarmupMinigame();
      if (!result.applied) return { ok: false, error: result.reason, state: publicAudienceWarmupSnapshot(state.audienceWarmup) };
      message = "SORTEIO DO MINIGAME INICIADO";
    } else if (action === "minigame-select") {
      const result = revealAudienceWarmupMinigame(payload.gameId, "manual");
      if (!result.applied) return { ok: false, error: result.reason, state: publicAudienceWarmupSnapshot(state.audienceWarmup) };
      message = `MINIGAME DEFINIDO: ${result.game.name}`;
    } else if (action === "minigame-set-duration") {
      const game = getAudienceWarmupMinigame(payload.gameId);
      if (!game) return { ok: false, error: "MINIGAME_NOT_FOUND", state: publicAudienceWarmupSnapshot(current) };
      if (game.id === "tapao") return { ok: false, error: "TAPAO_DURATION_FIXED", state: publicAudienceWarmupSnapshot(current) };
      const seconds = clampAudienceWarmupMinigameDuration(payload.seconds);
      state.audienceWarmup = {
        ...current,
        minigame: {
          ...current.minigame,
          durations: { ...current.minigame.durations, [game.id]: seconds },
          updatedAt: now
        },
        updatedAt: now
      };
      const durationVisible = current.minigame.status === "ready"
        || (current.minigame.status === "instructions" && current.pendingAdvance?.kind === "minigame-ready");
      if (current.minigame.selectedId === game.id && durationVisible && current.minigame.durations?.[game.id] !== seconds) {
        state.audienceWarmup.minigame.status = "instructions";
        const rules = audienceWarmupMinigameRules(state.audienceWarmup.minigame);
        publishAudienceWarmupSystemSequence(rules, "minigame-ready", rules.length - 1);
      }
      message = `${game.name}: ${seconds} SEGUNDOS`;
    } else if (action === "minigame-start") {
      const result = beginAudienceWarmupMinigameRound(current.minigame);
      if (!result.applied) return { ok: false, error: result.reason, state: publicAudienceWarmupSnapshot(current) };
      state.audienceWarmup = { ...current, active: true, minigame: result.state, updatedAt: now };
      scheduleAudienceWarmupMinigameExpiry();
      message = "MINIGAME INICIADO";
    } else if (action === "minigame-pause") {
      const result = pauseAudienceWarmupMinigame(current.minigame);
      if (!result.applied) return { ok: false, error: result.reason, state: publicAudienceWarmupSnapshot(current) };
      clearAudienceWarmupTimer();
      state.audienceWarmup = {
        ...current,
        active: true,
        minigame: result.state,
        pendingAdvance: null,
        awaitingOperator: false,
        updatedAt: now
      };
      message = "MINIGAME PAUSADO";
    } else if (action === "minigame-resume") {
      if (current.minigame.status !== "paused") return { ok: false, error: "MINIGAME_NOT_PAUSED", state: publicAudienceWarmupSnapshot(current) };
      const remainingSeconds = Math.max(1, Number(current.minigame.timer.remainingSeconds) || 1);
      state.audienceWarmup = {
        ...current,
        active: true,
        minigame: {
          ...current.minigame,
          status: "running",
          timer: {
            ...current.minigame.timer,
            status: "running",
            remainingSeconds,
            ...timerStartTiming(remainingSeconds, now),
            sequence: Number(current.minigame.timer.sequence || 0) + 1
          },
          updatedAt: now
        },
        updatedAt: now
      };
      scheduleAudienceWarmupMinigameExpiry();
      message = "MINIGAME CONTINUADO";
    } else if (action === "minigame-adjust-time") {
      if (!["running", "paused"].includes(current.minigame.status)) return { ok: false, error: "MINIGAME_TIMER_NOT_ACTIVE", state: publicAudienceWarmupSnapshot(current) };
      const remaining = audienceWarmupTimerRemaining(current.minigame.timer) + Math.round(Number(payload.deltaSeconds) || 0);
      const remainingSeconds = Math.max(1, Math.min(300, remaining));
      const running = current.minigame.status === "running";
      state.audienceWarmup = {
        ...current,
        minigame: {
          ...current.minigame,
          timer: {
            ...current.minigame.timer,
            remainingSeconds,
            endsAt: running ? new Date(Math.max(Date.now(), Date.parse(current.minigame.timer.countdownStartsAt) || 0) + remainingSeconds * 1000).toISOString() : null,
            sequence: Number(current.minigame.timer.sequence || 0) + 1
          },
          updatedAt: now
        },
        updatedAt: now
      };
      if (running) scheduleAudienceWarmupMinigameExpiry();
      message = `TEMPO ${Number(payload.deltaSeconds) >= 0 ? "+" : ""}${Math.round(Number(payload.deltaSeconds) || 0)}s`;
    } else if (action === "minigame-restart") {
      const game = getAudienceWarmupMinigame(current.minigame.selectedId);
      if (!game || current.minigame.status === "completed") return { ok: false, error: "MINIGAME_RESTART_NOT_AVAILABLE", state: publicAudienceWarmupSnapshot(current) };
      clearAudienceWarmupTimer();
      state.audienceWarmup = {
        ...current,
        active: false,
        minigame: {
          ...current.minigame,
          status: "ready",
          round: 1,
          timer: { ...current.minigame.timer, status: "idle", phase: null, durationSeconds: 0, remainingSeconds: 0, endsAt: null, sequence: Number(current.minigame.timer.sequence || 0) + 1 },
          updatedAt: now
        },
        updatedAt: now
      };
      publishAudienceWarmupSystemText("JOGO REINICIADO.");
      message = "MINIGAME REINICIADO";
    } else if (action === "minigame-end") {
      const result = finishAudienceWarmupMinigame();
      if (!result.applied) return { ok: false, error: result.reason, state: publicAudienceWarmupSnapshot(current) };
      message = "MINIGAME ENCERRADO";
    } else if (action === "minigame-skip") {
      if (!["briefing", "minigame"].includes(current.phase) || current.minigame.status === "completed") return { ok: false, error: "MINIGAME_NOT_AVAILABLE", state: publicAudienceWarmupSnapshot(current) };
      finishAudienceWarmupMinigame({ skipped: true });
      message = "MINIGAME PULADO";
    } else if (action === "select-action") {
      const selectedAction = getAudienceWarmupAction(payload.selectedAction).id;
      state.audienceWarmup = { ...current, selectedAction, preview: "", previewPromptId: null, updatedAt: now };
      message = `AÇÃO: ${getAudienceWarmupAction(selectedAction).label}`;
    } else if (action === "set-intensity") {
      const intensity = ["play", "personal", "exposed", "provocative", "social_pressure"].includes(payload.intensity) ? payload.intensity : "play";
      state.audienceWarmup = { ...current, intensity, preview: "", previewPromptId: null, updatedAt: now };
      message = `INTENSIDADE: ${intensity.toUpperCase()}`;
    } else if (action === "configure-and-generate") {
      const prompt = drawAudienceWarmupSelection(current, {
        selectedAction: payload.selectedAction,
        intensity: payload.intensity
      }, now);
      message = `SORTEADO: ${prompt.id}`;
    } else if (["generate", "draw"].includes(action)) {
      const prompt = drawAudienceWarmupSelection(current, {
        selectedAction: current.selectedAction,
        intensity: current.intensity
      }, now);
      message = `SORTEADO: ${prompt.id}`;
    } else if (action === "skip") {
      const prompt = drawAudienceWarmupSelection(current, { intensity: current.intensity }, now);
      message = `PULADO · PRÓXIMO SORTEIO: ${prompt.id}`;
    } else if (action === "surprise") {
      const reaction = reactThenDrawAudienceWarmupPrompt(current.intensity);
      if (!reaction.applied) return { ok: false, error: reaction.reason, state: publicAudienceWarmupSnapshot(state.audienceWarmup) };
      message = `REAÇÃO: ${reaction.text} · PRÓXIMO SORTEIO ENCADEADO`;
    } else if (action === "set-automatic") {
      clearAudienceWarmupTimer();
      state.audienceWarmup = { ...current, automatic: Boolean(payload.automatic), awaitingOperator: current.active ? !payload.automatic : false, updatedAt: now };
      message = `AVANÇO AUTOMÁTICO ${payload.automatic ? "LIGADO" : "DESLIGADO"}`;
    } else if (action === "set-interval") {
      state.audienceWarmup = { ...current, intervalMs: clampAudienceWarmupInterval(payload.intervalMs), updatedAt: now };
      message = `INTERVALO: ${(state.audienceWarmup.intervalMs / 1000).toFixed(1)}s`;
    } else if (action === "send") {
      const text = `${payload.text || current.preview || ""}`.trim().slice(0, 500);
      if (!text) return { ok: false, error: "WARMUP TEXT REQUIRED", state: publicAudienceWarmupSnapshot(current) };
      const prompt = [...AUDIENCE_WARMUP_PROMPTS, ...audienceWarmupCurrentAffairsStore.snapshot().prompts, current.previewPrompt].find((candidate) => candidate?.text === text);
      if (!prompt) return { ok: false, error: "WARMUP LIBRARY TEXT REQUIRED", state: publicAudienceWarmupSnapshot(current) };
      clearAudienceWarmupTimer();
      state.audienceWarmup = { ...current, selectedAction: prompt.action, intensity: prompt.intensity, preview: prompt.text, previewPromptId: prompt.id, previewPrompt: prompt, recentPromptIds: [...(current.recentPromptIds || []), prompt.id], updatedAt: now };
      publishSelectedAudienceWarmupPrompt(prompt);
      message = "TEXTO EXATO DA BIBLIOTECA DISPARADO";
    } else if (["trigger-preview", "trigger-prompt"].includes(action)) {
      const promptId = action === "trigger-preview" ? current.previewPromptId : payload.promptId;
      let prompt = findAudienceWarmupPrompt(promptId, current);
      if (!prompt) return { ok: false, error: "WARMUP PROMPT NOT FOUND", state: publicAudienceWarmupSnapshot(current) };
      if (currentAffairsDue(current) && prompt.category !== "atualidades") prompt = drawAudienceWarmupSelection(current);
      const wasScored = state.sceneZero.unlock.scoredActionIds?.includes(prompt.id);
      clearAudienceWarmupTimer();
      const sequence = createLibraryAudienceWarmupSequence(prompt);
      state.audienceWarmup = {
        ...state.audienceWarmup,
        active: true,
        selectedAction: prompt.action,
        intensity: prompt.intensity,
        preview: prompt.text,
        previewPromptId: prompt.id,
        previewPrompt: prompt,
        sequence,
        currentStep: -1,
        awaitingOperator: !current.automatic,
        recentPromptIds: current.recentPromptIds?.at(-1) === prompt.id
          ? current.recentPromptIds
          : [...(current.recentPromptIds || []), prompt.id],
        updatedAt: now
      };
      publishAudienceWarmupStep(0);
      message = wasScored
        ? "AÇÃO DISPARADA · PROGRESSO JÁ CONTABILIZADO"
        : `AÇÃO DISPARADA · +${PLAY_UNLOCK_CONFIG.questionProgressValue}% AUTOMÁTICOS`;
    } else if (action === "next") {
      const nextStep = current.currentStep + 1;
      if (!current.sequence?.steps?.[nextStep]) return { ok: false, error: "WARMUP NO NEXT STEP", state: publicAudienceWarmupSnapshot(current) };
      publishAudienceWarmupStep(nextStep);
      message = `PASSO ${nextStep + 1} ENVIADO`;
    } else if (action === "repeat") {
      if (!current.sequence?.steps?.[current.currentStep]) return { ok: false, error: "WARMUP NOTHING TO REPEAT", state: publicAudienceWarmupSnapshot(current) };
      publishAudienceWarmupStep(current.currentStep, { repeated: true });
      message = "PASSO REPETIDO";
    } else if (action === "add-time") {
      if (!current.actionTimer?.endsAt) return { ok: false, error: "WARMUP TIMER NOT RUNNING", state: publicAudienceWarmupSnapshot(current) };
      const addedSeconds = Math.max(1, Math.min(30, Math.round(Number(payload.seconds) || 5)));
      const durationSeconds = audienceWarmupTimerRemaining(current.actionTimer) + addedSeconds;
      const endsAt = new Date(Math.max(Date.now(), Date.parse(current.actionTimer.countdownStartsAt) || 0) + durationSeconds * 1000).toISOString();
      clearAudienceWarmupTimer();
      state.audienceWarmup = {
        ...current,
        active: true,
        actionTimer: { ...current.actionTimer, status: "running", durationSeconds, remainingSeconds: durationSeconds, endsAt },
        display: { ...current.display, durationSeconds, endsAt },
        updatedAt: now
      };
      audienceWarmupTimer = setTimeout(() => {
        completeAudienceWarmupTimedAction();
      }, Date.parse(endsAt) - Date.now());
      message = `AÇÃO +${addedSeconds}s`;
    } else if (["end-action", "cancel"].includes(action)) {
      clearAudienceWarmupTimer();
      state.audienceWarmup = { ...current, active: false, awaitingOperator: false, actionTimer: null, updatedAt: now };
      message = action === "end-action" ? "AÇÃO ENCERRADA" : "SEQUÊNCIA CANCELADA";
    } else if (action === "clear") {
      clearAudienceWarmupTimer();
      state.publicMessage = null;
      state.audienceWarmup = { ...current, active: false, sequence: null, currentStep: -1, awaitingOperator: false, display: null, actionTimer: null, updatedAt: now };
      message = "TELA PÚBLICA LIMPA — HISTÓRICO PRESERVADO";
    } else {
      return { ok: false, error: "WARMUP ACTION UNKNOWN", state: publicAudienceWarmupSnapshot(current) };
    }

    emit({ type: "audience-warmup", audienceWarmup: publicAudienceWarmupSnapshot(state.audienceWarmup) });
    return { ok: true, message, state: publicAudienceWarmupSnapshot(state.audienceWarmup) };
  }

  function addMessage(role, content, source = "projection") {
    const message = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      role,
      source,
      content
    };

    state.conversation.push(message);
    if (role === "assistant" && isMainProjectionMessage(message)) state.publicMessage = message;
    emit({ type: "message", message });
    return message;
  }

  function queuePerformanceEvents(events = [], source = "agent") {
    const normalized = normalizePerformanceEvents(events, source);

    for (const event of normalized) {
      const navigationTarget = event?.payload?.url || event?.payload?.href || event?.payload?.deepLink || "";
      const navigationAction = /(?:NAVIGATE|OPEN_(?:URL|LINK)|EXTERNAL)/.test(`${event?.type || ""}`);
      if (navigationAction || navigationTarget) {
        assertBotCannotNavigateExternal({ source, target: navigationTarget || event.payload, action: event.type });
      }
    }

    if (!normalized.length) {
      return [];
    }

    const interrupting = normalized.some((event) => event.interrupt);
    if (interrupting) {
      state.performance.events = state.performance.events.filter((event) => event.status !== "queued");
    }

    state.performance.events.push(...normalized);
    state.performance.events = state.performance.events.slice(-80);

    for (const event of normalized) {
      if (event.type === "PHONE_PROJECTION_REQUEST") {
        state.performance.phoneProjection = {
          status: "pending_operator_confirmation",
          participant: event.payload.participant || null,
          contentType: event.payload.contentType || null,
          privacyLevel: event.payload.privacyLevel || "high",
          requestedAt: new Date().toISOString(),
          approvedAt: null,
          hiddenAt: null
        };
      }

      if (event.type === "HIDE_PHONE_PROJECTION") {
        state.performance.phoneProjection = {
          ...state.performance.phoneProjection,
          status: "hidden",
          hiddenAt: new Date().toISOString()
        };
      }

      logPerformance({
        type: "PERFORMANCE_EVENT_QUEUED",
        eventType: event.type,
        eventId: event.id,
        source,
        public: true,
        payload: event.payload,
        durationMs: event.durationMs,
        trigger: event.trigger
      });
    }

    emit({ type: "performance-events", events: normalized });
    return normalized;
  }

  function approvePhoneProjection() {
    state.performance.phoneProjection = {
      ...state.performance.phoneProjection,
      status: "approved",
      approvedAt: new Date().toISOString()
    };

    const logEntry = logPerformance({
      type: "PHONE_PROJECTION_APPROVED",
      source: "operator",
      public: false,
      phoneProjection: state.performance.phoneProjection
    });
    emit({ type: "phone-projection", phoneProjection: state.performance.phoneProjection, logEntry });
    return state.performance.phoneProjection;
  }

  function hidePhoneProjection() {
    const queued = queuePerformanceEvents([{ type: "HIDE_PHONE_PROJECTION", durationMs: 100 }], "operator");
    const logEntry = logPerformance({
      type: "PHONE_PROJECTION_HIDDEN",
      source: "operator",
      public: false,
      phoneProjection: state.performance.phoneProjection
    });
    emit({ type: "phone-projection", phoneProjection: state.performance.phoneProjection, logEntry });
    return { queued, phoneProjection: state.performance.phoneProjection };
  }

  function completePerformanceEvent(eventId, action = "completed") {
    const index = state.performance.events.findIndex((event) => event.id === eventId);

    if (index === -1) {
      return { completed: false, event: null };
    }

    const [event] = state.performance.events.splice(index, 1);
    const completedEvent = {
      ...event,
      status: "completed",
      completedAt: new Date().toISOString(),
      completionAction: action
    };

    const logEntry = logPerformance({
      type: "PERFORMANCE_EVENT_COMPLETED",
      eventType: completedEvent.type,
      eventId: completedEvent.id,
      action,
      source: "projection",
      public: false
    });
    emit({ type: "performance-event-completed", event: completedEvent, logEntry });
    return { completed: true, event: completedEvent };
  }

  function cancelPerformanceEvents({ type = null, reason = "cancelled", source = "system" } = {}) {
    const cancelled = [];
    const remaining = [];

    for (const event of state.performance.events) {
      if (type && event.type !== type) {
        remaining.push(event);
        continue;
      }

      cancelled.push({
        ...event,
        status: "cancelled",
        cancelledAt: new Date().toISOString(),
        cancellationReason: reason
      });
    }

    if (!cancelled.length) {
      return { cancelled: [], logEntry: null };
    }

    state.performance.events = remaining;
    const logEntry = logPerformance({
      type: "PERFORMANCE_EVENTS_CANCELLED",
      eventType: type || "ANY",
      eventIds: cancelled.map((event) => event.id),
      reason,
      source,
      public: false
    });

    emit({ type: "performance-events-cancelled", events: cancelled, logEntry });
    return { cancelled, logEntry };
  }

  function clearPerformance({ keepHistory = true } = {}) {
    state.performance.events = [];
    state.performance.interactions = [];
    state.performance.activities = [];
    state.performance.salience = [];
    state.performance.phoneProjection = {
      status: "hidden",
      participant: null,
      contentType: null,
      privacyLevel: null,
      requestedAt: null,
      approvedAt: null,
      hiddenAt: new Date().toISOString()
    };

    if (!keepHistory) {
      state.performance.eventLog = [];
    }

    const logEntry = logPerformance({
      type: "PERFORMANCE_CLEAR",
      source: "operator",
      public: false
    });
    emit({ type: "performance-clear", logEntry });
    return logEntry;
  }

  function addPerformanceInteraction(interaction = {}) {
    const record = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      eventId: interaction.eventId || null,
      activityId: interaction.activityId || null,
      action: interaction.action || "UNKNOWN",
      payload: interaction.payload || {}
    };

    state.performance.interactions.push(record);
    logPerformance({
      type: "PERFORMANCE_INTERACTION",
      eventId: record.eventId,
      activityId: record.activityId,
      action: record.action,
      payload: record.payload,
      public: false
    });
    emit({ type: "performance-interaction", interaction: record });
    return record;
  }

  function addSalience(items = [], source = "agent") {
    const records = items
      .map((item) => ({
        id: randomUUID(),
        text: `${item.text || item || ""}`.slice(0, 120),
        type: item.type || "word",
        origin: item.origin || source,
        createdAt: new Date().toISOString(),
        intensity: Math.min(10, Math.max(1, Number(item.intensity) || 3)),
        reuseCount: 0
      }))
      .filter((item) => item.text);

    if (!records.length) {
      return [];
    }

    state.performance.salience.push(...records);
    state.performance.salience = state.performance.salience.slice(-40);
    for (const record of records) {
      logPerformance({
        type: "SALIENCE_MARKED",
        source,
        text: record.text,
        public: false
      });
    }

    emit({ type: "performance-salience", salience: records });
    return records;
  }

  function updateInstagram(nextInstagram = {}) {
    if (retiredInstagramControllers.has(nextInstagram.controllerId)) return { ...state.instagram };
    const timestamp = new Date().toISOString();
    const message = nextInstagram.message || state.instagram.message || "";
    const embeddedPanelVisible = resolveEmbeddedPanelVisible(state.instagram, nextInstagram);

    state.instagram = {
      ...state.instagram,
      ...nextInstagram,
      embeddedPanelVisible,
      updatedAt: timestamp
    };

    if (message) {
      const logEntry = {
        id: randomUUID(),
        timestamp,
        status: state.instagram.status,
        message,
        currentUrl: state.instagram.currentUrl || null,
        lastAction: state.instagram.lastAction || null,
        targetProfile: state.instagram.targetProfile || null,
        lastButtonState: state.instagram.lastButtonState || null
      };

      state.instagram.logs.push(logEntry);
      state.instagram.logs = state.instagram.logs.slice(-80);

      logPerformance({
        type: "INSTAGRAM_STATUS",
        source: "instagram",
        public: false,
        status: logEntry.status,
        action: logEntry.lastAction,
        targetProfile: logEntry.targetProfile,
        buttonState: logEntry.lastButtonState,
        text: message
      });
    }

    emit({ type: "instagram", instagram: state.instagram });
    return { ...state.instagram, logs: [...state.instagram.logs].slice(-20) };
  }

  function setPerformanceIntensity(intensity) {
    const allowed = new Set(["calm", "playful", "strange", "chaotic"]);
    state.performance.intensity = allowed.has(intensity) ? intensity : "calm";
    const logEntry = logPerformance({
      type: "PERFORMANCE_INTENSITY",
      intensity: state.performance.intensity,
      source: "operator",
      public: false
    });
    emit({ type: "performance-intensity", intensity: state.performance.intensity, logEntry });
    return state.performance.intensity;
  }

  function startHangmanActivity({ word, source = "operator" } = {}) {
    const activity = createHangmanActivity({ word, source });
    state.performance.activities.push(activity);
    logPerformance({
      type: "ACTIVITY_START",
      activityType: activity.type,
      activityId: activity.id,
      source,
      public: false,
      secret: activity.privateState.secretWord,
      publicState: activity.publicState
    });
    emit({ type: "activity-start", activity: publicActivitySnapshot(activity) });
    return activity;
  }

  function updateActivity(nextActivity, { source = "agent", result = null } = {}) {
    const index = state.performance.activities.findIndex((activity) => activity.id === nextActivity.id);

    if (index === -1) {
      return null;
    }

    state.performance.activities[index] = nextActivity;
    logPerformance({
      type: "ACTIVITY_UPDATE",
      activityType: nextActivity.type,
      activityId: nextActivity.id,
      source,
      public: false,
      result,
      publicState: nextActivity.publicState,
      status: nextActivity.status
    });
    emit({ type: "activity-update", activity: publicActivitySnapshot(nextActivity) });
    return nextActivity;
  }

  function stopActivities(status = "abandoned") {
    state.performance.activities = state.performance.activities.map((activity) => ({
      ...activity,
      status,
      updatedAt: new Date().toISOString()
    }));
    const logEntry = logPerformance({
      type: "ACTIVITY_STOP",
      status,
      source: "operator",
      public: false
    });
    emit({ type: "activity-stop", logEntry });
    return logEntry;
  }

  function applySuitcaseResult(result, { source = "system", queueEvents = true } = {}) {
    state.suitcase = result.state;

    if (result.result?.type === "suitcases_finished") {
      const suitcaseGame = ensureSceneZeroSuitcaseGame();
      if (suitcaseGame.status !== "finished") {
        suitcaseGame.status = "finished";
        suitcaseGame.choice = { ...suitcaseGame.choice, status: "idle", targetSuitcase: null, messageId: null };
        suitcaseGame.endedAt = state.suitcase.endedAt || new Date().toISOString();
        appendSceneZeroAction("suitcase-finish", `${result.result.result || "finished"} / ${source}`);
      }
      if ([PLAY_UNLOCK_STATES.WAITING_FOR_AUDIENCE, PLAY_UNLOCK_STATES.WARMING_AUDIENCE].includes(state.sceneZero.unlock.status)) {
        animatePlayUnlockProgress("suitcases-finished");
      }
    }

    if (result.result || result.events?.length) {
      logPerformance({
        type: "SUITCASE_EVENT",
        source,
        public: false,
        experience: state.suitcase.activeExperience,
        gameType: state.suitcase.gameType,
        action: result.result?.type || "state_change",
        userInput: state.suitcase.lastUserInput,
        visualActions: result.events || [],
        stateAfter: {
          phase: state.suitcase.phase,
          activeExperience: state.suitcase.activeExperience,
          gameType: state.suitcase.gameType,
          selectedSuitcase: state.suitcase.selectedSuitcase,
          result: state.suitcase.result
        },
        selectedInstagramPerson: state.suitcase.instagram?.selectedPerson?.id || null,
        selectedMiniGame: state.suitcase.currentGame?.id || null,
        questionCount: state.suitcase.guessWho?.questionCount || null,
        guesses: state.suitcase.guessWho?.guesses || null,
        result: state.suitcase.result
      });
    }

    if (queueEvents && result.events?.length) {
      queuePerformanceEvents(result.events, "suitcase");
    }

    emit({ type: "suitcase", suitcase: publicSuitcaseSnapshot(state.suitcase) });
    return {
      ...result,
      state: publicSuitcaseSnapshot(state.suitcase)
    };
  }

  function startSuitcases({ source = "operator", queueEvents = true } = {}) {
    return applySuitcaseResult(startSuitcasesState(state.suitcase, { source }), { source, queueEvents });
  }

  function advanceSuitcases(input, { source = "public" } = {}) {
    return applySuitcaseResult(advanceSuitcasesState(state.suitcase, input), { source });
  }

  function applySuitcaseMove(move = {}, { source = "agent" } = {}) {
    return applySuitcaseResult(applySuitcaseMoveState(state.suitcase, move), { source });
  }

  function abortSuitcases({ source = "operator" } = {}) {
    return applySuitcaseResult(abortSuitcasesState(state.suitcase, { source }), { source });
  }

  function resetSuitcases({ source = "operator" } = {}) {
    return applySuitcaseResult(resetSuitcasesState(state.suitcase, { source }), { source });
  }

  function forceSuitcaseExperience(experience, { source = "operator", requestedGame = null } = {}) {
    return applySuitcaseResult(forceSuitcaseExperienceState(state.suitcase, experience, { source, requestedGame }), { source });
  }

  function finishSuitcases(result = "finished", { source = "operator" } = {}) {
    return applySuitcaseResult(finishSuitcasesState(state.suitcase, result, { source }), { source });
  }

  function nextInstagramPerson({ source = "operator" } = {}) {
    return applySuitcaseResult(forceSuitcaseExperienceState(state.suitcase, "instagram", { source, nextPerson: true }), { source });
  }

  function finishInstagramTimer() {
    return applySuitcaseResult(finishInstagramTimerState(state.suitcase), { source: "timer" });
  }

  function startGame({ requestedGame = null, source = "operator", replace = false } = {}) {
    const result = startGameState(privateSnapshot(), { requestedGame, source, replace });
    state.game = result.gameState;

    if (!result.blocked && state.game.active) {
      state.participants.history = markParticipantsSelected(
        state.participants.history,
        result.participants || state.game.participants || [],
        state.game.startedAt
      );

      logPerformance({
        ...createGameLogEntry(state.game),
        source,
        public: false
      });

      if (result.events.length) {
        queuePerformanceEvents(result.events, "game");
      }
    }

    emit({ type: "game-start", game: publicGameSnapshot(state.game) });
    return {
      ...result,
      gameState: publicGameSnapshot(state.game)
    };
  }

  function setGameSecret(secret, { source = "operator" } = {}) {
    const result = setGameSecretState(privateSnapshot(), secret);
    state.game = result.gameState;

    if (result.applied) {
      logPerformance({
        type: "GAME_SECRET_SET",
        gameId: state.game.id,
        phase: state.game.phase,
        source,
        public: false
      });
      emit({ type: "game-secret", game: publicGameSnapshot(state.game) });
    }

    return {
      ...result,
      gameState: publicGameSnapshot(state.game)
    };
  }

  function stopGame({ status = "stopped", source = "operator" } = {}) {
    const result = stopGameState(privateSnapshot(), { status, source });
    state.game = result.gameState;
    logPerformance({
      type: "GAME_STOP",
      gameId: state.game.id,
      status,
      source,
      public: false
    });
    emit({ type: "game-stop", game: publicGameSnapshot(state.game) });
    return {
      ...result,
      gameState: publicGameSnapshot(state.game)
    };
  }

  function advanceGame(input, { source = "public" } = {}) {
    const wasActive = state.game.active;
    const result = advanceGameState(privateSnapshot(), input);
    state.game = result.gameState;

    if (wasActive && !state.game.active) {
      state.game = stopGameState({ ...privateSnapshot(), game: state.game }, {
        status: result.result?.completed ? "completed" : "stopped",
        source
      }).gameState;
    }

    logPerformance({
      type: "GAME_ADVANCE",
      gameId: state.game.id,
      phase: state.game.phase,
      source,
      result: result.result,
      public: false
    });

    if (result.events.length) {
      queuePerformanceEvents(result.events, "game");
    }

    emit({ type: "game-advance", game: publicGameSnapshot(state.game) });
    return {
      ...result,
      gameState: publicGameSnapshot(state.game)
    };
  }

  function completeTurnGameTick() {
    const previousGame = state.game;
    state.game = tickGameAfterTurn(privateSnapshot());

    const previousWasDrawingGame = previousGame?.active && (
      previousGame.id === "draw_and_guess" || previousGame.id === "pictionary_teams"
    );
    if (previousWasDrawingGame && !state.game.active) {
      queuePerformanceEvents([{ type: "CLEAR_DRAWING", durationMs: 100 }], "game");
    }

    emit({ type: "game-tick", game: publicGameSnapshot(state.game) });
    return publicGameSnapshot(state.game);
  }

  function applyGameMove(move = {}, { source = "agent" } = {}) {
    const result = applyGameMoveState(privateSnapshot(), move);
    state.game = result.gameState;

    if (result.applied) {
      logPerformance({
        type: "GAME_MOVE",
        gameId: state.game.id,
        phase: state.game.phase,
        source,
        move,
        public: false
      });
      emit({ type: "game-move", game: publicGameSnapshot(state.game) });
    }

    return {
      ...result,
      gameState: publicGameSnapshot(state.game)
    };
  }

  function controlStructuredGame(action, payload = {}, { source = "operator" } = {}) {
    const result = controlStructuredGameState(privateSnapshot(), action, payload);
    state.game = result.gameState;

    if (result.applied) {
      logPerformance({
        type: "STRUCTURED_GAME_CONTROL",
        gameId: state.game.id,
        phase: state.game.phase,
        action,
        result: result.result,
        source,
        public: false
      });

      if (result.result?.type === "game_result" || result.result?.type === "finished") {
        logPerformance({
          type: "GAME_FINISHED_CALLBACK",
          gameId: state.game.id,
          payload: result.result.payload || {
            game: state.game.publicData?.gameType || state.game.id,
            score: state.game.publicData?.score || 0,
            rounds: state.game.publicData?.roundResults || []
          },
          source,
          public: false
        });
      }

      emit({ type: "structured-game-control", game: publicGameSnapshot(state.game), action, result: result.result });
    }

    return {
      ...result,
      gameState: publicGameSnapshot(state.game)
    };
  }

  function getGameOpportunity(latestInput = "") {
    const opportunity = evaluateGameOpportunity(privateSnapshot(), latestInput);
    state.game = {
      ...state.game,
      lastOpportunity: opportunity
    };
    return opportunity;
  }

  function setMode(mode) {
    const previousMode = state.mode;
    state.previousMode = previousMode;
    state.mode = mode;
    state.modeStartedAt = new Date().toISOString();

    const modeChange = {
      previousMode,
      mode: state.mode,
      modeStartedAt: state.modeStartedAt
    };

    emit({ type: "mode", modeChange });
    return modeChange;
  }

  function setModel(model) {
    const nextModel = resolveOpenAIModel(model, state.model);
    const previousModel = state.model;
    state.model = nextModel;

    const modelChange = {
      previousModel,
      model: state.model
    };

    emit({ type: "model", modelChange });
    return modelChange;
  }

  function reset() {
    const preferences = extractOperatorPreferences(state);
    liveTrainingController.cancel();
    tarotController.cancel();
    state.tarot = createTarotState();
    cancelOperatorGeneration();
    state.operatorPublic = createOperatorPublicState();
    state.liveTraining = createLiveTrainingState();
    postDemoController.pause("reset");
    postDemoPointCloud.cancel();
    state.postDemo = createPostDemoState();
    allowSnapshotWritesForBoot(bootId);
    clearResearchCache();
    state.memories = [];
    state.conversation = [];
    state.publicMessage = null;
    state.mode = DEFAULT_SHOW_MODE;
    state.previousMode = null;
    state.modeStartedAt = new Date().toISOString();
    state.variables = {};
    state.game = createInitialGameState();
    state.suitcase = createInitialSuitcaseState();
    clearBaralhoMorbidoTimers();
    state.baralhoMorbido = createInitialBaralhoMorbidoState();
    clearQuedaAviaoTimers();
    state.quedaAviao = createInitialQuedaAviaoState();
    clearGlitchTimers();
    state.glitch = createInitialGlitchState();
    // Sound tuning is an operator preference and survives a show reset.
    state.displayBlackout = createInitialDisplayBlackoutState();
    clearSceneCueTimers();
    state.sceneCue = createInitialSceneCueState();
    state.forcaGShaders = createInitialForcaGShaderState();
    state.forcaGSampler = createInitialForcaGSamplerState();
    state.projection = createInitialProjectionState();
    clearSceneZeroTimer();
    clearSceneZeroGincanaTimer();
    clearSceneZeroHangmanTimer();
    clearSceneZeroParticipantTimers();
    clearSceneZeroCollectionTimers();
    state.sceneZero = createInitialSceneZeroState();
    state.research = {
      ...updateResearchSettings(state.research),
      activity: [],
      openLoops: []
    };
    clearAudienceWarmupTimer();
    state.audienceWarmup = createInitialAudienceWarmupState();
    clearPlayUnlockTimers();
    state.participants = {
      session: [],
      history: {},
      selectionScope: "all"
    };
    state.instagram = {
      ...state.instagram,
      status: "DISCONNECTED",
      message: "reset",
      lastError: null,
      lastButtonState: null,
      currentUrl: null,
      lastAction: null,
      targetProfile: null,
      embeddedPanelVisible: false,
      audioMuted: true,
      updatedAt: new Date().toISOString(),
      logs: []
    };
    state.performance.events = [];
    state.performance.interactions = [];
    state.performance.activities = [];
    state.performance.salience = [];
    state.performance.phoneProjection = {
      status: "hidden",
      participant: null,
      contentType: null,
      privacyLevel: null,
      requestedAt: null,
      approvedAt: null,
      hiddenAt: new Date().toISOString()
    };
    setExternalRequestsBlocked(false);
    state.reliability = createInitialReliabilityState(bootId);
    applyOperatorPreferences(state, preferences);
    emit({ type: "reset" });
  }

  function patchOperatorPublic(patch = {}) {
    const channel = state.operatorPublic;
    if (patch.composition && typeof patch.composition === "object") channel.composition = patchPublicComposition(channel.composition, patch.composition);
    if (typeof patch.visible === "boolean") channel.visible = patch.visible;
    if (typeof patch.draft === "string") channel.draft = patch.draft.slice(0, 4000);
    if (patch.personality && typeof patch.personality === "object") {
      const next = normalizePersonality({ ...channel.personality, ...patch.personality });
      for (const [parameter, to] of Object.entries(next)) {
        const from = channel.personality[parameter];
        if (from !== to) channel.changes.push({ parameter, from, to, at: Date.now() });
      }
      channel.personality = next;
      channel.changes = channel.changes.slice(-200);
    }
    emit({ type: "operator-public" });
    return operatorPublicSnapshot(channel);
  }

  function cancelOperatorGeneration() {
    if (!operatorGeneration) return;
    operatorGeneration.controller.abort();
    const channel = state.operatorPublic;
    const message = channel.messages.find(({ id }) => id === operatorGeneration.messageId);
    if (message) message.status = "cancelled";
    operatorGeneration = null;
    channel.requestId = null;
    channel.status = "idle";
    emit({ type: "operator-public" });
  }

  function beginOperatorGeneration({ requestId, text, returning = false }) {
    const channel = state.operatorPublic;
    if (channel.messages.some(({ id }) => id === requestId)) return { duplicate: true };
    if (operatorGeneration) return { busy: true };
    if (!returning) {
      channel.messages.push({ id: requestId, role: "user", content: text.slice(0, 4000), status: "complete" });
      channel.draft = "";
    }
    const messageId = `bot-${requestId}`;
    channel.messages.push({ id: messageId, role: "assistant", content: "", status: "streaming" });
    channel.status = "generating";
    channel.error = null;
    channel.requestId = requestId;
    operatorGeneration = { requestId, messageId, controller: new AbortController(), changesAtStart: new Set(channel.changes) };
    emit({ type: "operator-public" });
    return { ...operatorGeneration, returning };
  }

  function appendOperatorDelta(requestId, delta) {
    if (operatorGeneration?.requestId !== requestId) return false;
    const message = state.operatorPublic.messages.find(({ id }) => id === operatorGeneration.messageId);
    message.content = (message.content + delta).slice(0, 12000);
    emit({ type: "operator-public" });
    return true;
  }

  function finishOperatorGeneration(requestId, { error = null, fallback = "", reacted = false, replaceWithFallback = false } = {}) {
    if (operatorGeneration?.requestId !== requestId) return false;
    const channel = state.operatorPublic;
    const message = channel.messages.find(({ id }) => id === operatorGeneration.messageId);
    if (fallback && (!message.content || replaceWithFallback)) message.content = fallback;
    message.status = error ? "fallback" : "complete";
    channel.error = error;
    channel.status = "idle";
    channel.requestId = null;
    if (reacted) channel.lastReactionAt = Date.now();
    channel.changes = channel.changes.filter((change) => !operatorGeneration.changesAtStart.has(change));
    operatorGeneration = null;
    emit({ type: "operator-public" });
    return true;
  }

  function retireInstagramController(controllerId) {
    if (controllerId) retiredInstagramControllers.add(controllerId);
    state.instagram = { ...state.instagram, status: "DISCONNECTED", embeddedPanelVisible: false,
      currentUrl: null, lastError: null, message: "atividade encerrada", updatedAt: new Date().toISOString() };
    emit({ type: "instagram", instagram: state.instagram });
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function signalStopAll({ source = "operator" } = {}) {
    postDemoController.pause("stop-all");
    postDemoPointCloud.cancel();
    liveTrainingController.cancel();
    tarotController.pause();
    state.tarot.camera.enabled = false;
    cancelOperatorGeneration();
    emit({ type: "stop-all", source });
  }

  function clearRuntimeTimers() {
    postDemoPointCloud.cancel();
    postDemoController.pause("interrupted");
    liveTrainingController.cancel();
    tarotController.pause();
    clearBaralhoMorbidoTimers();
    clearQuedaAviaoTimers();
    clearGlitchTimers();
    clearSceneCueTimers();
    clearSceneZeroTimer();
    clearSceneZeroGincanaTimer();
    clearSceneZeroHangmanTimer();
    clearSceneZeroParticipantTimers();
    clearSceneZeroCollectionTimers();
    clearAudienceWarmupTimer();
    clearPlayUnlockTimers();
  }

  function pauseForEmergency() {
    const preferences = extractOperatorPreferences(state);
    const now = Date.now();
    clearRuntimeTimers();
    state.sceneZero.timer = pauseTimerForSafety(state.sceneZero.timer, now);
    state.sceneZero.collection.activeCountdown = pauseTimerForSafety(state.sceneZero.collection.activeCountdown, now);
    state.sceneZero.suitcaseGame.gincana.timer = pauseTimerForSafety(state.sceneZero.suitcaseGame.gincana.timer, now);
    state.sceneZero.suitcaseGame.hangman.timer = pauseTimerForSafety(state.sceneZero.suitcaseGame.hangman.timer, now);
    state.sceneZero.suitcaseGame.gincana.soundtrack = {
      ...state.sceneZero.suitcaseGame.gincana.soundtrack,
      status: "stopped",
      stoppedAt: new Date(now).toISOString(),
      sequence: Number(state.sceneZero.suitcaseGame.gincana.soundtrack.sequence || 0) + 1
    };
    state.audienceWarmup = {
      ...state.audienceWarmup,
      manualMode: true,
      automatic: false,
      awaitingOperator: Boolean(state.audienceWarmup.pendingAdvance),
      actionTimer: pauseTimerForSafety(state.audienceWarmup.actionTimer, now),
      minigame: {
        ...state.audienceWarmup.minigame,
        status: state.audienceWarmup.minigame?.status === "running" ? "paused" : state.audienceWarmup.minigame?.status,
        timer: pauseTimerForSafety(state.audienceWarmup.minigame?.timer, now)
      },
      updatedAt: new Date(now).toISOString()
    };
    state.sceneCue = createInitialSceneCueState();
    state.forcaGSampler = createInitialForcaGSamplerState(state.globalVolume);
    state.glitch = createInitialGlitchState();
    state.performance.events = [];
    applyOperatorPreferences(state, preferences);
  }

  function controlReliability(action, payload = {}, { source = "operator" } = {}) {
    const now = new Date().toISOString();
    if (action === "emergency-on") {
      cancelOperatorGeneration();
      abortExternalRequests("EMERGENCY_MODE");
      setExternalRequestsBlocked(true);
      pauseForEmergency();
      state.reliability = {
        ...state.reliability,
        emergencyMode: {
          active: true,
          activatedAt: now,
          deactivatedAt: null,
          reason: `${payload.reason || "operator"}`.slice(0, 200)
        },
        updatedAt: now
      };
      emit({ type: "reliability:emergency-on", source });
      emit({ type: "stop-all", source: "emergency-mode" });
      return { ok: true, message: "MODO EMERGÊNCIA ATIVO", reliability: { ...state.reliability } };
    }
    if (action === "emergency-off") {
      setExternalRequestsBlocked(false);
      state.reliability = {
        ...state.reliability,
        emergencyMode: {
          ...state.reliability.emergencyMode,
          active: false,
          deactivatedAt: now
        },
        updatedAt: now
      };
      emit({ type: "reliability:emergency-off", source });
      return { ok: true, message: "MODO EMERGÊNCIA DESLIGADO · ROTINAS PERMANECEM PAUSADAS", reliability: { ...state.reliability } };
    }
    if (action === "fallback-used") {
      state.reliability = {
        ...state.reliability,
        lastFallback: {
          key: `${payload.key || "transition"}`.slice(0, 80),
          reason: `${payload.reason || "external-unavailable"}`.slice(0, 200),
          at: now
        },
        updatedAt: now
      };
      emit({ type: "reliability:fallback", source });
      return { ok: true, reliability: { ...state.reliability } };
    }
    if (action === "public-error") {
      state.reliability = {
        ...state.reliability,
        lastPublicError: {
          message: `${payload.message || "PUBLIC_UI_ERROR"}`.slice(0, 500),
          digest: `${payload.digest || ""}`.slice(0, 200) || null,
          path: `${payload.path || ""}`.slice(0, 300) || null,
          at: now
        },
        updatedAt: now
      };
      emit({ type: "reliability:public-error", source });
      return { ok: true, reliability: { ...state.reliability } };
    }
    return { ok: false, error: "RELIABILITY_ACTION_UNKNOWN", reliability: { ...state.reliability } };
  }

  function restoreFromRecovery(envelope) {
    if (!envelope?.state || envelope.storeVersion !== STORE_VERSION) {
      return { ok: false, error: "SNAPSHOT_INCOMPATIBLE" };
    }
    allowSnapshotWritesForBoot(bootId);
    cancelOperatorGeneration();
    clearRuntimeTimers();
    const recovered = normalizeRecoveredState(envelope.state);
    const keys = [
      "tarot", "operatorPublic", "liveTraining", "postDemo", "memories", "conversation", "publicMessage", "mode", "previousMode", "modeStartedAt", "model", "variables",
      "game", "suitcase", "baralhoMorbido", "quedaAviao", "glitch", "robotSound", "globalVolume", "displayBlackout",
      "sceneCue", "forcaGShaders", "forcaGSampler", "sceneZero", "research", "audienceWarmup", "participants", "instagram", "performance"
    ];
    for (const key of keys) {
      if (recovered[key] !== undefined) state[key] = recovered[key];
    }
    operatorPreferences.apply(state);
    const restoredAt = new Date().toISOString();
    state.reliability = {
      ...(recovered.reliability || state.reliability),
      sessionId: envelope.sessionId,
      bootId,
      restoredAt,
      updatedAt: restoredAt
    };
    revision = Math.max(revision, Number(envelope.revision) || 0);
    setExternalRequestsBlocked(Boolean(state.reliability.emergencyMode?.active));
    emit({ type: "reliability:restored", source: "operator", savedAt: envelope.savedAt });
    return { ok: true, message: "APRESENTAÇÃO RETOMADA", state: snapshot() };
  }

  function startNewPresentation() {
    reset();
    return { ok: true, message: "NOVA APRESENTAÇÃO INICIADA", state: snapshot() };
  }

  return {
    tarotController,
    liveTraining: liveTrainingController,
    postDemo: postDemoController,
    postDemoPointCloud,
    _refreshOperatorPreferences(adapter) { operatorPreferences=adapter;return adapter.save(state); },
    operatorPreferencesStatus() { return operatorPreferences.status(); },
    controlTarot: tarotController.control,
    _storeVersion: STORE_VERSION,
    _refreshRobotSoundSettings: refreshRobotSoundSettings,
    patchOperatorPublic,
    beginOperatorGeneration,
    appendOperatorDelta,
    finishOperatorGeneration,
    cancelOperatorGeneration,
    retireInstagramController,
    addMemory,
    addMessage,
    addResearchDiscovery,
    addResearchOpenLoop,
    addPerformanceInteraction,
    addSalience,
    advanceGame,
    advanceSuitcases,
    applyGameMove,
    applySuitcaseMove,
    abortSuitcases,
    approvePhoneProjection,
    cancelPerformanceEvents,
    completeTurnGameTick,
    controlStructuredGame,
    controlQuedaAviao,
    controlGlitch,
    controlRobotSound,
    controlDisplayBlackout,
    controlForcaGShaders,
    controlForcaGSampler,
    controlSceneZero,
    controlResearch,
    controlReliability,
    disconnectProjectionWindow,
    clearPerformance,
    controlAudienceWarmup,
    controlPlayUnlock,
    completePerformanceEvent,
    drawBaralhoMorbidoCard,
    finishInstagramTimer,
    finishSuitcases,
    forceSuitcaseExperience,
    getGameOpportunity,
    hidePhoneProjection,
    nextInstagramPerson,
    heartbeatProjectionWindow,
    privateSnapshot,
    queuePerformanceEvents,
    recordResearchActivity,
    reset,
    resetBaralhoMorbido,
    resetQuedaAviao: () => {
      state.quedaAviao = resetQuedaAviaoState(state.quedaAviao);
      emitQuedaAviao();
      scheduleQuedaAviaoPlayback();
      return publicQuedaAviaoSnapshot(state.quedaAviao);
    },
    resetSuitcases,
    navigateProjectionWindow,
    registerProjectionWindow,
    setBaralhoMorbidoDisplayConnection,
    syncBaralhoMorbidoCards,
    setQuedaAviaoDisplayConnection,
    setMode,
    setModel,
    setParticipantSelectionScope,
    setGameSecret,
    setGlobalVolume,
    setPerformanceIntensity,
    signalStopAll,
    prepareSceneZeroParticipantSelection,
    startSceneZeroParticipantWait,
    completeSceneZeroMessageTyping,
    snapshot,
    restoreFromRecovery,
    startNewPresentation,
    startGame,
    startHangmanActivity,
    startSuitcases,
    startSceneZeroParticipantSelection,
    stopSceneCue,
    stopGame,
    stopActivities,
    subscribe,
    triggerSceneCue,
    updateSceneAudioCue,
    updateInstagram,
    updateActivity
  };
}

export const showState = globalThis[globalKey]?._storeVersion === STORE_VERSION && globalThis[globalKey]?.startGame && globalThis[globalKey]?.controlStructuredGame && globalThis[globalKey]?.cancelPerformanceEvents && globalThis[globalKey]?.startSuitcases && globalThis[globalKey]?.updateInstagram && globalThis[globalKey]?.drawBaralhoMorbidoCard && globalThis[globalKey]?.syncBaralhoMorbidoCards && globalThis[globalKey]?.controlQuedaAviao && globalThis[globalKey]?.controlGlitch && globalThis[globalKey]?.controlRobotSound && globalThis[globalKey]?.signalStopAll && globalThis[globalKey]?.controlDisplayBlackout && globalThis[globalKey]?.controlForcaGShaders && globalThis[globalKey]?.controlForcaGSampler && globalThis[globalKey]?.controlSceneZero && globalThis[globalKey]?.controlResearch && globalThis[globalKey]?.controlAudienceWarmup && globalThis[globalKey]?.controlPlayUnlock && globalThis[globalKey]?.prepareSceneZeroParticipantSelection && globalThis[globalKey]?.startSceneZeroParticipantWait && globalThis[globalKey]?.startSceneZeroParticipantSelection && globalThis[globalKey]?.completeSceneZeroMessageTyping && globalThis[globalKey]?.triggerSceneCue && globalThis[globalKey]?.stopSceneCue && globalThis[globalKey]?.updateSceneAudioCue && globalThis[globalKey]?.registerProjectionWindow && globalThis[globalKey]?.setGlobalVolume && globalThis[globalKey]?.patchOperatorPublic
  ? globalThis[globalKey]
  : createStore();

globalThis[globalKey] = showState;
// Hot reload must update this schema while keeping the live store, timers and listeners.
showState._refreshRobotSoundSettings?.(normalizeRobotSoundSettings, publicRobotSoundSnapshot);
// Existing runtimes keep their session. A fresh process uses the settings above;
// compatible hot reloads replace only the persistence adapter.
if (showState._refreshOperatorPreferences) showState._refreshOperatorPreferences(createOperatorPreferenceStore());
