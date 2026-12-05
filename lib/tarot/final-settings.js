// Browser-safe settings. Source text and reading plans stay on the server.
// The Final is read during the Pietà: only the continuation after it is eligible.
export const FINAL_SCENE_IDS = [11,12,13,14,15];
export const FINAL_PROFILE_VERSION = 3;
export const DIRECT_FINAL_STYLE = {
  tone: "descriptive", interpretation: 20, cardShare: 30,
  abstraction: 10, allowHypotheses: false
};
export const DEFAULT_FINAL_SETTINGS = {
  version: FINAL_PROFILE_VERSION,
  ...DIRECT_FINAL_STYLE,
  coverageMode: "affinity", scenesPerReading: 1, detailsPerScene: 1
};

export function normalizeFinalSettings(input = {}, current = DEFAULT_FINAL_SETTINGS) {
  // Keep the saved document route while grounding the older reflective profile.
  const migrate = settings => settings?.version === 2 ? { ...settings, ...DIRECT_FINAL_STYLE } : settings;
  input = migrate(input);
  const result = { ...DEFAULT_FINAL_SETTINGS, ...migrate(current), version: FINAL_PROFILE_VERSION };
  if (["descriptive","narrative","poetic","reflective"].includes(input.tone)) result.tone = input.tone;
  if (["panorama","chronological","affinity"].includes(input.coverageMode)) result.coverageMode = input.coverageMode;
  for (const [key,min,max] of [["interpretation",0,100],["cardShare",0,70],["abstraction",0,100],["scenesPerReading",1,2],["detailsPerScene",1,2]]) {
    if (Number.isFinite(input[key])) result[key] = Math.round(Math.max(min,Math.min(max,input[key])));
  }
  if (typeof input.allowHypotheses === "boolean") result.allowHypotheses = input.allowHypotheses;
  return result;
}

export function restoreFinalSettings(settings) {
  // Pre-v2 profiles forced a long panorama with the card as a brief pretext.
  return normalizeFinalSettings([2, FINAL_PROFILE_VERSION].includes(settings?.version) ? settings : undefined);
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
