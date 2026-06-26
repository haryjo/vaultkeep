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
