"use client";

import { useEffect, useState } from 'react';
import { subscribePublicRealtime } from '@/lib/publicRealtime';
import { normalizePublicComposition, publicModuleStyle, publicTextScale } from '@/lib/publicComposition';
import styles from './PublicComposition.module.css';
import PublicModuleLayoutHandles from './PublicModuleLayoutHandles';

export default function PublicModule({ id, elementId, as: Tag = 'div', className = '', style, children, disabled = false, layout, layoutLabel, ...props }) {
  const [composition, setComposition] = useState(() => normalizePublicComposition());
  useEffect(() => disabled ? undefined : subscribePublicRealtime(({ state }) => {
    if (state.operatorPublic) setComposition(normalizePublicComposition(state.operatorPublic.composition));
  }), [disabled]);
  const current = layout?.value || composition;
  const rect = disabled ? null : current.modules[id];
  const editable = !disabled && layout?.editing;
  return <Tag {...props} id={elementId} data-public-module={disabled ? undefined : id} data-module-custom={Boolean(rect)}
    data-layout-editable={editable || undefined}
    className={`${className} ${rect ? styles.module : ''} ${editable ? styles.editable : ''}`} style={{ ...style, ...(editable && !rect ? { position: 'relative' } : {}), ...publicModuleStyle(rect),
      ...(!disabled ? { '--public-text-scale': publicTextScale(current, id) } : {}) }}>{children}
    {editable ? <PublicModuleLayoutHandles id={id} label={layoutLabel} epoch={layout.epoch} onChange={layout.change} onCommit={layout.flush} /> : null}</Tag>;
}
