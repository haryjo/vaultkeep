"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Plus, Copy, CornerDownLeft } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { copyWithAutoClear } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";
import type { VaultItem } from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  items: VaultItem[];
  onSelect: (item: VaultItem) => void;
  onCreate: () => void;
}

export function CommandPalette({ open, onClose, items, onSelect, onCreate }: Props) {
  const { notify } = useToast();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 6);
    return items
      .filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.username.toLowerCase().includes(q) ||
          i.url.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => setActive(0), [query]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return onClose();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[active];
      if (item) {
        onSelect(item);
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        className="vk-scale-in w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
        style={{ boxShadow: "var(--shadow)" }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4">
          <Search className="h-4 w-4 text-[var(--text-muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une entree..."
            className="h-14 flex-1 bg-transparent text-base text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
          />
          <kbd className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          <button
            onMouseEnter={() => setActive(-1)}
            onClick={() => {
              onCreate();
              onClose();
            }}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${
              active === -1 ? "bg-[var(--surface-2)]" : ""
            }`}
          >
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--accent)]/12 text-[var(--accent)]">
              <Plus className="h-4 w-4" />
            </span>
            <span className="font-medium text-[var(--text)]">Nouvelle entree</span>
          </button>

          {results.length > 0 && (
            <div className="my-1 px-3 text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
              Entrees
            </div>
          )}

          {results.map((item, i) => (
            <div
              key={item.id}
              onMouseEnter={() => setActive(i)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 ${
                active === i ? "bg-[var(--surface-2)]" : ""
              }`}
            >
              <Avatar name={item.name} size="sm" />
              <button
                onClick={() => {
                  onSelect(item);
                  onClose();
                }}
                className="min-w-0 flex-1 text-left"
              >
                <span className="block truncate text-sm font-medium text-[var(--text)]">
                  {item.name}
                </span>
                <span className="block truncate text-xs text-[var(--text-muted)]">
                  {item.username || item.url}
                </span>
              </button>
              <button
                onClick={async () => {
                  await copyWithAutoClear(item.password);
                  notify("Mot de passe copie");
                  onClose();
                }}
                className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                aria-label="Copier le mot de passe"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          ))}

          {query && results.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-[var(--text-muted)]">
              Aucun resultat pour « {query} »
            </p>
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-[var(--border)] px-4 py-2 text-[11px] text-[var(--text-muted)]">
          <span className="flex items-center gap-1">
            <CornerDownLeft className="h-3 w-3" /> ouvrir
          </span>
          <span>↑↓ naviguer</span>
        </div>
      </div>
    </div>
  );
}
