"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Lock,
  LogOut,
  Star,
  Vault,
  ShieldCheck,
  Wand2,
  Settings,
  Loader2,
  KeyRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useVaultStore } from "@/store/vault";
import { useAutoLock } from "@/hooks/useAutoLock";
import { analyzeVault } from "@/lib/security";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ItemCard } from "./ItemCard";
import { ItemDialog } from "./ItemDialog";
import { ConfirmDelete } from "./ConfirmDelete";
import { UnlockScreen } from "./UnlockScreen";
import { SecurityView } from "./SecurityView";
import { SettingsModal } from "./SettingsModal";
import { PasswordGenerator } from "./PasswordGenerator";
import { CommandPalette } from "./CommandPalette";
import { CATEGORIES, type VaultItem } from "@/lib/types";

type Tab = "vault" | "security" | "generator";

const NAV: { id: Tab; label: string; icon: typeof Vault }[] = [
  { id: "vault", label: "Coffre", icon: Vault },
  { id: "security", label: "Sécurité", icon: ShieldCheck },
  { id: "generator", label: "Générateur", icon: Wand2 },
];

export function VaultApp({ email }: { email: string }) {
  const router = useRouter();
  const { unlocked, items, loading, lock } = useVaultStore();
  useAutoLock();

  const [tab, setTab] = useState<Tab>("vault");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Tous");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VaultItem | undefined>();
  const [deleting, setDeleting] = useState<VaultItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const report = useMemo(() => analyzeVault(items), [items]);
  const weakIds = useMemo(() => new Set(report.weak.map((i) => i.id)), [report]);
  const reusedIds = useMemo(() => new Set(report.reused.map((i) => i.id)), [report]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      const mf =
        filter === "Tous" ||
        (filter === "Favoris" ? it.favorite : it.category === filter);
      const mq =
        !q ||
        it.name.toLowerCase().includes(q) ||
        it.username.toLowerCase().includes(q) ||
        it.url.toLowerCase().includes(q);
      return mf && mq;
    });
  }, [items, query, filter]);

  // Raccourcis clavier : "/" focus recherche, "n" nouvelle entrée.
  useEffect(() => {
    if (!unlocked) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setTab("vault");
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === "n" && !typing && tab === "vault") {
        e.preventDefault();
        openCreate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [unlocked, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!unlocked) return <UnlockScreen email={email} />;

  const signOut = async () => {
    lock();
    await createClient().auth.signOut();
    router.push("/login");
  };
  const openCreate = () => { setEditing(undefined); setDialogOpen(true); };
  const openEdit = (it: VaultItem) => { setEditing(it); setDialogOpen(true); };

  const chips = ["Tous", "Favoris", ...CATEGORIES];

  return (
    <div className="lg:flex lg:min-h-dvh">
      {/* Rail latéral (desktop) */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] p-4 lg:flex">
        <div className="px-2 py-2">
          <Logo />
        </div>
        <nav className="mt-6 space-y-1">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                tab === id
                  ? "bg-[var(--surface-2)] text-[var(--text)]"
                  : "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
              }`}
            >
              <Icon className="h-4 w-4" style={{ color: tab === id ? "var(--accent)" : undefined }} />
              {label}
              {id === "security" && report.score < 65 && (
                <span className="ml-auto h-2 w-2 rounded-full" style={{ background: "var(--warn)" }} />
              )}
            </button>
          ))}
        </nav>

        <div className="mt-auto space-y-1">
          <button onClick={() => setSettingsOpen(true)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]">
            <Settings className="h-4 w-4" /> Réglages
          </button>
          <div className="truncate px-3 pt-2 text-xs text-[var(--text-faint)]">{email}</div>
          <div className="flex gap-1 px-1">
            <Button variant="ghost" size="sm" className="flex-1" onClick={lock}>
              <Lock className="h-3.5 w-3.5" /> Verrouiller
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={signOut} aria-label="Déconnexion">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Contenu */}
      <div className="flex-1">
        {/* Barre mobile */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-[var(--border)] bg-[var(--bg)]/85 px-4 backdrop-blur lg:hidden">
          <Logo />
          <div className="flex-1" />
          <Button variant="ghost" size="icon-sm" onClick={() => setSettingsOpen(true)} aria-label="Réglages">
            <Settings className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={lock} aria-label="Verrouiller">
            <Lock className="h-4 w-4" />
          </Button>
        </header>

        <main className="mx-auto max-w-2xl px-4 pb-28 pt-6 lg:pt-10">
          {tab === "vault" && (
            <>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <span className="eyebrow">Coffre</span>
                  <h1 className="text-xl font-semibold tracking-tight">
                    {items.length} entrée{items.length > 1 ? "s" : ""}
                  </h1>
                </div>
                <Button size="sm" onClick={openCreate} className="hidden sm:inline-flex">
                  <Plus className="h-4 w-4" /> Ajouter
                </Button>
              </div>

              <div className="relative mb-4">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                <Input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher  ( / )" className="pl-10" aria-label="Rechercher" />
              </div>

              <div className="mb-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {chips.map((c) => (
                  <button
                    key={c}
                    onClick={() => setFilter(c)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      filter === c
                        ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {c === "Favoris" && <Star className="h-3 w-3" />}
                    {c}
                  </button>
                ))}
              </div>

              {loading && items.length === 0 ? (
                <div className="grid place-items-center py-20 text-[var(--text-muted)]">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : filtered.length === 0 ? (
                <EmptyState hasItems={items.length > 0} onCreate={openCreate} />
              ) : (
                <div className="space-y-2">
                  {filtered.map((it) => (
                    <ItemCard key={it.id} item={it} weak={weakIds.has(it.id)} reused={reusedIds.has(it.id)} onEdit={openEdit} onDelete={setDeleting} />
                  ))}
                </div>
              )}
            </>
          )}

          {tab === "security" && (
            <>
              <div className="mb-5">
                <span className="eyebrow">Contrôle de sécurité</span>
                <h1 className="text-xl font-semibold tracking-tight">Santé du coffre</h1>
              </div>
              <SecurityView items={items} onOpen={(it) => { setTab("vault"); openEdit(it); }} />
            </>
          )}

          {tab === "generator" && (
            <>
              <div className="mb-5">
                <span className="eyebrow">Outil</span>
                <h1 className="text-xl font-semibold tracking-tight">Générateur</h1>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Mots de passe aléatoires ou phrases de passe mémorables.
                </p>
              </div>
              <PasswordGenerator />
            </>
          )}
        </main>
      </div>

      {/* Bouton flottant (mobile, onglet coffre) */}
      {tab === "vault" && (
        <Button onClick={openCreate} className="fixed bottom-20 right-5 z-30 h-14 w-14 rounded-full shadow-xl sm:hidden" aria-label="Ajouter">
          <Plus className="h-5 w-5" />
        </Button>
      )}

      {/* Navigation basse (mobile) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur lg:hidden">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium"
            style={{ color: tab === id ? "var(--accent)" : "var(--text-muted)" }}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        ))}
      </nav>

      <ItemDialog open={dialogOpen} onClose={() => setDialogOpen(false)} item={editing} />
      <ConfirmDelete item={deleting} onClose={() => setDeleting(null)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={items}
        onSelect={(it) => { setPaletteOpen(false); setTab("vault"); openEdit(it); }}
        onCreate={() => { setPaletteOpen(false); openCreate(); }}
      />
    </div>
  );
}

function EmptyState({ hasItems, onCreate }: { hasItems: boolean; onCreate: () => void }) {
  return (
    <div className="grid place-items-center rounded-card border border-dashed border-[var(--border-strong)] py-16 text-center">
      <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--accent)]">
        <KeyRound className="h-5 w-5" />
      </span>
      <p className="text-sm font-medium text-[var(--text)]">
        {hasItems ? "Aucun résultat" : "Votre coffre est vide"}
      </p>
      <p className="mt-1 max-w-xs text-sm text-[var(--text-muted)]">
        {hasItems ? "Essayez un autre terme ou changez de filtre." : "Ajoutez votre premier mot de passe pour commencer."}
      </p>
      {!hasItems && (
        <Button size="sm" className="mt-4" onClick={onCreate}>
          <Plus className="h-4 w-4" /> Ajouter une entrée
        </Button>
      )}
    </div>
  );
}
