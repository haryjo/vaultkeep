"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useVaultStore } from "@/store/vault";
import type { VaultItem } from "@/lib/types";

interface Props {
  item: VaultItem | null;
  onClose: () => void;
}

export function ConfirmDelete({ item, onClose }: Props) {
  const { notify } = useToast();
  const deleteItem = useVaultStore((s) => s.deleteItem);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!item) return;
    setBusy(true);
    try {
      await deleteItem(item.id);
      notify("Entrée supprimée");
      onClose();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Échec de la suppression", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      title="Supprimer cette entrée ?"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="danger" size="sm" loading={busy} onClick={confirm}>
            Supprimer définitivement
          </Button>
        </>
      }
    >
      <p className="text-sm text-[var(--text-muted)]">
        « <span className="font-medium text-[var(--text)]">{item?.name}</span> »
        sera supprimée de votre coffre. Cette action est irréversible.
      </p>
    </Modal>
  );
}
