"use client";

import { estimateStrength } from "@/lib/password";
import { cn } from "@/lib/utils";

const COLORS: Record<number, string> = {
  1: "bg-[var(--danger)]",
  2: "bg-amber-500",
  3: "bg-lime-600",
  4: "bg-[var(--success)]",
};

export function StrengthBar({
  password,
  showEntropy = true,
}: {
  password: string;
  showEntropy?: boolean;
}) {
  const { score, label, entropy } = estimateStrength(password);

  return (
    <div className="space-y-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              i <= score ? COLORS[score] : "bg-[var(--border)]",
            )}
          />
        ))}
      </div>
      {password && (
        <p className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Robustesse : {label}</span>
          {showEntropy && <span className="font-mono">{entropy} bits</span>}
        </p>
      )}
    </div>
  );
}
