export const LAMP_COLUMNS = 6;
export const LAMP_ROWS = 3;
export const LAMP_COUNT = LAMP_COLUMNS * LAMP_ROWS;
export const BLOBS_PER_LAMP = 5;
export const CAPTURE_DURATION = 8000;
export const LAMP_COLORS = ["#ff7235", "#ffb83e", "#ef5587", "#9c78ff", "#49d4ba", "#51aafa"];

// The same coordinates drive the 3D wax, its annotations and the captured data.
// This is a repeatable animation, not a physical entropy source or an ML model.
export function sampleLavaFrame(time) {
  return Array.from({ length: LAMP_COUNT }, (_, index) => {
    const phase = index * 1.731;
    return {
      id: `L${String(index + 1).padStart(2, "0")}`,
      color: LAMP_COLORS[index % LAMP_COLORS.length],
      position: [
        (index % LAMP_COLUMNS - (LAMP_COLUMNS - 1) / 2) * 1.9,
        ((LAMP_ROWS - 1) / 2 - Math.floor(index / LAMP_COLUMNS)) * 3.15 + Math.sin(time * .21 + phase) * .08,
        Math.sin(phase) * .18
      ],
      blobs: Array.from({ length: BLOBS_PER_LAMP }, (_, blob) => {
        const offset = phase + blob * 1.43;
        const y = .5 + Math.sin(time * (.19 + blob * .017) + offset) * .255;
        // Narrow the horizontal travel toward the tapered neck of the glass.
        const width = 1 - Math.max(0, y - .5) * 1.8;
        return {
          x: .5 + Math.sin(time * .31 + offset) * .065 * width,
          y,
          z: .5 + Math.cos(time * .27 + offset * 1.2) * .06 * width,
          strength: .40 + Math.sin(time * .4 + offset) * .07
        };
      })
    };
  });
}

export function serializeLavaFrame(lamps) {
  return JSON.stringify(lamps.map(lamp => ({
    id: lamp.id,
    position: lamp.position.map(value => Number(value.toFixed(5))),
    blobs: lamp.blobs.map(blob => Object.fromEntries(Object.entries(blob).map(([key, value]) => [key, Number(value.toFixed(5))])))
  })));
}

export async function encodeLavaFrame(lamps) {
  const bytes = new TextEncoder().encode(serializeLavaFrame(lamps));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function captureProgress(elapsed) {
  const progress = Math.min(1, Math.max(0, elapsed / CAPTURE_DURATION));
  return {
    progress,
    phase: elapsed < 2500 ? "capture" : elapsed < 5000 ? "extract" : elapsed < CAPTURE_DURATION ? "mix" : "done",
    recorded: Math.min(LAMP_COUNT, Math.floor(Math.max(0, elapsed) / 2500 * LAMP_COUNT))
  };
}
