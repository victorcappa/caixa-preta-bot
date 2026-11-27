"use client";

import { useEffect, useId, useRef, useState } from "react";
import { normalizeGlobalVolume } from "@/lib/globalVolume";
import { subscribePublicRealtime } from "@/lib/publicRealtime";
import { robotSoundEngine } from "@/lib/robot-sound/RobotSoundEngine";
import { reconnectControllerMicrophone } from "@/lib/controllerMicrophone";
import styles from "./ControllerAudioOutput.module.css";

function clampPosition(position, control) {
  const { width, height } = control.getBoundingClientRect();
  return {
    left: Math.max(0, Math.min(position.left, window.innerWidth - width)),
    top: Math.max(0, Math.min(position.top, window.innerHeight - height))
  };
}

export default function ControllerAudioOutput() {
  const [status, setStatus] = useState("LOCKED");
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [position, setPosition] = useState(null);
  const [dragging, setDragging] = useState(false);
  const controlRef = useRef(null);
  const dragRef = useRef(null);
  const mounted = useRef(false);
  const volume = useRef(1);
  const detailsId = useId();

  useEffect(() => {
    function keepOnScreen() {
      setPosition(current => current && clampPosition(current, controlRef.current));
    }
    keepOnScreen();
    window.addEventListener("resize", keepOnScreen);
    return () => window.removeEventListener("resize", keepOnScreen);
  }, [collapsed]);

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const rect = controlRef.current.getBoundingClientRect();
    dragRef.current = { pointerId: event.pointerId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function moveDrag(event) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPosition(clampPosition({ left: event.clientX - drag.offsetX, top: event.clientY - drag.offsetY }, controlRef.current));
  }

  function endDrag(event) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function moveWithKeyboard(event) {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = controlRef.current.getBoundingClientRect();
    const step = event.shiftKey ? 40 : 10;
    setPosition(clampPosition({ left: rect.left + direction[0] * step, top: rect.top + direction[1] * step }, controlRef.current));
  }

  useEffect(() => {
    mounted.current = true;
    let resetSequence = null;
    let settingsSignature = "";
    const disarmUnlock = robotSoundEngine.armAutoUnlock();
    const disarmRelay = robotSoundEngine.armAudioRelay({ sink: true });
    const unsubscribeStatus = robotSoundEngine.subscribeStatus(setStatus);
    const unsubscribeState = subscribePublicRealtime(({ state }) => {
      if (!state?.robotSound) return;
      volume.current = normalizeGlobalVolume(state.globalVolume, 1);
      robotSoundEngine.setGlobalVolume(volume.current);
      const signature = JSON.stringify(state.robotSound);
      if (signature !== settingsSignature) {
        settingsSignature = signature;
        robotSoundEngine.setSettings(state.robotSound);
      }
      setReady(true);
      setMuted(!state.robotSound.enabled || state.robotSound.masterVolume === 0 || volume.current === 0);
      const nextReset = Number(state.robotSound.outputResetSequence || 0);
      if (resetSequence !== null && nextReset !== resetSequence) {
        void robotSoundEngine.reconnectOutput();
      }
      resetSequence = nextReset;
    });

    return () => {
      mounted.current = false;
      unsubscribeState();
      unsubscribeStatus();
      disarmRelay();
      disarmUnlock();
    };
  }, []);

  async function activateAndTest() {
    setPending(true);
    setError("");
    try {
      const unlocked = await robotSoundEngine.unlock();
      if (!unlocked) {
        if (mounted.current) setError("Clique novamente para liberar o áudio nesta janela.");
        return;
      }
      if (robotSoundEngine.settings.enabled && robotSoundEngine.settings.masterVolume > 0 && volume.current > 0) {
        robotSoundEngine.attention({ localOnly: true });
      }
    } catch {
      if (mounted.current) setError("Não foi possível ativar a saída. Tente reconectar o áudio.");
    } finally {
      if (mounted.current) setPending(false);
    }
  }

  async function reconnect() {
    setPending(true);
    setError("");
    try {
      const microphone = reconnectControllerMicrophone();
      const output = robotSoundEngine.reconnectOutput();
      if (!(await output) && mounted.current) {
        setError("Clique em ATIVAR ÁUDIO para liberar esta janela.");
      }
      await microphone;
    } catch {
      if (mounted.current) setError("Não foi possível reconectar a saída de áudio.");
    } finally {
      if (mounted.current) setPending(false);
    }
  }

  const running = status === "RUNNING";
  const unavailable = status === "UNSUPPORTED";
  const description = !ready ? "CONECTANDO" : muted ? "SEM SOM · VOLUME OU ROBÔ DESLIGADO" : running ? "ÁUDIO LIBERADO" : unavailable ? "ÁUDIO INDISPONÍVEL" : "ÁUDIO AGUARDANDO ATIVAÇÃO";

  return (
    <aside className={styles.output} aria-label="Saída de áudio do controller" data-audio-status={status} data-collapsed={collapsed}
      ref={controlRef} style={position ? { ...position, bottom: "auto" } : undefined}>
      <div className={styles.header}>
      <button type="button" className={styles.dragHandle} aria-label="Mover controle de áudio"
        title="Arraste para mover ou use as setas do teclado" data-dragging={dragging}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag}
        onPointerCancel={endDrag} onLostPointerCapture={endDrag} onKeyDown={moveWithKeyboard}>
        <span aria-hidden="true">⠿</span> <output className={styles.status} aria-live="polite">{description}</output>
      </button>
      <button type="button" className={styles.toggle} aria-label={collapsed ? "Expandir menu de teste de som" : "Recolher menu de teste de som"}
        aria-expanded={!collapsed} aria-controls={detailsId} onClick={() => setCollapsed(current => !current)}>
        <span aria-hidden="true">{collapsed ? "+" : "−"}</span>
      </button>
      </div>
      <div id={detailsId} className={styles.details} hidden={collapsed}>
      <div className={styles.actions}>
        <button type="button" disabled={!ready || pending || unavailable} onClick={() => void activateAndTest()}>
          {running ? "TESTAR ÁUDIO" : "ATIVAR ÁUDIO"}
        </button>
        <button type="button" disabled={!ready || pending || unavailable} onClick={() => void reconnect()}>
          RECONECTAR ÁUDIO
        </button>
      </div>
      {error ? <small role="alert">{error}</small> : null}
      </div>
    </aside>
  );
}
