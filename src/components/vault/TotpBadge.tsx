"use client";

import { useEffect, useState } from "react";
import { Copy, Timer } from "lucide-react";
import { generateTotp, totpRemaining } from "@/lib/totp";
import { copyWithAutoClear } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

const PERIOD = 30;

/** Affiche le code TOTP courant, rafraîchi chaque seconde, avec décompte. */
export function TotpBadge({ secret }: { secret: string }) {
  const { notify } = useToast();
  const [code, setCode] = useState("------");
  const [remaining, setRemaining] = useState(PERIOD);

  useEffect(() => {
    let active = true;
    const tick = async () => {
      const c = await generateTotp(secret, PERIOD);
      if (active) {
        setCode(c || "------");
        setRemaining(totpRemaining(PERIOD));
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [secret]);

  const formatted = code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
  const pct = (remaining / PERIOD) * 100;

  return (
    <div className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
      <Timer className="h-4 w-4 text-[var(--accent)]" />
      <span className="font-mono text-base tracking-wider text-[var(--text)]">
        {formatted}
      </span>
      <div className="flex items-center gap-2">
        <div className="h-1.5 w-10 overflow-hidden rounded-full bg-[var(--border)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-1000 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="w-5 text-right text-xs tabular-nums text-[var(--text-muted)]">
          {remaining}
        </span>
      </div>
      <button
        onClick={async () => {
          await copyWithAutoClear(code, 0);
          notify("Code copié");
        }}
        className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
        aria-label="Copier le code"
      >
        <Copy className="h-4 w-4" />
      </button>
    </div>
  );
}
