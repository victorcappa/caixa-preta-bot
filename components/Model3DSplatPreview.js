'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './Model3DController.module.css';

export default function Model3DSplatPreview({ task }) {
  const host = useRef(null), viewer = useRef(null);
  const [open, setOpen] = useState(false), [status, setStatus] = useState('');
  const { fovY, depth, aspect } = task.splatInfo || {};
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController(); let disposed = false;
    setStatus('Carregando prévia 3D…');
    import('@/lib/model-3d/splatViewer').then(async ({ createSplatViewer }) => {
      if (disposed) return;
      const result = await createSplatViewer(host.current, task.splatUrl, { fovY, depth, aspect }, controller.signal);
      if (disposed) result?.dispose();
      else { viewer.current = result; setStatus('Prévia simplificada. Arraste para explorar pequenos deslocamentos da câmera; os downloads contêm o splat completo.'); }
    }).catch(error => { if (error.name !== 'AbortError' && !disposed) setStatus('Não foi possível abrir a prévia WebGL. O splat continua disponível para download.'); });
    return () => { disposed = true; controller.abort(); viewer.current?.dispose(); viewer.current = null; };
  }, [open, task.splatUrl, fovY, depth, aspect]);
  return <div>
    <div className={styles.actions}><button type="button" onClick={() => setOpen(!open)}>{open ? 'Fechar prévia 3D' : 'Abrir prévia 3D'}</button>
      {open && <button type="button" onClick={() => viewer.current?.reset()}>Centralizar vista</button>}</div>
    {open && <><div ref={host} className={styles.splatPreview} style={{ aspectRatio: task.splatInfo?.aspect || 1.5 }} /><p role="status">{status}</p></>}
  </div>;
}
