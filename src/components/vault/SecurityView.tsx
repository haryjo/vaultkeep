"use client";

import { useMemo, useState } from "react";
import { ShieldAlert, Repeat2, ShieldCheck, Search, Loader2 } from "lucide-react";
import { Gauge } from "@/components/ui/Gauge";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { analyzeVault, scoreLabel, checkBreached } from "@/lib/security";
import type { VaultItem } from "@/lib/types";

export function SecurityView({
  items,
  onOpen,
}: {
  items: VaultItem[];
  onOpen: (item: VaultItem) => void;
}) {
  const { notify } = useToast();
  const audit = useMemo(() => analyzeVault(items), [items]);
  const [breaches, setBreaches] = useState<Record<string, number>>({});
  const [checking, setChecking] = useState(false);

  const scoreColor =
    audit.score >= 90
      ? "var(--success)"
      : audit.score >= 40
        ? "#c2924a"
        : "var(--danger)";

  const runBreachCheck = async () => {
    setChecking(true);
    const result: Record<string, number> = {};
    // Vérifie chaque mot de passe unique une seule fois.
    const seen = new Set<string>();
    try {
      for (const item of items) {
        if (!item.password || seen.has(item.password)) continue;
        seen.add(item.password);
        try {
          const count = await checkBreached(item.password);
          if (count > 0) result[item.password] = count;
        } catch {
          /* on continue malgré un échec ponctuel */
        }
      }
      setBreaches(result);
      const n = items.filter((i) => result[i.password]).length;
      notify(n === 0 ? "Aucune fuite detectee" : `${n} entree(s) compromise(s)`, n === 0 ? "success" : "error");
    } finally {
      setChecking(false);
    }
  };

  const breached = items.filter((i) => i.password && breaches[i.password]);

  return (
    <div className="space-y-6">
      {/* En-tête score */}
      <div className="flex flex-col items-center gap-5 rounded-card border border-[var(--border)] bg-[var(--surface)] p-6 sm:flex-row sm:items-center sm:gap-7">
        <Gauge
          value={audit.score}
          label={`${audit.score}`}
          sublabel="/ 100"
          color={scoreColor}
          size={104}
        />
        <div className="text-center sm:text-left">
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Sante du coffre : {scoreLabel(audit.score)}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {audit.total} mot{audit.total > 1 ? "s" : ""} de passe analyse
            {audit.total > 1 ? "s" : ""}. {audit.weak.length} faible
            {audit.weak.length > 1 ? "s" : ""}, {audit.reused.length} reutilise
            {audit.reused.length > 1 ? "s" : ""}.
          </p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-3"
            loading={checking}
            onClick={runBreachCheck}
          >
            {!checking && <Search className="h-4 w-4" />}
            Verifier les fuites connues
          </Button>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
        La verification des fuites utilise le k-anonymat de Have I Been Pwned :
        seuls les 5 premiers caracteres de l'empreinte SHA-1 sont transmis, jamais
        le mot de passe.
      </p>

      {breached.length > 0 && (
        <Section
          icon={<ShieldAlert className="h-4 w-4 text-[var(--danger)]" />}
          title="Compromis dans des fuites"
          items={breached}
          onOpen={onOpen}
          badge={(i) => `${breaches[i.password]?.toLocaleString("fr-FR")} fois`}
          badgeClass="text-[var(--danger)]"
        />
      )}

      {audit.weak.length > 0 && (
        <Section
          icon={<ShieldAlert className="h-4 w-4 text-amber-500" />}
          title="Mots de passe faibles"
          items={audit.weak}
          onOpen={onOpen}
        />
      )}

      {audit.reused.length > 0 && (
        <Section
          icon={<Repeat2 className="h-4 w-4 text-amber-500" />}
          title="Mots de passe reutilises"
          items={audit.reused}
          onOpen={onOpen}
        />
      )}

      {audit.weak.length === 0 &&
        audit.reused.length === 0 &&
        breached.length === 0 && (
          <div className="grid place-items-center rounded-card border border-dashed border-[var(--border)] py-14 text-center">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-[var(--success)]/10 text-[var(--success)]">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <p className="text-sm font-medium text-[var(--text)]">
              Aucun probleme detecte
            </p>
            <p className="mt-1 max-w-xs text-sm text-[var(--text-muted)]">
              Vos mots de passe sont robustes et uniques. Continuez ainsi.
            </p>
          </div>
        )}
    </div>
  );
}

function Section({
  icon,
  title,
  items,
  onOpen,
  badge,
  badgeClass,
}: {
  icon: React.ReactNode;
  title: string;
  items: VaultItem[];
  onOpen: (item: VaultItem) => void;
  badge?: (item: VaultItem) => string;
  badgeClass?: string;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        {icon}
        <h3 className="text-sm font-medium text-[var(--text)]">{title}</h3>
        <span className="text-xs text-[var(--text-muted)]">({items.length})</span>
      </div>
      <div className="space-y-1.5">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => onOpen(item)}
            className="flex w-full items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)]"
          >
            <Avatar name={item.name} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-[var(--text)]">
                {item.name}
              </span>
              <span className="block truncate text-xs text-[var(--text-muted)]">
                {item.username || item.url}
              </span>
            </span>
            {badge && (
              <span className={`text-xs font-medium ${badgeClass ?? "text-[var(--text-muted)]"}`}>
                {badge(item)}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
