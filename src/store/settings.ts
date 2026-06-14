import { create } from "zustand";

const STORAGE_KEY = "vaultkeep.settings";

export interface Settings {
  /** Délai de verrouillage automatique en millisecondes. */
  autoLockMs: number;
  /** Effacement du presse-papier après copie, en millisecondes. */
  clipboardClearMs: number;
}

const DEFAULTS: Settings = {
  autoLockMs: 5 * 60 * 1000,
  clipboardClearMs: 20 * 1000,
};

export const AUTO_LOCK_OPTIONS = [
  { label: "1 minute", value: 60 * 1000 },
  { label: "5 minutes", value: 5 * 60 * 1000 },
  { label: "15 minutes", value: 15 * 60 * 1000 },
  { label: "30 minutes", value: 30 * 60 * 1000 },
];

function load(): Settings {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

interface SettingsState extends Settings {
  set: (patch: Partial<Settings>) => void;
}

export const useSettings = create<SettingsState>((set) => ({
  ...load(),
  set: (patch) =>
    set((state) => {
      const next = { ...state, ...patch };
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            autoLockMs: next.autoLockMs,
            clipboardClearMs: next.clipboardClearMs,
          }),
        );
      } catch {
        /* stockage indisponible — sans gravité */
      }
      return next;
    }),
}));
