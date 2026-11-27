// Only public source metadata crosses the projection boundary.
export function normalizeWebSources(sources = []) {
  const unique = new Map();
  for (const source of Array.isArray(sources) ? sources : []) {
    try {
      const url = new URL(source?.url);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) continue;
      if (!unique.has(url.href)) unique.set(url.href, {
        title: String(source.title || url.hostname).slice(0, 240), url: url.href
      });
    } catch { /* Invalid provider metadata is not a public link. */ }
    if (unique.size === 8) break;
  }
  return [...unique.values()];
}
