'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useControllerSettings } from '@/lib/useControllerSettings';
import styles from './Model3DController.module.css';
import Model3DSplatPreview from './Model3DSplatPreview';

const errors = {
  INVALID_IMAGE: 'Envie uma imagem PNG, JPEG ou WebP válida.', IMAGE_TOO_LARGE: 'A imagem deve ter no máximo 20 MB.',
  TASK_ACTIVE: 'Já existe uma tarefa em andamento. Aguarde ou cancele a tarefa anterior.',
  ADMISSION_BUSY: 'Outra solicitação está sendo salva. Tente novamente.',
  REQUEST_CONFLICT: 'Esta solicitação já está vinculada a outra imagem. Atualize a página.',
  TRELLIS_PAUSED: 'A geração está pausada na configuração do servidor ImaginAR.',
  TRELLIS_ENDPOINT_NOT_CONFIGURED: 'O endpoint ou a chave TRELLIS não está configurado.',
  SUBMISSION_UNCERTAIN_DO_NOT_RETRY: 'O envio ao RunPod ficou sem confirmação. Não envie outra geração antes de conferir a tarefa original no RunPod.',
  GENERATION_TIMEOUT: 'O RunPod excedeu o tempo de espera. O cancelamento foi solicitado.',
  PREPARATION_SERVICE_UNAVAILABLE: 'O serviço local de preparação não iniciou. Confira o ambiente Python do ImaginAR.',
  LOCAL_PROCESS_FAILED: 'A renderização ou montagem do vídeo falhou. O modelo permanece salvo; use Retomar vídeo.',
  LOCAL_TOOL_UNAVAILABLE: 'Blender, FFmpeg ou FFprobe não está disponível no servidor.',
  LOCAL_STORAGE_FAILED: 'Não foi possível acessar as tarefas locais. Confira o processo e o diretório de armazenamento.',
  GHCR_IMAGE_PULL_DENIED: 'O RunPod não conseguiu baixar a imagem privada do gerador no GHCR. Corrija a credencial de registro do endpoint antes de gerar novamente. A tentativa foi cancelada.',
  RUNPOD_WORKER_UNHEALTHY: 'O worker falhou durante a inicialização. A tentativa foi cancelada. Confira o diagnóstico e os logs no RunPod.',
  GENERATION_CANCEL_PENDING: 'O cancelamento no RunPod ficou sem confirmação. Use Cancelar tarefa novamente e confira o job original no RunPod antes de outra geração.',
  GENERATION_UNAVAILABLE: 'A geração está bloqueada pelo diagnóstico. Corrija o acesso à imagem privada do worker e verifique novamente antes de enviar outra imagem.',
  RUNPOD_409: 'O RunPod rejeitou o envio por conflito de configuração. A geração não foi reenviada. Confira o diagnóstico do endpoint.',
  RUNPOD_ADMISSION_PAUSED: 'O serviço de execução ainda vê o endpoint pausado após a ativação. A geração não foi enviada.',
  RUNPOD_ADMISSION_UNVERIFIED: 'Não foi possível confirmar a ativação no serviço de execução. A geração não foi enviada.',
  TRELLIS_STAGE_TIMEOUT: 'A fase de geração excedeu o limite local de tempo e o job foi cancelado. Não houve nova inferência.',
  LOCAL_SPLAT_UNAVAILABLE: 'O SHARP local não está pronto. Confira a instalação no diagnóstico e verifique novamente.',
  LOCAL_OBJECT_UNAVAILABLE: 'O gerador de objetos completos não está pronto. Confira a instalação no diagnóstico e verifique novamente.',
  LOCAL_OBJECT_BACKGROUND_FAILED: 'Não foi possível isolar o objeto. Use uma foto com fundo simples ou um PNG com transparência.',
  LOCAL_OBJECT_SURFACE_INVALID: 'O modelo não produziu uma superfície fechada válida. Tente uma foto com o objeto inteiro e bem iluminado.',
  LOCAL_SPLAT_FAILED: 'A conversão local falhou. Tente uma imagem menor ou retome a tarefa.',
  LOCAL_SPLAT_OUT_OF_MEMORY: 'O Mac ficou sem memória para esta conversão. Feche aplicativos pesados e retome a tarefa.',
  LOCAL_SPLAT_TIMEOUT: 'A conversão local excedeu 30 minutos e foi interrompida. Você pode retomar a tarefa.',
  IMAGE_DIMENSIONS_TOO_LARGE: 'Use uma imagem de até 40 megapixels.',
  LOCAL_SPLAT_VIDEO_FAILED: 'O vídeo local falhou. O splat está salvo; use Retomar vídeo para repetir apenas a renderização.',
  DOWNLOADS_SAVE_FAILED: 'O MP4 está pronto, mas não foi possível salvá-lo em Downloads. Confira a permissão da pasta e retome a tarefa; o vídeo também pode ser baixado aqui.',
};
const labels = { queued: 'Na fila', preparing: 'Preparando imagem', generating: 'Gerando modelo 3D', rendering: 'Renderizando vídeo', encoding: 'Montando MP4', saving: 'Salvando em Downloads', done: 'Concluído', failed: 'Falhou', cancelled: 'Cancelado', interrupted: 'Processo interrompido' };
const stages = { QUEUED: 'Aguardando processamento', PREPROCESSING: 'Preparando a imagem', 'STARTING GPU': 'Iniciando a GPU sob demanda. Essa etapa pode levar alguns minutos.', 'LOADING MODEL': 'Carregando o gerador', 'GENERATING 3D': 'Construindo a geometria 3D', TEXTURING: 'Aplicando as texturas', EXPORTING: 'Exportando o modelo', POSTPROCESSING: 'Finalizando o modelo', OPTIMIZING: 'Otimizando o arquivo', 'ANALYZING GEOMETRY': 'Conferindo a geometria', UPLOADING: 'Recebendo os arquivos gerados', VALIDATING: 'Validando o modelo', DONE: 'Modelo 3D gerado' };
const message = code => errors[code] || `A tarefa parou (${code}). Consulte o diagnóstico abaixo. Nenhum novo envio é feito automaticamente.`;
const pendingKey = 'caixa-preta:model-3d-request';
function duration(seconds) { return seconds < 120 ? `${Math.ceil(seconds)} s` : `${Math.ceil(seconds / 60)} min`; }
function estimateText(estimate) { return estimate ? `${duration(estimate.minSeconds)} a ${duration(estimate.maxSeconds)}` : 'Calculando…'; }
function taskTiming(task) {
  if (task.durationSeconds) return `Tempo real: ${duration(task.durationSeconds)}.`;
  if (!task.startedAt || ['failed', 'cancelled'].includes(task.status)) return `Previsão: ${estimateText(task.estimate)}.`;
  const elapsed = Math.max(0, (Date.now() - Date.parse(task.startedAt)) / 1000);
  if (!task.estimate) return `Decorrido: ${duration(elapsed)}.`;
  const remaining = task.estimate.maxSeconds - elapsed;
  return `Decorrido: ${duration(elapsed)}. ${remaining > 0 ? `Previsão restante: ${estimateText({ minSeconds: Math.max(0, task.estimate.minSeconds - elapsed), maxSeconds: remaining })}.` : 'Acima da previsão inicial; o processamento continua.'}`;
}

export default function Model3DController() {
  const [image, setImage] = useState(null), [preview, setPreview] = useState('');
  const [tasks, setTasks] = useState([]), [diagnostic, setDiagnostic] = useState(null);
  const [engine, setEngine] = useState('object-local');
  const local = engine !== 'trellis-runpod', object = engine === 'object-local';
  const preferences = useControllerSettings('model-3d');
  const { preset, removeBackground } = preferences.settings;
  const [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(false), [checking, setChecking] = useState(false);
  const [error, setError] = useState(''), [connectionError, setConnectionError] = useState('');
  const requestRef = useRef(null), uploadInput = useRef(null), diagnosticRequest = useRef(0);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/modelo-3d', { cache: 'no-store' });
      const data = await response.json(); if (!response.ok) throw Error(data.error);
      setTasks(data.tasks); setConnectionError('');
    } catch { setConnectionError('Sem conexão com as tarefas. Tentando novamente; não reenvie a geração.'); }
  }, []);
  const check = useCallback(async () => {
    const serial = ++diagnosticRequest.current;
    setChecking(true);
    try {
      const response = await fetch(`/api/modelo-3d?diagnostico&engine=${engine}`, { cache: 'no-store' });
      const data = await response.json(); if (!response.ok) throw Error(data.error);
      if (serial === diagnosticRequest.current) setDiagnostic(data);
    } catch { if (serial === diagnosticRequest.current) setDiagnostic({ ready: false, checks: [{ label: 'Servidor', ok: false, message: 'Não foi possível obter o diagnóstico.' }] }); }
    finally { if (serial === diagnosticRequest.current) setChecking(false); }
  }, [engine]);
  const localCompleted = tasks.filter(t => t.engine === engine && t.status === 'done').length;
  useEffect(() => { refresh(); const timer = setInterval(refresh, 2500); return () => clearInterval(timer); }, [refresh]);
  useEffect(() => { check(); }, [check, localCompleted]);
  useEffect(() => {
    if (!image) { setPreview(''); return; }
    const url = URL.createObjectURL(image); setPreview(url); return () => URL.revokeObjectURL(url);
  }, [image]);
  async function submit(event) {
    event.preventDefault(); if (!image || busy) return;
    setBusy(true); setError('');
    try {
      // Persist before HTTP: retrying a lost response reuses the same request.
      const fingerprint = `${engine}:${image.name}:${image.size}:${image.lastModified}:${local ? '' : `${preset}:${removeBackground}`}`;
      let saved;
      try { saved = JSON.parse(localStorage.getItem(pendingKey)); } catch { saved = null; }
      const id = requestRef.current || (saved?.fingerprint === fingerprint ? saved.id : crypto.randomUUID());
      requestRef.current = id;
      localStorage.setItem(pendingKey, JSON.stringify({ id, fingerprint }));
      const form = new FormData(); form.set('image', image); form.set('requestId', id); form.set('preset', preset);
      form.set('engine', engine); form.set('removeBackground', object || (!local && removeBackground) ? 'yes' : 'no'); form.set('confirmCost', confirmed ? 'yes' : 'no');
      const response = await fetch('/api/modelo-3d', { method: 'POST', body: form });
      const data = await response.json(); if (!response.ok) throw Error(data.error);
      requestRef.current = null; localStorage.removeItem(pendingKey); setImage(null); setConfirmed(false);
      if (uploadInput.current) uploadInput.current.value = '';
      await refresh();
    } catch (err) { setError(err.message === 'Failed to fetch' ? 'O envio ficou sem resposta. Tente novamente com a mesma imagem; a solicitação será reaproveitada.' : message(err.message)); }
    finally { setBusy(false); }
  }
  async function act(id, action) {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/modelo-3d', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action }) });
      const data = await response.json(); if (!response.ok) throw Error(data.error);
      await refresh();
    } catch (err) { setError(message(err.message)); } finally { setBusy(false); }
  }
  const active = tasks.some(t => t.canCancel || !['done', 'failed', 'cancelled'].includes(t.status));
  function chooseEngine(value) { setEngine(value); setDiagnostic(null); requestRef.current = null; setConfirmed(false); }
  return <main className={styles.main}>
    <header><span className={styles.eyebrow}>PRODUÇÃO · CAIXA PRETA</span><h1>modelo-3D</h1><p>Uma foto → objeto com volume estimado → Gaussian Splat e vídeo 360°, neste Mac.</p></header>
    <div className={styles.columns}>
      <form className={styles.card} onSubmit={submit}>
        <h2>Nova geração</h2>
        <fieldset className={styles.engines}><legend>Onde gerar</legend>
          <label><input type="radio" name="engine" value="object-local" checked={object} onChange={() => chooseEngine('object-local')} />Neste Mac · objeto 360°</label>
          <label><input type="radio" name="engine" value="sharp-local" checked={engine === 'sharp-local'} onChange={() => chooseEngine('sharp-local')} />Neste Mac · Gaussian Splat</label>
          <label><input type="radio" name="engine" value="trellis-runpod" checked={!local} onChange={() => chooseEngine('trellis-runpod')} />RunPod · modelo GLB + vídeo</label>
        </fieldset>
        <label className={styles.upload}>Imagem de referência<input ref={uploadInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { setImage(e.target.files?.[0] || null); requestRef.current = null; setError(''); }} required /><small>PNG, JPEG ou WebP · até 20 MB. Prefira um objeto inteiro e bem iluminado.</small></label>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview && <img className={styles.preview} src={preview} alt="Imagem de referência selecionada" />}
        {!local && <><label>Qualidade<select value={preset} disabled={!preferences.ready} onChange={e => { preferences.change({ preset: e.target.value }); requestRef.current = null; }}><option value="draft">Rápida · 512 · recomendada</option><option value="standard">Padrão · 1024 · mais demorada</option><option value="high">Alta · 1536 · mais demorada</option></select></label>
        <label className={styles.check}><input type="checkbox" checked={removeBackground} disabled={!preferences.ready} onChange={e => { preferences.change({ removeBackground: e.target.checked }); requestRef.current = null; }} />Remover o fundo da imagem antes de gerar</label></>}
        {preferences.error ? <p role="alert">{preferences.error}</p> : null}
        {local ? <>
          <div className={styles.estimate} aria-label="Previsão de tempo"><strong>Previsão: {estimateText(diagnostic?.estimate)}</strong>
            <p>{diagnostic?.estimate?.basis === 'measured' ? `Baseada em ${diagnostic.estimate.samples} conversão(ões) neste Mac. O tempo varia com o uso da máquina.` : 'Estimativa inicial; será ajustada após as primeiras conversões neste Mac.'}</p></div>
          <p className={styles.note}>{object ? 'Objeto 360° · TripoSR · gratuito e local. Isola o objeto e estima uma superfície fechada, incluindo laterais e verso; converte essa superfície em Gaussian Splats e também entrega GLB.' : 'SHARP da Apple · foto com profundidade para explorar vistas próximas da original; adequado a cenas e plateias.'} Sem RunPod e sem cobrança de GPU na nuvem. Após a instalação, a imagem e o processamento ficam neste computador. O Mac deve permanecer ligado; você pode fechar esta aba.</p>
          <p className={styles.note}>Gera o Gaussian Splat e um MP4 em loop: giro de 360° no eixo Y · fundo preto · 1920×1080 · 30 fps · 20 segundos · sem áudio. O vídeo é salvo automaticamente na pasta Downloads deste Mac.</p>
          <p className={styles.note}>{object ? 'Uma foto só. O volume e as partes ocultas são estimados: formato, detalhes e cores do verso podem diferir do objeto real. Prefira um objeto isolado, inteiro e bem iluminado.' : 'SHARP não completa o objeto inteiro. Num giro de 360°, o verso e as laterais podem ficar finos, abertos ou distorcidos.'}</p>
          {object ? <p className={styles.note}>TripoSR · código e pesos com licença MIT. <a href="https://github.com/VAST-AI-Research/TripoSR" target="_blank" rel="noreferrer">Sobre o modelo</a>.</p> : <p className={styles.note}>O modelo SHARP tem licença para pesquisa não comercial. <a href="https://github.com/apple-aiml-research/ml-sharp/blob/main/LICENSE_MODEL" target="_blank" rel="noreferrer">Termos da Apple</a>.</p>}
        </> : <><p className={styles.note}>MP4: 1920×1080 · 30 fps · 20 segundos · sem áudio. O fundo do vídeo será sempre preto. Você pode fechar esta aba e voltar depois.</p>
        <label className={styles.check}><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />Autorizar esta geração no RunPod, com cobrança de GPU na conta configurada.</label></>}
        <button type="submit" disabled={!image || (!local && !confirmed) || busy || active || checking || !diagnostic?.ready}>{busy ? 'Enviando…' : local ? 'Gerar 3D neste Mac' : 'Gerar modelo + vídeo'}</button>
        {active && <p className={styles.note}>Uma tarefa por vez. Acompanhe o andamento ao lado.</p>}
        {!diagnostic?.ready && <p className={styles.note}>A geração será liberada quando o diagnóstico estiver pronto.</p>}
      </form>
      <section className={styles.card} aria-label="Tarefas de geração"><h2>Suas gerações</h2>
        {connectionError && <p role="alert" className={styles.error}>{connectionError}</p>}
        {!tasks.length && <p className={styles.note}>Os modelos e vídeos gerados aparecerão aqui.</p>}
        {tasks.map(task => <article className={styles.task} key={task.id}>
          <div className={styles.taskHeading}><strong>{task.name}</strong><span>{labels[task.status] || task.status}</span></div>
          <p>{task.engine === 'object-local' ? 'Neste Mac · objeto 360° · volume e verso estimados' : task.engine === 'sharp-local' ? 'Neste Mac · Gaussian Splat' : 'RunPod · GLB + vídeo'}</p>
          <p role="status">{({ 'LOADING LOCAL MODEL': 'Carregando SHARP na memória do Mac', 'GENERATING LOCAL SPLAT': 'Gerando Gaussian Splat neste Mac', 'EXPORTING LOCAL SPLAT': 'Salvando o Gaussian Splat', 'LOADING OBJECT MODEL': 'Carregando o gerador de objetos no Mac', 'GENERATING OBJECT VOLUME': 'Estimando volume, laterais e verso', 'EXTRACTING OBJECT SURFACE': 'Construindo e conferindo a superfície fechada' })[task.detail] || stages[task.detail] || task.detail}</p>
          {['sharp-local', 'object-local'].includes(task.engine) && <p>{taskTiming(task)}</p>}
          {task.savedToDownloads && <p>Salvo em Downloads: {task.downloadName}</p>}
          {task.status === 'rendering' && <><progress value={task.frame} max={task.frames} aria-label="Renderização do vídeo" /><small>{task.frame} / {task.frames} quadros</small></>}
          {task.error && <p className={styles.error}>{message(task.error)}</p>}
          {task.failedStage && <p className={styles.error}>Fase interrompida: {stages[task.failedStage] || task.failedStage}</p>}
          {task.submissionRejection && <p className={styles.error}>Resposta do serviço: {task.submissionRejection.reason} · HTTP {task.submissionRejection.httpStatus}</p>}
          {task.videoUrl && <video className={styles.video} src={task.videoUrl} controls loop muted playsInline preload="metadata" />}
          {task.splatUrl && <Model3DSplatPreview task={task} />}
          <div className={styles.actions}>
            {task.modelUrl && <a href={`${task.modelUrl}?download`}>Baixar modelo GLB</a>}
            {task.videoUrl && <a href={`${task.videoUrl}?download`}>Baixar vídeo MP4</a>}
            {task.plyUrl && <a href={`${task.plyUrl}?download`}>Baixar Gaussian PLY</a>}
            {task.splatUrl && <a href={`${task.splatUrl}?download`}>Baixar SPLAT</a>}
            {task.canMakeVideo && <button type="button" disabled={busy || active} onClick={() => act(task.id, 'render-video')}>Gerar vídeo 360°</button>}
            {task.canResume && <button type="button" disabled={busy} onClick={() => act(task.id, 'resume')}>{task.modelReady || task.splatUrl ? 'Retomar vídeo' : 'Retomar tarefa'}</button>}
            {task.canCancel && <button type="button" disabled={busy} onClick={() => act(task.id, 'cancel')}>Cancelar tarefa</button>}
          </div>
        </article>)}
      </section>
    </div>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <section className={styles.card} aria-label="Diagnóstico da geração"><div className={styles.taskHeading}><h2>Diagnóstico</h2><button type="button" onClick={check} disabled={checking}>{checking ? 'Verificando…' : 'Verificar novamente'}</button></div>
      <p className={styles.note}>{local ? 'Verifica a instalação local e consulta os tempos medidos. Nenhuma imagem é enviada para um serviço externo.' : 'Esta verificação não envia uma geração nem ativa uma GPU. Acesso à imagem privada do worker só é confirmado na inicialização dele.'}</p>
      {diagnostic?.checks.map(item => <p className={styles.diagnostic} key={item.label} data-ok={item.ok}><strong>{item.ok ? '✓' : '!'} {item.label}</strong>{item.message && <span>{item.message}</span>}</p>)}
    </section>
  </main>;
}
