"use client";

import { useEffect, useRef, useState } from "react";
import { normalizeGlobalVolume } from "@/lib/globalVolume";
import { subscribePublicRealtime } from "@/lib/publicRealtime";
import { robotSoundEngine } from "@/lib/robot-sound/RobotSoundEngine";
import styles from "./ControllerAudioOutput.module.css";

export default function ControllerAudioOutput() {
  const [status, setStatus] = useState("LOCKED");
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(false);
  const volume = useRef(1);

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
      if (!(await robotSoundEngine.reconnectOutput()) && mounted.current) {
        setError("Clique em ATIVAR ÁUDIO para liberar esta janela.");
      }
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
    <aside className={styles.output} aria-label="Saída de áudio do controller" data-audio-status={status}>
      <output className={styles.status} aria-live="polite">{description}</output>
      <div className={styles.actions}>
        <button type="button" disabled={!ready || pending || unavailable} onClick={() => void activateAndTest()}>
          {running ? "TESTAR ÁUDIO" : "ATIVAR ÁUDIO"}
        </button>
        <button type="button" disabled={!ready || pending || unavailable} onClick={() => void reconnect()}>
          RECONECTAR ÁUDIO
        </button>
      </div>
      {error ? <small role="alert">{error}</small> : null}
    </aside>
  );
}
