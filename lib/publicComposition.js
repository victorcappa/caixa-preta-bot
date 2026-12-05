// Percentages are relative to the owning public canvas, never the private controls.
export const PUBLIC_MODULES = {
  'main-status': { label: 'BIOS e carregamento', surface: 'main', x: 0, y: 0, width: 100, height: 100 },
  'main-scene': { label: 'Cena 0 / malas / contagens', surface: 'main', x: 0, y: 0, width: 100, height: 100 },
  'main-performance': { label: 'Elementos visuais e jogos', surface: 'main', x: 0, y: 0, width: 100, height: 100 },
  'main-speech': { label: 'Fala do bot', surface: 'main', x: 0, y: 0, width: 100, height: 100 },
  'main-context': { label: 'Instagram / conteúdo contextual', surface: 'main', x: 65, y: 0, width: 35, height: 100 },
  'operator-rail': { label: 'Operator público inteiro', surface: 'screen', x: 65, y: 0, width: 35, height: 100 },
  'operator-history': { label: 'Conversa pública', surface: 'operator', x: 3, y: 12, width: 94, height: 38 },
  'operator-personality': { label: 'Personalidade pública', surface: 'operator', x: 3, y: 51, width: 94, height: 30 },
  'operator-input': { label: 'Texto do operador', surface: 'operator', x: 3, y: 82, width: 94, height: 17 },
  'tarot-header': { label: 'Cabeçalho do tarot', surface: 'tarot', x: 1, y: 1, width: 98, height: 7 },
  'tarot-speech': { label: 'Nome da carta e interpretação', surface: 'tarot', x: 1, y: 9, width: 61, height: 89 },
  'tarot-vision': { label: 'Carta / câmera', surface: 'tarot', x: 63, y: 9, width: 36, height: 52 },
  'tarot-elements': { label: 'Elementos da carta', surface: 'tarot', x: 63, y: 63, width: 36, height: 35 },
  'tarot-final-header': { label: 'Cabeçalho / Tarô Final', surface: 'tarot', x: 1, y: 1, width: 98, height: 7 },
  'tarot-final-speech': { label: 'Texto / Tarô Final', surface: 'tarot', x: 1, y: 9, width: 61, height: 89 },
  'tarot-final-elements': { label: 'Elementos da carta / Tarô Final', surface: 'tarot', x: 63, y: 9, width: 36, height: 35 },
  'tarot-final-vision': { label: 'Carta / câmera / Tarô Final', surface: 'tarot', x: 63, y: 46, width: 36, height: 52 },
  'live-training-header': { label: 'Cabeçalho do treino ao vivo', surface: 'live-training', x: 0, y: 0, width: 100, height: 10 },
  'live-training-conversation': { label: 'Conversa do treino ao vivo', surface: 'live-training', x: 0, y: 10, width: 100, height: 90 }
};

export const TAROT_FINAL_MODULE_IDS = ['tarot-final-speech', 'tarot-final-elements', 'tarot-final-vision', 'tarot-final-header'];

export const PUBLIC_READABILITY_DEFAULTS = {
  enabled: false, font: 'sans', weight: 700, scale: 1.15, lineHeight: 1.25, noGlow: true, fitText: true
};
const bounded = (value, fallback, min, max) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;

export function normalizePublicComposition(input = {}) {
  const modules = {};
  const textScales = {};
  for (const [id, defaults] of Object.entries(PUBLIC_MODULES)) {
    if (Number.isFinite(input?.textScales?.[id])) textScales[id] = bounded(input.textScales[id], 1, .5, 2);
    const value = input?.modules?.[id];
    if (!value || typeof value !== 'object') continue;
    const number = (key, min, max) => Number.isFinite(value[key]) ? Math.max(min, Math.min(max, value[key])) : defaults[key];
    const x = number('x', 0, 90), y = number('y', 0, 90);
    modules[id] = { x, y, width: Math.min(100 - x, number('width', 10, 100)), height: Math.min(100 - y, number('height', id.endsWith('-header') ? 3 : 10, 100)) };
  }
  const r = { ...PUBLIC_READABILITY_DEFAULTS, ...input?.readability };
  const readability = {
    enabled: r.enabled === true,
    font: ['scene', 'sans', 'mono'].includes(r.font) ? r.font : 'sans',
    weight: [400, 600, 700].includes(r.weight) ? r.weight : 700,
    scale: bounded(r.scale, 1.15, .75, 1.5),
    lineHeight: bounded(r.lineHeight, 1.25, 1, 1.6),
    noGlow: r.noGlow !== false,
    fitText: r.fitText !== false
  };
  return { textColor: /^#[0-9a-f]{6}$/i.test(input?.textColor || '') ? input.textColor : '#00ff66', modules, textScales, readability };
}

export function patchPublicComposition(current, patch = {}) {
  const base = normalizePublicComposition(current);
  return normalizePublicComposition({ ...base, ...patch,
    modules: { ...base.modules, ...patch?.modules }, textScales: { ...base.textScales, ...patch?.textScales },
    readability: { ...base.readability, ...patch?.readability } });
}

export function publicTextScale(composition, id) {
  return (composition.textScales[id] || 1) * (composition.readability.enabled ? composition.readability.scale : 1);
}

export function publicModuleStyle(rect) {
  return rect ? { position: 'absolute', inset: 'auto', left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.width}%`, height: `${rect.height}%`, margin: 0, minWidth: 0, minHeight: 0, maxWidth: 'none', maxHeight: 'none', gridArea: 'auto', contain: 'layout paint' } : {};
}
