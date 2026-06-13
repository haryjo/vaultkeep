"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Copy } from "lucide-react";
import {
  DEFAULT_GENERATOR_OPTIONS,
  generateSecret,
  type GeneratorOptions,
} from "@/lib/password";
import { copyWithAutoClear } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { StrengthBar } from "./StrengthBar";
import { useToast } from "@/components/ui/Toast";

const CHAR_TOGGLES: {
  key: "uppercase" | "lowercase" | "numbers" | "symbols";
  label: string;
}[] = [
  { key: "uppercase", label: "ABC" },
  { key: "lowercase", label: "abc" },
  { key: "numbers", label: "123" },
  { key: "symbols", label: "#$&" },
];

export function PasswordGenerator({
  onUse,
}: {
  onUse?: (password: string) => void;
}) {
  const { notify } = useToast();
  const [options, setOptions] = useState<GeneratorOptions>(
    DEFAULT_GENERATOR_OPTIONS,
  );
  const [value, setValue] = useState("");

  const regenerate = useCallback(() => {
    setValue(generateSecret(options));
  }, [options]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  const isPass = options.mode === "passphrase";
  const charsValid =
    options.uppercase || options.lowercase || options.numbers || options.symbols;

  return (
    <div className="space-y-4 rounded-card border border-[var(--border)] bg-[var(--surface-2)] p-4">
      <div className="flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-sm">
        {(["password", "passphrase"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setOptions((o) => ({ ...o, mode: m }))}
            className={`flex-1 rounded-md py-1.5 font-medium transition-colors ${
              options.mode === m
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {m === "password" ? "Aléatoire" : "Phrase de passe"}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <code className="flex-1 break-all rounded-lg bg-[var(--surface)] px-3 py-2.5 font-mono text-sm text-[var(--text)]">
          {value || "—"}
        </code>
        <Button
          variant="secondary"
          size="icon"
          onClick={regenerate}
          aria-label="Regenerer"
          disabled={!isPass && !charsValid}
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Copier"
          disabled={!value}
          onClick={async () => {
            await copyWithAutoClear(value);
            notify("Copie (efface bientot)");
          }}
        >
          <Copy className="h-4 w-4" />
        </Button>
      </div>

      <StrengthBar password={value} />

      {!isPass ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--text-muted)]">Longueur</span>
            <span className="font-mono text-[var(--text)]">{options.length}</span>
          </div>
          <input
            type="range"
            min={8}
            max={48}
            value={options.length}
            onChange={(e) =>
              setOptions((o) => ({ ...o, length: Number(e.target.value) }))
            }
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border)] accent-[var(--accent)]"
          />
          <div className="grid grid-cols-4 gap-2">
            {CHAR_TOGGLES.map((t) => {
              const active = options[t.key];
              return (
                <button
                  key={t.key}
                  onClick={() =>
                    setOptions((o) => ({ ...o, [t.key]: !o[t.key] }))
                  }
                  className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                      : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                  aria-pressed={active}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--text-muted)]">Nombre de mots</span>
            <span className="font-mono text-[var(--text)]">{options.words}</span>
          </div>
          <input
            type="range"
            min={3}
            max={8}
            value={options.words}
            onChange={(e) =>
              setOptions((o) => ({ ...o, words: Number(e.target.value) }))
            }
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border)] accent-[var(--accent)]"
          />
          <div className="grid grid-cols-2 gap-2">
            <ToggleChip
              active={options.capitalize}
              onClick={() =>
                setOptions((o) => ({ ...o, capitalize: !o.capitalize }))
              }
            >
              Majuscules
            </ToggleChip>
            <ToggleChip
              active={options.includeNumber}
              onClick={() =>
                setOptions((o) => ({ ...o, includeNumber: !o.includeNumber }))
              }
            >
              Chiffre
            </ToggleChip>
          </div>
        </div>
      )}

      {onUse && (
        <Button
          variant="secondary"
          size="sm"
          className="w-full"
          disabled={!value}
          onClick={() => onUse(value)}
        >
          Utiliser ce mot de passe
        </Button>
      )}
    </div>
  );
}

function ToggleChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
        active
          ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
          : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
      }`}
    >
      {children}
    </button>
  );
}
