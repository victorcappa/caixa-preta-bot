"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { normalizeControllerSettings } from "./controllerSettingsSchema.js";
import { createSettingsSaveQueue } from "./settingsSaveQueue.js";

function confirmedSettings(scope, value, patch) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("O servidor não retornou os ajustes deste controle.");
  const normalized = normalizeControllerSettings(scope, value);
  const expected = normalizeControllerSettings(scope, { ...value, ...patch });
  if (patch && Object.keys(patch).some(key => Object.hasOwn(normalized, key)
    && (!Object.hasOwn(value, key) || value[key] !== expected[key]))) {
    throw new Error("O servidor não confirmou os ajustes. Os valores escolhidos continuam neste controle.");
  }
  return normalized;
}

export function useControllerSettings(scope) {
  const [settings, setSettings] = useState(() => normalizeControllerSettings(scope)), [ready, setReady] = useState(false), [error, setError] = useState("");
  const mounted = useRef(false);
  const queue = useMemo(() => createSettingsSaveQueue({
    save: async patch => {
      const response = await fetch("/api/controller-settings", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, patch }), keepalive: true });
      const result = await response.json(); if (!response.ok) throw new Error(result?.error || "Não foi possível salvar os ajustes.");
      return confirmedSettings(scope, result?.settings, patch);
    }, onStatus: (status, failure) => { if (mounted.current) setError(status === "error" ? failure.message : ""); }
  }), [scope]);
  useEffect(() => {
    mounted.current = true;
    fetch(`/api/controller-settings?scope=${encodeURIComponent(scope)}`, { cache: "no-store" })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data?.error || "Não foi possível carregar os ajustes."); return confirmedSettings(scope, data?.settings); })
      .then(value => { if (mounted.current) { setSettings(value); setReady(true); } })
      .catch(failure => { if (mounted.current) setError(failure.message); });
    const flush = () => void queue.flush(); window.addEventListener("pagehide", flush);
    return () => { mounted.current = false; window.removeEventListener("pagehide", flush); flush(); };
  }, [scope, queue]);
  const change = useCallback(patch => { if (!ready) return; setSettings(value => normalizeControllerSettings(scope, { ...value, ...patch })); queue.enqueue(patch); }, [scope, ready, queue]);
  return { settings, ready, error, change };
}
