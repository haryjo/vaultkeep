"use client";

import { useEffect, useState } from "react";
import { Lock, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { StrengthBar } from "./StrengthBar";
import { Logo } from "@/components/ui/Logo";
import { useVaultStore } from "@/store/vault";

export function UnlockScreen({ email }: { email: string }) {
  const { unlock, setupMasterPassword, hasMasterPassword, loading, error } =
    useVaultStore();

  const [mode, setMode] = useState<"loading" | "setup" | "unlock">("loading");
  const [master, setMaster] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    hasMasterPassword().then((has) => setMode(has ? "unlock" : "setup"));
  }, [hasMasterPassword]);

  const submit = async () => {
    setLocalError(null);
    if (mode === "setup") {
      if (master.length < 10) {
        setLocalError("Le mot de passe maitre doit faire au moins 10 caracteres.");
        return;
      }
      if (master !== confirm) {
        setLocalError("Les mots de passe ne correspondent pas.");
        return;
      }
      await setupMasterPassword(master);
    } else {
      await unlock(master);
    }
  };

  if (mode === "loading") {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="vk-fade-in w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--accent)] text-[var(--on-accent)] shadow-sm">
            <ShieldCheck className="h-7 w-7" strokeWidth={1.8} />
          </span>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {mode === "setup" ? "Creez votre mot de passe maitre" : "Coffre verrouille"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
            {mode === "setup"
              ? "Il chiffre tout votre coffre. Il n'est jamais envoye a nos serveurs et ne peut pas etre recupere."
              : `Connecte en tant que ${email}`}
          </p>
        </div>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Field
            label="Mot de passe maitre"
            htmlFor="master"
            hint={mode === "setup" ? "Choisissez une phrase longue et memorable." : undefined}
          >
            <Input
              id="master"
              type="password"
              value={master}
              onChange={(e) => setMaster(e.target.value)}
              autoFocus
              autoComplete={mode === "setup" ? "new-password" : "current-password"}
            />
          </Field>

          {mode === "setup" && (
            <>
              <StrengthBar password={master} />
              <Field label="Confirmez" htmlFor="confirm">
                <Input
                  id="confirm"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                />
              </Field>
            </>
          )}

          {(localError || error) && (
            <p className="text-sm text-[var(--danger)]">{localError || error}</p>
          )}

          <Button type="submit" className="w-full" loading={loading}>
            <Lock className="h-4 w-4" />
            {mode === "setup" ? "Creer le coffre" : "Deverrouiller"}
          </Button>
        </form>

        {mode === "setup" && (
          <p className="mt-5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-3 text-center text-xs leading-relaxed text-[var(--text-muted)]">
            Si vous oubliez ce mot de passe, vos donnees seront definitivement
            inaccessibles. C'est le prix du chiffrement zero-knowledge.
          </p>
        )}
      </div>
    </div>
  );
}
