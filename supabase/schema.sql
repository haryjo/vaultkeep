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

-- ---------------------------------------------------------------------
-- 3. Déclencheur : maintien automatique de updated_at
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_vault_items_updated_at on public.vault_items;
create trigger set_vault_items_updated_at
  before update on public.vault_items
  for each row execute function public.set_updated_at();

drop trigger if exists set_vault_keys_updated_at on public.vault_keys;
create trigger set_vault_keys_updated_at
  before update on public.vault_keys
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. Row Level Security : chaque utilisateur n'accède qu'à ses données
-- ---------------------------------------------------------------------
alter table public.vault_keys  enable row level security;
alter table public.vault_items enable row level security;

-- vault_keys
drop policy if exists "own keys: select" on public.vault_keys;
create policy "own keys: select" on public.vault_keys
  for select using (auth.uid() = user_id);

drop policy if exists "own keys: insert" on public.vault_keys;
create policy "own keys: insert" on public.vault_keys
  for insert with check (auth.uid() = user_id);

drop policy if exists "own keys: update" on public.vault_keys;
create policy "own keys: update" on public.vault_keys
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- vault_items
drop policy if exists "own items: select" on public.vault_items;
create policy "own items: select" on public.vault_items
  for select using (auth.uid() = user_id);

drop policy if exists "own items: insert" on public.vault_items;
create policy "own items: insert" on public.vault_items
  for insert with check (auth.uid() = user_id);

drop policy if exists "own items: update" on public.vault_items;
create policy "own items: update" on public.vault_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own items: delete" on public.vault_items;
create policy "own items: delete" on public.vault_items
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 5. Contraintes d'intégrité (défense en profondeur)
--    Bornent la taille des données chiffrées et imposent un minimum
--    d'itérations PBKDF2. Idempotent : peut être ré-exécuté sans erreur.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'vault_keys_kdf_iterations_chk') then
    alter table public.vault_keys
      add constraint vault_keys_kdf_iterations_chk
      check (kdf_iterations between 100000 and 5000000);
  end if;

  if not exists (select 1 from pg_constraint where conname = 'vault_keys_sizes_chk') then
    alter table public.vault_keys
      add constraint vault_keys_sizes_chk
      check (length(salt) between 16 and 128
         and length(verifier_iv) between 16 and 32
         and length(verifier_ct) <= 512);
  end if;

  if not exists (select 1 from pg_constraint where conname = 'vault_items_sizes_chk') then
    alter table public.vault_items
      add constraint vault_items_sizes_chk
      check (length(iv) between 16 and 32
         and length(ciphertext) <= 65536);
  end if;
end;
$$;

-- La fonction de déclencheur n'a pas besoin d'un search_path modifiable.
alter function public.set_updated_at() set search_path = '';
