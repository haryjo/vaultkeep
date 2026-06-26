# 🔐 VaultKeep

Gestionnaire de mots de passe **zero-knowledge** : vos données sont chiffrées
sur votre appareil avant d'être envoyées au serveur. Personne — pas même
l'hébergeur de la base — ne peut lire vos mots de passe.

Construit avec **Next.js 16**, **Tailwind v4**, **Supabase** et l'API
**Web Crypto** native.

---

## ✨ Fonctionnalités

- **Chiffrement de bout en bout** — AES-GCM 256 bits, clé dérivée du mot de
  passe maître via PBKDF2-SHA256 (310 000 itérations).
- **Mot de passe maître** — ne quitte jamais le navigateur, non récupérable.
- **Coffre complet** — nom, identifiant, mot de passe, URL, notes, catégorie,
  favori ; le tout chiffré.
- **Codes 2FA intégrés (TOTP)** — stockez la clé d'un site et VaultKeep affiche
  le code à 6 chiffres qui tourne, avec décompte. Plus besoin d'une appli tierce.
- **Contrôle de sécurité** — tableau de bord avec score global, détection des
  mots de passe faibles, réutilisés, et des comptes sensibles sans 2FA.
- **Générateur** — mots de passe aléatoires *ou* phrases de passe mémorables
  (liste de 1024 mots, 10 bits d'entropie/mot), sélection cryptographiquement sûre.
- **Sauvegarde chiffrée** — export/import d'une copie du coffre, chiffrée avec
  le mot de passe maître (illisible sans lui).
- **Indicateur de robustesse** basé sur l'entropie.
- **Copie au presse-papier** avec effacement automatique (20 s).
- **Recherche & filtres** par catégorie et favoris (côté client).
- **Raccourcis clavier** — `/` pour rechercher, `n` pour une nouvelle entrée.
- **Verrouillage automatique** après 5 minutes d'inactivité.
- **Responsive** — barre latérale sur desktop, navigation basse sur mobile ;
  mode clair/sombre automatique.
- **Accessibilité** — focus clavier visible, `prefers-reduced-motion` respecté.

---

## 🏗️ Architecture du chiffrement

```
Mot de passe maître (jamais transmis)
        │
        ▼  PBKDF2-SHA256 (310 000 itérations) + sel aléatoire
   Clé AES-GCM 256 bits  ──(reste en mémoire uniquement)
        │
        ├─► chiffre chaque entrée  ──►  Supabase (iv + ciphertext)
        └─► chiffre un « vérificateur »  ──►  Supabase (valide le mot de passe
                                                maître sans jamais le stocker)
```

Le serveur ne voit que des données chiffrées en base64 et un sel public.
Aucune métadonnée exploitable (noms, catégories) n'est lisible côté serveur :
le filtrage et la recherche se font après déchiffrement, dans le navigateur.

> ⚠️ **Conséquence du zero-knowledge** : si l'utilisateur oublie son mot de
> passe maître, les données sont définitivement inaccessibles. C'est voulu.

---

## 📁 Structure du projet

```
src/
├── app/
│   ├── layout.tsx            Racine + polices Geist (locales)
│   ├── globals.css           Thème Tailwind v4 (palette + variables)
│   ├── page.tsx              Redirection selon l'état d'authentification
│   ├── login/ · register/    Pages d'authentification
│   └── vault/page.tsx        Page protégée (garde serveur)
├── components/
│   ├── AuthForm.tsx          Connexion / inscription
│   ├── ui/                   Button, Input, Modal, Toast, Logo
│   └── vault/                VaultApp, ItemCard, ItemDialog,
│                             PasswordGenerator, StrengthBar, UnlockScreen…
├── lib/
│   ├── crypto.ts             Moteur de chiffrement (Web Crypto)
│   ├── password.ts           Génération + robustesse
│   ├── supabase/             Clients navigateur / serveur / middleware
│   ├── types.ts · utils.ts
├── store/vault.ts            État global (zustand) + accès aux données
├── hooks/useAutoLock.ts
└── proxy.ts                  Rafraîchissement de session + gardes de routes
supabase/schema.sql           Schéma + RLS à exécuter dans Supabase
```

---

## 🚀 Développement local

### 1. Prérequis

- Node.js **≥ 20.9**
- Un projet **Supabase** (gratuit) : <https://supabase.com>

### 2. Configurer Supabase

1. Créez un projet sur le tableau de bord Supabase.
2. Ouvrez **SQL Editor → New query**, collez le contenu de
   [`supabase/schema.sql`](./supabase/schema.sql) et exécutez-le.
3. Récupérez vos clés dans **Project Settings → API**.

### 3. Variables d'environnement

```bash
cp .env.example .env.local
```

Renseignez :

```env
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon_publique
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 4. Lancer

```bash
npm install
npm run dev
```

Ouvrez <http://localhost:3000>.

### Scripts

| Commande            | Rôle                                   |
| ------------------- | -------------------------------------- |
| `npm run dev`       | Serveur de développement               |
| `npm run build`     | Build de production                    |
| `npm run start`     | Démarre le build de production         |
| `npm run typecheck` | Vérifie les types sans émettre de code |

---

## ☁️ Déploiement

Voir le guide détaillé : [`DEPLOIEMENT-DOKPLOY.md`](./DEPLOIEMENT-DOKPLOY.md).

---

## 🔒 Notes de sécurité

- Le mot de passe **du compte** (Supabase Auth) et le **mot de passe maître**
  (chiffrement) sont volontairement distincts.
- PBKDF2 est natif et sans dépendance ; pour un durcissement supplémentaire,
  on peut migrer vers **Argon2id** (via WASM) en conservant le même schéma.
- Activez l'option « Leaked password protection » dans Supabase Auth.
- Servez toujours l'application en **HTTPS** (l'API Web Crypto et le
  presse-papier l'exigent hors `localhost`).
