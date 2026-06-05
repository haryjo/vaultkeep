-- =====================================================================
-- VaultKeep — Schéma Supabase (PostgreSQL)
-- Architecture ZERO-KNOWLEDGE : la base ne stocke que des données
-- chiffrées côté client (AES-GCM). Le serveur ne voit jamais les
-- mots de passe en clair, ni la clé de chiffrement.
--
-- À exécuter dans : Supabase Dashboard → SQL Editor → New query
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Table des paramètres de clé (un enregistrement par utilisateur)
--    Stocke le SEL (salt) et un VÉRIFICATEUR chiffré qui permet de
--    valider le mot de passe maître sans jamais le stocker.
-- ---------------------------------------------------------------------
create table if not exists public.vault_keys (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  salt           text        not null,            -- sel aléatoire (base64), public
  kdf_iterations integer     not null default 310000,
  verifier_iv    text        not null,            -- IV du vérificateur (base64)
  verifier_ct    text        not null,            -- vérificateur chiffré (base64)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Table des entrées du coffre (toutes chiffrées)
--    `ciphertext` contient un JSON chiffré : { name, username, password,
--    url, notes, category, favorite }. Aucune métadonnée exploitable
--    n'est lisible côté serveur.
-- ---------------------------------------------------------------------
create table if not exists public.vault_items (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  iv          text        not null,               -- vecteur d'initialisation AES-GCM (base64)
  ciphertext  text        not null,               -- contenu chiffré (base64)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists vault_items_user_id_idx
  on public.vault_items (user_id, updated_at desc);

