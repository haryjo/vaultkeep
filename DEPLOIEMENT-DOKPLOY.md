# 🚢 Déploiement sur Dokploy

Ce guide déploie **VaultKeep** sur un VPS via **Dokploy**, en utilisant le
`Dockerfile` fourni (sortie Next.js `standalone`, image minimale).

---

## Vue d'ensemble

```
Dépôt Git  ──►  Dokploy (build du Dockerfile)  ──►  Conteneur
                       │                                  │
                 build args                          port 3000
            NEXT_PUBLIC_SUPABASE_*                        │
                                              Domaine + HTTPS (Traefik)
                                                          │
                                                     Supabase (BDD + Auth)
```

> ℹ️ Les variables `NEXT_PUBLIC_*` sont intégrées **au moment du build**
> (elles finissent dans le bundle navigateur). Sur Dokploy, elles doivent donc
> être fournies en **Build-time Variables / Build Args**, pas seulement en
> variables d'exécution.

---

## Étape 1 — Préparer Supabase

1. Créez un projet sur <https://supabase.com> (région la plus proche de vos
   utilisateurs).
2. **SQL Editor → New query** : collez et exécutez tout le contenu de
   `supabase/schema.sql`. Cela crée les tables `vault_keys`, `vault_items`,
   les déclencheurs et les politiques **RLS**.
3. **Project Settings → API** : notez
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. **Authentication → URL Configuration** :
   - `Site URL` : `https://vault.votre-domaine.com`
   - `Redirect URLs` : ajoutez `https://vault.votre-domaine.com/**`
5. (Recommandé) **Authentication → Providers → Email** : selon votre besoin,
   activez ou désactivez « Confirm email ». Désactivé = accès immédiat après
   inscription ; activé = l'utilisateur doit cliquer un lien e-mail.

---

## Étape 2 — Pousser le code sur Git

Poussez le projet sur un dépôt (GitHub, GitLab…) auquel Dokploy a accès.

```bash
git init
git add .
git commit -m "feat: initial VaultKeep release"
git branch -M main
git remote add origin <url-de-votre-depot>
git push -u origin main
```

---

## Étape 3 — Créer l'application dans Dokploy

1. Dans Dokploy : **Create → Application**.
2. **Source** : sélectionnez votre dépôt Git et la branche `main`.
3. **Build Type** : choisissez **Dockerfile** (chemin : `./Dockerfile`).
4. Laissez le port d'exposition par défaut sur **3000**.

---

## Étape 4 — Variables (build args + runtime)

Dans l'onglet **Environment** de l'application, ajoutez ces variables.
Sur Dokploy, les variables d'environnement de l'application sont également
transmises comme **build args** au `Dockerfile` :

```env
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon_publique
NEXT_PUBLIC_SITE_URL=https://vault.votre-domaine.com
```

> Le `Dockerfile` déclare déjà les `ARG` correspondants et les promeut en `ENV`
> pendant `npm run build`, donc aucune configuration supplémentaire n'est
> nécessaire de votre côté.

---

## Étape 5 — Domaine et HTTPS

1. Onglet **Domains → Add Domain**.
2. Hôte : `vault.votre-domaine.com` · Port conteneur : `3000`.
3. Activez **HTTPS** (certificat Let's Encrypt automatique via Traefik).
4. Côté DNS, créez un enregistrement **A** pointant `vault` vers l'IP du VPS.

> ⚠️ HTTPS est **obligatoire** : l'API Web Crypto et l'accès au presse-papier
> ne fonctionnent qu'en contexte sécurisé (HTTPS ou `localhost`).

---

## Étape 6 — Déployer

1. Cliquez sur **Deploy**.
2. Suivez les logs : `npm ci` → `npm run build` → image runner.
3. Une fois en ligne, ouvrez `https://vault.votre-domaine.com`.

---

## Vérification post-déploiement

- [ ] La page `/login` s'affiche correctement (police et thème chargés).
- [ ] L'inscription crée un compte (ou envoie l'e-mail de confirmation).
- [ ] La première connexion propose la **création du mot de passe maître**.
- [ ] L'ajout d'une entrée fonctionne et réapparaît après rechargement.
- [ ] Dans Supabase → **Table Editor → vault_items**, la colonne `ciphertext`
      est **illisible** (chiffrée). ✅ C'est la preuve du zero-knowledge.
- [ ] Le verrouillage automatique s'active après inactivité.

---

## Mises à jour

```bash
git add .
git commit -m "fix: ..."
git push
```

Puis **Deploy** dans Dokploy (ou activez l'auto-déploiement par webhook Git).

---

## Dépannage

| Symptôme                                   | Cause probable / solution                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Page blanche, erreurs Supabase en console  | `NEXT_PUBLIC_*` absentes **au build**. Vérifiez les variables puis redéployez.            |
| « Coffre introuvable » au déverrouillage   | Schéma SQL non exécuté, ou RLS bloquant. Réexécutez `supabase/schema.sql`.                |
| Crypto / presse-papier inopérants          | Le site n'est pas en HTTPS. Activez le certificat dans Dokploy.                           |
| L'e-mail de confirmation ne mène nulle part | `Redirect URLs` mal configurées dans Supabase Auth.                                       |
| Build qui échoue sur les polices           | Non concerné : les polices Geist sont **locales** (package `geist`), aucun appel réseau.  |

---

## Alternative : déploiement « Compose »

Si vous préférez un déploiement **Docker Compose** dans Dokploy, le fichier
`docker-compose.yml` est fourni. Définissez les trois variables `NEXT_PUBLIC_*`
dans l'environnement Compose, puis déployez. Le résultat est identique.
