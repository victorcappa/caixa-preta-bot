"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { normalizePublicComposition, patchPublicComposition } from './publicComposition';

// Use the existing public composition preferences. Keep unacknowledged gestures
// over SSE snapshots so live typing/tracking cannot undo a local adjustment.
export function usePublicCompositionLayout(composition) {
  const [value, setValue] = useState(() => normalizePublicComposition(composition));
  const [status, setStatus] = useState(''), [error, setError] = useState('');
  const queue = useMemo(() => ({ pending: {}, textPending: {}, flight: null, textFlight: null, saving: null, timer: null, mounted: true }), []);
  const flush = useCallback(async function flush() {
    clearTimeout(queue.timer); queue.timer = null;
    if (queue.flight) return queue.saving;
    if (!Object.keys(queue.pending).length && !Object.keys(queue.textPending).length) return { ok: true };
    const modules = queue.pending, textScales = queue.textPending;
    queue.pending = {}; queue.textPending = {}; queue.flight = modules; queue.textFlight = textScales;
    let finish;
    queue.saving = new Promise(resolve => { finish = resolve; });
    if (queue.mounted) setStatus('Salvando posições…');
    let succeeded = false;
    try {
      const response = await fetch('/api/operator-public', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'patch', composition: { modules, textScales } }), keepalive: true, signal: AbortSignal.timeout(10000) });
      const result = await response.json();
      if (!response.ok || !result.operatorPublic?.composition) throw Error('save');
      const confirmed = normalizePublicComposition(result.operatorPublic.composition);
      const expected = patchPublicComposition(confirmed, { modules, textScales });
      if (Object.keys(modules).some(id => JSON.stringify(confirmed.modules[id]) !== JSON.stringify(expected.modules[id]))
        || Object.keys(textScales).some(id => confirmed.textScales[id] !== expected.textScales[id])) {
        throw Error('ack');
      }
      succeeded = true;
      if (queue.mounted) { setError(''); setStatus('Posições salvas.'); }
    } catch (failure) {
      queue.pending = { ...modules, ...queue.pending };
      queue.textPending = { ...textScales, ...queue.textPending };
      if (queue.mounted) { setError(failure.message === 'ack' ? 'O servidor não confirmou os ajustes. Recarregue o controle; se persistir, reinicie o servidor.' : 'Não foi possível salvar as posições.'); setStatus(''); }
    } finally { queue.flight = null; queue.textFlight = null; }
    const next = succeeded && (Object.keys(queue.pending).length || Object.keys(queue.textPending).length) ? await flush() : null;
    const result = { ok: succeeded && next?.ok !== false }; finish(result); return result;
  }, [queue]);
  useEffect(() => {
    setValue(patchPublicComposition(composition, { modules: { ...queue.flight, ...queue.pending }, textScales: { ...queue.textFlight, ...queue.textPending } }));
  }, [composition, queue]);
  useEffect(() => {
    queue.mounted = true;
    return () => { queue.mounted = false; clearTimeout(queue.timer); void flush(); };
  }, [flush, queue]);
  function change(id, rect) {
    queue.pending = { ...queue.pending, [id]: rect };
    setValue(current => patchPublicComposition(current, { modules: { [id]: rect } }));
    setError(''); setStatus('Posições alteradas…');
    clearTimeout(queue.timer);
    queue.timer = setTimeout(() => void flush(), 150);
  }
  function changeTextScale(id, scale) {
    queue.textPending = { ...queue.textPending, [id]: scale };
    setValue(current => patchPublicComposition(current, { textScales: { [id]: scale } }));
    setError(''); setStatus('Posições alteradas…');
    clearTimeout(queue.timer);
    queue.timer = setTimeout(() => void flush(), 150);
  }
  function reset(ids = ['tarot-header', 'tarot-speech', 'tarot-vision', 'tarot-elements']) {
    for (const id of ids) change(id, null);
    return flush();
  }
  return { value, status, error, change, changeTextScale, flush, reset };
}
