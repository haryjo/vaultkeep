<div align="center">

# 🔐 VaultKeep

**A zero-knowledge password manager, end-to-end encrypted in the browser.**

Your passwords are encrypted on your device before they ever reach the server.
Neither the host, the database, nor the author can read them.

[![CI](https://github.com/haryjo/vaultkeep/actions/workflows/ci.yml/badge.svg)](https://github.com/haryjo/vaultkeep/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-RLS-3ECF8E?logo=supabase&logoColor=white)
![Tests](https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

[Features](#-features) ·
[Architecture](#-encryption-architecture) ·
[Getting started](#-getting-started) ·
[Tests](#-tests) ·
[Security](#-security) ·
[Deployment](#️-deployment)

</div>

---

## ✨ Features

| | |
|---|---|
| 🔒 **End-to-end encryption** | AES-GCM 256-bit, key derived from the master password with PBKDF2-SHA256 (310,000 iterations). |
| 🧠 **Zero-knowledge** | The master password never leaves the browser. The server only stores a salt and encrypted blobs. |
| 🔑 **Built-in 2FA codes (TOTP)** | Store a site's secret and VaultKeep shows the rotating 6-digit code with a countdown (RFC 6238). |
| 🛡️ **Security dashboard** | Overall health score, weak and reused passwords, breach check through Have I Been Pwned using k-anonymity. |
| 🎲 **Generator** | Random passwords or memorable passphrases, drawn with unbiased cryptographic randomness. |
| 💾 **Encrypted backup** | Export / import a copy of the vault, protected by a dedicated backup password. |
| ⏱️ **Auto-lock** | Configurable delay (1 to 30 min), also enforced after the device wakes from sleep. |
| 📋 **Safe clipboard** | Copied secrets are cleared automatically. |
| ⌨️ **Command palette** | `/` to search, `n` for a new entry, full keyboard navigation. |
| 📱 **Responsive and accessible** | Sidebar on desktop, bottom navigation on mobile, light/dark theme, `prefers-reduced-motion`. |

> The interface is in French.

---

## 🏗️ Encryption architecture

```
Master password (never transmitted)
        │
        ▼  PBKDF2-SHA256 · 310,000 iterations · random 128-bit salt
   AES-GCM 256-bit key (non-extractable, kept in memory only)
        │
        ├─► encrypts every entry  ──►  Supabase { id, iv, ciphertext }
        │       AAD = "vaultkeep:item:<id>"  (binds the content to its row)
        │
        └─► encrypts a "verifier"  ──►  Supabase (checks the master password
                                          without ever storing it)
```

- The server only sees base64 ciphertext and a public salt. No usable metadata
  (name, URL, category) is readable: search and filters run after decryption, in the browser.
- Each entry is authenticated together with its id (AAD). A malicious server cannot swap
  the contents of two rows without decryption failing.
- Key-derivation parameters read from the database are checked client-side: a compromised
  server cannot force a weakened iteration count.

> ⚠️ **Zero-knowledge trade-off**: if the master password is forgotten, the data is
> permanently unrecoverable. This is by design.

---

## 🧰 Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, `proxy.ts`), React 19 |
| Styling | Tailwind CSS v4 |
| State | Zustand |
| Auth & database | Supabase (Auth + PostgreSQL + Row Level Security) |
| Cryptography | Native Web Crypto API, zero dependencies |
| Tests | Vitest + V8 coverage |
| Deployment | Multi-stage Docker image (`output: standalone`), Dokploy |

---

## 📁 Project structure

```
src/
├── app/                      Routes (login, register, vault)
├── components/
│   ├── AuthForm.tsx          Sign in / sign up
│   ├── ui/                   Button, Input, Modal, Toast, Gauge, Avatar…
│   └── vault/                VaultApp, ItemCard, ItemDialog, PasswordGenerator,
│                             SecurityView, SettingsModal, CommandPalette, TotpBadge…
├── lib/
│   ├── crypto.ts             Encryption engine (Web Crypto)
│   ├── password.ts           Generator + strength estimation
│   ├── totp.ts               2FA codes (RFC 6238)
│   ├── security.ts           Vault audit + Have I Been Pwned
│   ├── backup.ts             Encrypted export / import
│   ├── supabase/             Browser / server / proxy clients
│   └── types.ts · utils.ts
├── store/                    Global state (vault, settings)
├── hooks/useAutoLock.ts
└── proxy.ts                  Session refresh + route guards
supabase/schema.sql           Schema, RLS and constraints
tests/                        Unit and integration tests (Vitest)
```

---

## 🚀 Getting started

**Requirements**: Node.js ≥ 20.9 and a (free) [Supabase](https://supabase.com) project.

```bash
git clone https://github.com/haryjo/vaultkeep.git
cd vaultkeep
npm install
cp .env.example .env.local   # then fill in your Supabase keys
npm run dev
```

1. In Supabase, open **SQL Editor → New query**, paste [`supabase/schema.sql`](./supabase/schema.sql) and run it.
2. Copy the `URL` and `anon key` from **Project Settings → API** into `.env.local`.
3. Open <http://localhost:3000>.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_public_anon_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Start the production build |
| `npm run typecheck` | Type-check the project |
| `npm test` | Run the test suite |
| `npm run test:coverage` | Tests + coverage report |

---

## 🧪 Tests

The security-critical logic is covered by more than 90 Vitest tests, run by CI on every push.

| File | What it checks |
|---|---|
| `crypto.test.ts` | AES-GCM round trip, unique IVs, wrong key, tampering, AAD, non-extractable key, rejection of weakened KDF parameters |
| `vault-store.test.ts` | Setup and unlock, data never stored in clear text, row swapping detected, legacy entries still readable, locked vault |
| `totp.test.ts` | Official RFC 6238 test vectors, `otpauth://` URIs, base32 validation |
| `backup.test.ts` | Export / import, wrong password, forged or oversized files, entry sanitization |
| `password.test.ts` | Length, character sets, uniqueness, passphrases, strength estimation |
| `security.test.ts` | Audit score, Have I Been Pwned k-anonymity (only 5 hash characters leave the device) |
| `utils.test.ts` | Blocking of `javascript:` / `data:` links, input normalization |

```bash
npm test
```

---

## 🔒 Security

Implemented measures and the disclosure policy are described in [`SECURITY.md`](./SECURITY.md). In short:

- Client-side encryption only; the key is non-extractable and wiped on lock.
- Supabase Row Level Security: each user can only access their own rows.
- SQL constraints on data size and minimum iteration count.
- Strict HTTP headers: Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.
- External links are filtered (only `http` and `https` are opened).
- The account password (Supabase Auth) and the master password are deliberately separate.

---

## ☁️ Deployment

The multi-stage Docker image produces a standalone Next.js server running as a non-root user.
Step-by-step guide (in French): [`DEPLOIEMENT-DOKPLOY.md`](./DEPLOIEMENT-DOKPLOY.md).

Always serve the app over **HTTPS**: the Web Crypto API and the clipboard require it outside `localhost`.

---

## 🗺️ Roadmap

- [ ] Move from PBKDF2 to Argon2id (WASM) with transparent re-encryption
- [ ] Change the master password and re-encrypt the vault
- [ ] Encrypted sharing of an entry between accounts
- [ ] Browser extension for autofill

---

## 📄 License

[MIT](./LICENSE) © 2026 Ny Ranto Joharitsimba
