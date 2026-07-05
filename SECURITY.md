# Politique de sécurité

## Signaler une vulnérabilité

Merci de **ne pas ouvrir d'issue publique** pour une faille de sécurité.
Écrivez à **ranto.joharitsimba@gmail.com** avec :

- une description du problème et de son impact ;
- les étapes pour le reproduire ;
- la version ou le commit concerné.

Vous recevrez une réponse sous 7 jours. Le correctif est publié avant toute divulgation.

## Modèle de menace

VaultKeep part du principe que **le serveur n'est pas digne de confiance** pour lire les données.
Un attaquant qui obtient un accès complet à la base Supabase ne doit pas pouvoir :

| Menace | Protection |
|---|---|
| Lire les mots de passe | Chiffrement AES-GCM 256 côté client, clé jamais transmise |
| Lire les métadonnées (noms, URL, catégories) | Toute l'entrée est chiffrée dans un seul blob |
| Altérer une entrée | Tag d'authentification AES-GCM : toute modification fait échouer le déchiffrement |
| Échanger le contenu de deux entrées | Données associées (AAD) liant chaque blob à son identifiant |
| Affaiblir la dérivation de clé | Le client refuse un nombre d'itérations hors de `[100 000 ; 5 000 000]` et un sel de moins de 16 octets |
| Accéder aux données d'un autre compte | Row Level Security sur `vault_keys` et `vault_items` |

### Hors périmètre

- Un appareil compromis (logiciel espion, extension malveillante) peut lire la mémoire du navigateur une fois le coffre déverrouillé.
- Un serveur qui sert un JavaScript modifié peut capturer le mot de passe maître : c'est la limite de toute application web zero-knowledge. Auto-hébergez l'application ou vérifiez le déploiement.
- Si la base fuite, un attaquant peut tenter une attaque par dictionnaire hors ligne contre le vérificateur. PBKDF2 à 310 000 itérations la ralentit fortement ; un mot de passe maître long reste la meilleure défense.

## Mesures en place

**Cryptographie** (`src/lib/crypto.ts`)
- PBKDF2-SHA256, 310 000 itérations (recommandation OWASP), sel aléatoire de 128 bits.
- AES-GCM 256 bits, IV aléatoire de 96 bits à chaque chiffrement.
- Clé `CryptoKey` non exportable, supprimée de la mémoire au verrouillage.

**Application**
- Verrouillage automatique après inactivité, revérifié au retour de veille.
- Presse-papier effacé automatiquement après copie.
- Liens externes limités à `http` et `https`.
- Entrées importées nettoyées (types, champs inconnus, longueurs).
- Vérification des fuites Have I Been Pwned en k-anonymat : seuls les 5 premiers caractères du SHA-1 sont envoyés.

**En-têtes HTTP** (`next.config.ts`)
- `Content-Security-Policy` limitant les connexions à l'origine, à Supabase et à l'API HIBP ;
  `frame-ancestors 'none'`, `object-src 'none'`.
- `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.

**Base de données** (`supabase/schema.sql`)
- RLS sur toutes les tables.
- Contraintes `check` sur la taille des données et le nombre d'itérations.

**Chaîne de build**
- `npm audit` bloquant en CI pour les vulnérabilités élevées des dépendances de production.
- Image Docker exécutée par un utilisateur non-root.

## Recommandations de déploiement

- Servir uniquement en HTTPS.
- Activer **Leaked password protection** et la confirmation d'e-mail dans Supabase Auth.
- Ne jamais exposer la clé `service_role` côté client : seule la clé `anon` est utilisée.
