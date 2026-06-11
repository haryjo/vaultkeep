"use client";

import { useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  ExternalLink,
  Star,
  ChevronDown,
  User,
  ShieldAlert,
  Repeat2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { TotpBadge } from "./TotpBadge";
import { useToast } from "@/components/ui/Toast";
import { copyWithAutoClear, cn } from "@/lib/utils";
import type { VaultItem } from "@/lib/types";

interface Props {
  item: VaultItem;
  weak?: boolean;
  reused?: boolean;
  onEdit: (item: VaultItem) => void;
  onDelete: (item: VaultItem) => void;
}

export function ItemCard({ item, weak, reused, onEdit, onDelete }: Props) {
  const { notify } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const copy = async (value: string, label: string) => {
    if (!value) return;
    await copyWithAutoClear(value);
    notify(`${label} copie`);
  };

  return (
    <div className="group overflow-hidden rounded-card border border-[var(--border)] bg-[var(--surface)] transition-all hover:border-[var(--border-strong)]">
      <div className="flex items-center gap-3 px-3 py-2.5">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
          aria-expanded={expanded}
        >
          <Avatar name={item.name} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-medium text-[var(--text)]">
                {item.name}
              </span>
              {item.favorite && (
                <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
              )}
              {reused && (
                <Repeat2
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: "var(--warn)" }}
                  aria-label="Mot de passe réutilisé"
                />
              )}
              {weak && (
                <ShieldAlert
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: "var(--danger)" }}
                  aria-label="Mot de passe faible"
                />
              )}
            </span>
            <span className="block truncate text-xs text-[var(--text-muted)]">
              {item.username || item.url || item.category}
            </span>
          </span>
        </button>

        {/* Actions rapides (apparaissent au survol sur desktop) */}
        <div className="flex items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
          {item.username && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => copy(item.username, "Identifiant")}
              aria-label="Copier l'identifiant"
              title="Copier l'identifiant"
            >
              <User className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => copy(item.password, "Mot de passe")}
            aria-label="Copier le mot de passe"
            title="Copier le mot de passe"
          >
            <Copy className="h-4 w-4" />
          </Button>
        </div>

        <button
          onClick={() => setExpanded((v) => !v)}
          className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)]"
          aria-label="Detailler"
        >
          <ChevronDown
            className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")}
          />
        </button>
      </div>

      {expanded && (
        <div className="vk-fade-in space-y-3 border-t border-[var(--border)] px-4 py-3.5">
          {item.username && (
            <DetailRow
              label="Identifiant"
              value={item.username}
              onCopy={() => copy(item.username, "Identifiant")}
            />
          )}

          <div className="space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Mot de passe</span>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate font-mono text-sm text-[var(--text)]">
                {revealed ? item.password : "............"}
              </code>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setRevealed((v) => !v)}
                aria-label={revealed ? "Masquer" : "Afficher"}
              >
                {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => copy(item.password, "Mot de passe")}
                aria-label="Copier le mot de passe"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {item.totp && (
            <div className="space-y-1">
              <span className="text-xs text-[var(--text-muted)]">
                Code 2FA
              </span>
              <TotpBadge secret={item.totp} />
            </div>
          )}

          {item.url && (
            <DetailRow
              label="Site"
              value={item.url}
              href={item.url}
              onCopy={() => copy(item.url, "Lien")}
            />
          )}

          {item.notes && (
            <div className="space-y-1">
              <span className="text-xs text-[var(--text-muted)]">Notes</span>
              <p className="whitespace-pre-wrap break-words text-sm text-[var(--text)]">
                {item.notes}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs text-[var(--text-muted)]">
              {item.category}
            </span>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => onEdit(item)}>
                <Pencil className="h-3.5 w-3.5" />
                Modifier
              </Button>
              <Button variant="danger" size="sm" onClick={() => onDelete(item)}>
                <Trash2 className="h-3.5 w-3.5" />
                Supprimer
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailRow({
  label,
  value,
  href,
  onCopy,
}: {
  label: string;
  value: string;
  href?: string;
  onCopy: () => void;
}) {
  const normalized =
    href && !/^https?:\/\//i.test(href) ? `https://${href}` : href;
  return (
    <div className="space-y-1">
      <span className="text-xs text-[var(--text-muted)]">{label}</span>
      <div className="flex items-center gap-2">
        <span className="flex-1 truncate text-sm text-[var(--text)]">{value}</span>
        {normalized && (
          <a
            href={normalized}
            target="_blank"
            rel="noopener noreferrer"
            className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
            aria-label="Ouvrir le site"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
        <Button variant="ghost" size="icon-sm" onClick={onCopy} aria-label={`Copier ${label}`}>
          <Copy className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
