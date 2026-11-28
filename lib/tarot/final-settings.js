// Browser-safe settings. Source text and reading plans stay on the server.
// The Final is read during the Pietà: only the continuation after it is eligible.
export const FINAL_SCENE_IDS = [11,12,13,14,15];
export const FINAL_PROFILE_VERSION = 2;
export const DEFAULT_FINAL_SETTINGS = {
  version: FINAL_PROFILE_VERSION,
  tone: "reflective", interpretation: 65, cardShare: 60,
  coverageMode: "affinity", scenesPerReading: 1, detailsPerScene: 1
};

export function normalizeFinalSettings(input = {}, current = DEFAULT_FINAL_SETTINGS) {
  const result = { ...DEFAULT_FINAL_SETTINGS, ...current };
  if (["descriptive","narrative","poetic","reflective"].includes(input.tone)) result.tone = input.tone;
  if (["panorama","chronological","affinity"].includes(input.coverageMode)) result.coverageMode = input.coverageMode;
  for (const [key,min,max] of [["interpretation",0,100],["cardShare",0,70],["scenesPerReading",1,2],["detailsPerScene",1,2]]) {
    if (Number.isFinite(input[key])) result[key] = Math.round(Math.max(min,Math.min(max,input[key])));
  }
  return result;
}

export function restoreFinalSettings(settings) {
  // Older saved profiles forced a long panorama with the card as a brief pretext.
  return normalizeFinalSettings(settings?.version === FINAL_PROFILE_VERSION ? settings : undefined);
}

export function createFinalReadingState(settings) {
  return { settings: normalizeFinalSettings(settings), coverage: Object.fromEntries(FINAL_SCENE_IDS.map(id=>[id,0])), completedReadings:0, lastSceneIds:[] };
}

export function finalReadingSettingsKey(settings, maxWords = 100) {
  return JSON.stringify({settings:normalizeFinalSettings(settings),maxWords});
}

export function recordFinalCoverage(state, sceneIds = []) {
  const ids = [...new Set(sceneIds)].filter(id=>FINAL_SCENE_IDS.includes(id));
  if (!ids.length) return;
  state.coverage ||= {};
  for (const id of ids) state.coverage[id] = (Number(state.coverage[id])||0)+1;
  state.lastSceneIds=ids;state.completedReadings=(state.completedReadings||0)+1;
}
