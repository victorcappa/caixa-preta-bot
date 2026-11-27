// Browser-safe settings. Source text and reading plans stay on the server.
export const FINAL_SCENE_IDS = [7,8,9,10,11,12,13,14,15];
export const DEFAULT_FINAL_SETTINGS = {
  tone: "descriptive", interpretation: 0, cardShare: 10,
  coverageMode: "panorama", scenesPerReading: 3, detailsPerScene: 2
};

export function normalizeFinalSettings(input = {}, current = DEFAULT_FINAL_SETTINGS) {
  const result = { ...DEFAULT_FINAL_SETTINGS, ...current };
  if (["descriptive","narrative","poetic"].includes(input.tone)) result.tone = input.tone;
  if (["panorama","chronological","affinity"].includes(input.coverageMode)) result.coverageMode = input.coverageMode;
  for (const [key,min,max] of [["interpretation",0,100],["cardShare",0,30],["scenesPerReading",2,4],["detailsPerScene",2,3]]) {
    if (Number.isFinite(input[key])) result[key] = Math.round(Math.max(min,Math.min(max,input[key])));
  }
  return result;
}

export function createFinalReadingState(settings) {
  return { settings: normalizeFinalSettings(settings), coverage: Object.fromEntries(FINAL_SCENE_IDS.map(id=>[id,0])), completedReadings:0, lastSceneIds:[] };
}

export function finalReadingSettingsKey(settings, maxWords = 180) {
  return JSON.stringify({settings:normalizeFinalSettings(settings),maxWords});
}

export function recordFinalCoverage(state, sceneIds = []) {
  const ids = [...new Set(sceneIds)].filter(id=>FINAL_SCENE_IDS.includes(id));
  if (!ids.length) return;
  state.coverage ||= {};
  for (const id of ids) state.coverage[id] = (Number(state.coverage[id])||0)+1;
  state.lastSceneIds=ids;state.completedReadings=(state.completedReadings||0)+1;
}
