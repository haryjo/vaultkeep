"use client";

import { useRef, useState } from "react";
import { Download, Upload, Clock, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useVaultStore } from "@/store/vault";
import { useSettings, AUTO_LOCK_OPTIONS } from "@/store/settings";
import { exportBackup, importBackup } from "@/lib/backup";

export function SettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const items = useVaultStore((s) => s.items);
  const importItems = useVaultStore((s) => s.importItems);
  const { autoLockMs, set } = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);

  const [exportPass, setExportPass] = useState("");
  const [importPass, setImportPass] = useState("");
  const [pendingFile, setPendingFile] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    if (exportPass.length < 8) {
      notify("Choisissez un mot de passe d'au moins 8 caracteres", "error");
      return;
    }
    setBusy(true);
    try {
      const content = await exportBackup(items, exportPass);
      const blob = new Blob([content], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `vaultkeep-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportPass("");
      notify("Sauvegarde chiffree exportee");
    } catch {
      notify("Echec de l'export", "error");
    } finally {
      setBusy(false);
    }
  };

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(await file.text());
    e.target.value = "";
  };

  const doImport = async () => {
    if (!pendingFile) return;
    setBusy(true);
    try {
      const entries = await importBackup(pendingFile, importPass);
      const count = await importItems(entries);
      setPendingFile(null);
      setImportPass("");
      notify(`${count} entree(s) importee(s)`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Echec de l'import", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Parametres"
      description="Securite et sauvegarde de votre coffre"
    >
      <div className="space-y-7">
        {/* Verrouillage automatique */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)]">
            <Clock className="h-4 w-4 text-[var(--accent)]" />
            Verrouillage automatique
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Le coffre se verrouille apres cette periode d'inactivite.
          </p>
          <Select
            value={autoLockMs}
            onChange={(e) => set({ autoLockMs: Number(e.target.value) })}
          >
            {AUTO_LOCK_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </section>

        {/* Export */}
        <section className="space-y-2 border-t border-[var(--border)] pt-6">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)]">
            <Download className="h-4 w-4 text-[var(--accent)]" />
            Exporter une sauvegarde
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Le fichier est chiffre avec ce mot de passe (independant du mot de
            passe maitre). Conservez-le precieusement.
          </p>
          <div className="flex gap-2">
            <Input
              type="password"
              value={exportPass}
              onChange={(e) => setExportPass(e.target.value)}
              placeholder="Mot de passe de la sauvegarde"
              autoComplete="off"
            />
            <Button onClick={doExport} loading={busy} disabled={items.length === 0}>
              Exporter
            </Button>
          </div>
        </section>

        {/* Import */}
        <section className="space-y-2 border-t border-[var(--border)] pt-6">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)]">
            <Upload className="h-4 w-4 text-[var(--accent)]" />
            Importer une sauvegarde
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={onPickFile}
          />
          {!pendingFile ? (
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              Choisir un fichier
            </Button>
          ) : (
            <div className="flex gap-2">
              <Input
                type="password"
                value={importPass}
                onChange={(e) => setImportPass(e.target.value)}
                placeholder="Mot de passe de la sauvegarde"
                autoComplete="off"
                autoFocus
              />
              <Button onClick={doImport} loading={busy}>
                Importer
              </Button>
            </div>
          )}
          {pendingFile && (
            <button
              onClick={() => setPendingFile(null)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              Annuler la selection
            </button>
          )}
        </section>
      </div>
    </Modal>
  );
}
