import { cn } from "@/lib/utils";

/** Marque VaultKeep : un cadenas/serrure stylisé + le nom en police d'affichage. */
export function Logo({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)] text-[var(--on-accent)] shadow-sm">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="4" y="10" width="16" height="11" rx="2.5" fill="currentColor" />
          <path
            d="M7.5 10V7.5a4.5 4.5 0 1 1 9 0V10"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="15" r="1.6" fill="var(--accent)" />
          <rect x="11.2" y="15.4" width="1.6" height="3" rx="0.8" fill="var(--accent)" />
        </svg>
      </span>
      {showWordmark && (
        <span className="font-display text-lg font-semibold tracking-tight text-[var(--text)]">
          Vault<span className="text-[var(--accent)]">Keep</span>
        </span>
      )}
    </div>
  );
}
