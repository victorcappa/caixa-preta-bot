"use client";

import { useEffect, useRef } from 'react';
import styles from './PublicComposition.module.css';

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

// Match the post-demo gestures without wrapping or remounting camera/text nodes.
export default function PublicModuleLayoutHandles({ id, label, epoch, onChange, onCommit }) {
  const drag = useRef(null);
  useEffect(() => { drag.current = null; }, [epoch]);
  function measure(handle) {
    const element = handle.parentElement, canvas = element.closest('[data-public-layout-canvas]') || element.parentElement;
    const bounds = canvas.getBoundingClientRect(), box = element.getBoundingClientRect();
    return { bounds, rect: { x: (box.left - bounds.left) * 100 / bounds.width, y: (box.top - bounds.top) * 100 / bounds.height,
      width: box.width * 100 / bounds.width, height: box.height * 100 / bounds.height } };
  }
  function transform(rect, dx, dy, resize) {
    return resize ? { ...rect, width: clamp(rect.width + dx, 10, 100 - rect.x), height: clamp(rect.height + dy, id.endsWith('-header') ? 3 : 10, 100 - rect.y) } :
      { ...rect, x: clamp(rect.x + dx, 0, Math.min(90, 100 - rect.width)), y: clamp(rect.y + dy, 0, Math.min(90, 100 - rect.height)) };
  }
  function start(event, resize) {
    if (event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    drag.current = { ...measure(event.currentTarget), pointerId: event.pointerId, x: event.clientX, y: event.clientY, resize };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!event.buttons) { drag.current = null; void onCommit(); return; }
    event.preventDefault(); event.stopPropagation();
    onChange(id, transform(current.rect, (event.clientX - current.x) * 100 / Math.max(1, current.bounds.width),
      (event.clientY - current.y) * 100 / Math.max(1, current.bounds.height), current.resize));
  }
  function end(event) {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    event.preventDefault(); event.stopPropagation(); drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    void onCommit();
  }
  function keyboard(event, resize) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const step = event.shiftKey ? 5 : 1;
    onChange(id, transform(measure(event.currentTarget).rect, event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
      event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0, resize));
    void onCommit();
  }
  const events = resize => ({ onPointerDown: event => start(event, resize), onPointerMove: move, onPointerUp: end,
    onPointerCancel: end, onLostPointerCapture: end, onKeyDown: event => keyboard(event, resize) });
  return <>
    <button type="button" className={styles.moveHandle} aria-label={`Mover ${label}`} title={`Mover ${label} · arraste ou use as setas (Shift: 5%)`} {...events(false)}>↔ {label.toUpperCase()}</button>
    <button type="button" className={styles.resizeHandle} aria-label={`Redimensionar ${label}`} title={`Redimensionar ${label} · arraste ou use as setas (Shift: 5%)`} {...events(true)}>↘</button>
  </>;
}
