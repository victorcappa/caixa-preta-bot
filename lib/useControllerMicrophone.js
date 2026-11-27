"use client";

import { useEffect, useState } from "react";
import { controllerMicrophoneSession, reconnectControllerMicrophone } from "./controllerMicrophone";

export function useControllerMicrophone() {
  const [status, setStatus] = useState("requesting");
  useEffect(() => controllerMicrophoneSession().subscribeStatus(setStatus), []);
  return { status, reconnect: reconnectControllerMicrophone,
    activate: () => controllerMicrophoneSession()?.ensure({ gesture: true }) };
}
