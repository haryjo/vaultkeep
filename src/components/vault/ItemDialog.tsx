"use client";

import { useState } from "react";
import { Eye, EyeOff, Wand2, Star, ShieldCheck } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea, Select } from "@/components/ui/Input";
import { StrengthBar } from "./StrengthBar";
import { PasswordGenerator } from "./PasswordGenerator";
import { useToast } from "@/components/ui/Toast";
import { useVaultStore } from "@/store/vault";
import { extractTotpSecret, isValidTotpSecret } from "@/lib/totp";
import {
  CATEGORIES,
  EMPTY_ITEM,
  type VaultItem,
  type VaultItemData,
} from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  item?: VaultItem;
}

export function ItemDialog({ open, onClose, item }: Props) {
  const { notify } = useToast();
  const saveItem = useVaultStore((s) => s.saveItem);

  const [form, setForm] = useState<VaultItemData>(item ?? EMPTY_ITEM);
  const [showPassword, setShowPassword] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [showTotp, setShowTotp] = useState(!!item?.totp);
  const [saving, setSaving] = useState(false);
  const [trackedId, setTrackedId] = useState(item?.id);

  // Réinitialise le formulaire à l'ouverture d'une autre entrée.
  if (open && item?.id !== trackedId) {
    setForm(item ?? EMPTY_ITEM);
    setTrackedId(item?.id);
    setShowPassword(false);
    setShowGenerator(false);
    setShowTotp(!!item?.totp);
  } else if (open && !item && trackedId !== undefined) {
    setForm(EMPTY_ITEM);
    setTrackedId(undefined);
  }

  const update = <K extends keyof VaultItemData>(
    key: K,
    val: VaultItemData[K],
  ) => setForm((f) => ({ ...f, [key]: val }));

  const handleSave = async () => {
    if (!form.name.trim()) {
      notify("Le nom est requis", "error");
      return;
    }
    if (form.totp && !isValidTotpSecret(form.totp)) {
      notify("Secret 2FA invalide", "error");
      return;
    }
    setSaving(true);
    try {
      const payload: VaultItemData = {
        ...form,
        totp: form.totp ? extractTotpSecret(form.totp) : "",
      };
      await saveItem(payload, item?.id);
      notify(item ? "Entree mise a jour" : "Entree ajoutee");
      onClose();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Echec de l'enregistrement", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item ? "Modifier l'entree" : "Nouvelle entree"}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Annuler
          </Button>
          <Button size="sm" loading={saving} onClick={handleSave}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nom" htmlFor="name">
          <Input
            id="name"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="ex. Gmail personnel"
            autoFocus
          />
        </Field>

        <Field label="Identifiant / e-mail" htmlFor="username">
          <Input
            id="username"
            value={form.username}
            onChange={(e) => update("username", e.target.value)}
            placeholder="nom@exemple.com"
            autoComplete="off"
          />
        </Field>

        <Field label="Mot de passe" htmlFor="password">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(e) => update("password", e.target.value)}
                placeholder="............"
                autoComplete="off"
                className="pr-10 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)]"
                aria-label={showPassword ? "Masquer" : "Afficher"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <Button
              variant="secondary"
              size="icon"
              className="h-11 w-11"
              aria-label="Generateur"
              onClick={() => setShowGenerator((v) => !v)}
            >
              <Wand2 className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-2">
            <StrengthBar password={form.password} />
          </div>
        </Field>

        {showGenerator && (
          <PasswordGenerator
            onUse={(pwd) => {
              update("password", pwd);
              setShowGenerator(false);
              setShowPassword(true);
            }}
          />
        )}

        <Field label="Adresse du site" htmlFor="url">
          <Input
            id="url"
            value={form.url}
            onChange={(e) => update("url", e.target.value)}
            placeholder="https://exemple.com"
            inputMode="url"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Categorie" htmlFor="category">
            <Select
              id="category"
              value={form.category}
              onChange={(e) => update("category", e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Favori">
            <button
              type="button"
              onClick={() => update("favorite", !form.favorite)}
              aria-pressed={form.favorite}
              className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg border text-sm transition-colors ${
                form.favorite
                  ? "border-amber-400/50 bg-amber-400/10 text-amber-500"
                  : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              <Star className="h-4 w-4" fill={form.favorite ? "currentColor" : "none"} />
              {form.favorite ? "Favori" : "Marquer"}
            </button>
          </Field>
        </div>

        {/* Authentification a deux facteurs (TOTP) */}
        {showTotp ? (
          <Field
            label="Secret 2FA (TOTP)"
            htmlFor="totp"
            hint="Colle la cle secrete ou l'URI otpauth:// fournie par le site."
          >
            <Input
              id="totp"
              value={form.totp ?? ""}
              onChange={(e) => update("totp", e.target.value)}
              placeholder="JBSWY3DPEHPK3PXP"
              autoComplete="off"
              className="font-mono"
            />
          </Field>
        ) : (
          <button
            type="button"
            onClick={() => setShowTotp(true)}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border)] py-2.5 text-sm text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <ShieldCheck className="h-4 w-4" />
            Ajouter un code 2FA
          </button>
        )}

        <Field label="Notes" htmlFor="notes">
          <Textarea
            id="notes"
            value={form.notes}
            onChange={(e) => update("notes", e.target.value)}
            placeholder="Notes securisees (chiffrees)..."
          />
        </Field>
      </div>
    </Modal>
  );
}
