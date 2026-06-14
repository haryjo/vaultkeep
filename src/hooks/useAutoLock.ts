"use client";

import { useEffect, useRef } from "react";
import { useVaultStore } from "@/store/vault";
import { useSettings } from "@/store/settings";

const ACTIVITY_EVENTS = ["mousedown", "keydown", "touchstart", "scroll"];

/**
 * Verrouille automatiquement le coffre après une période d'inactivité
 * (configurable dans les paramètres) pour protéger un appareil laissé seul.
 */
export function useAutoLock() {
  const lock = useVaultStore((s) => s.lock);
  const unlocked = useVaultStore((s) => s.unlocked);
  const timeoutMs = useSettings((s) => s.autoLockMs);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!unlocked) return;

    const reset = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(lock, timeoutMs);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") reset();
    };

    reset();
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, reset));
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearTimeout(timer.current);
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, reset));
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [unlocked, lock, timeoutMs]);
}
