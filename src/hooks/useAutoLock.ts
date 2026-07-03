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
  const lastActivity = useRef<number>(0);

  useEffect(() => {
    if (!unlocked) return;

    const reset = () => {
      lastActivity.current = Date.now();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(lock, timeoutMs);
    };
    // Les minuteries sont suspendues quand l'appareil est en veille : au retour
    // sur l'onglet, on vérifie le temps réellement écoulé.
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActivity.current >= timeoutMs) lock();
      else reset();
    };

    reset();
    ACTIVITY_EVENTS.forEach((e) =>
      window.addEventListener(e, reset, { passive: true }),
    );
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onVisibility);

    return () => {
      window.clearTimeout(timer.current);
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, reset));
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onVisibility);
    };
  }, [unlocked, lock, timeoutMs]);
}
