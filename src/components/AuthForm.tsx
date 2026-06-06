"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, KeyRound, ArrowRight, CheckCircle2, ShieldCheck, Wand2, Repeat2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";

const FEATURES = [
  { icon: ShieldCheck, text: "Chiffrement zéro-connaissance (AES-256)" },
  { icon: KeyRound, text: "Codes 2FA intégrés" },
  { icon: Wand2, text: "Générateur de mots de passe & phrases" },
  { icon: Repeat2, text: "Contrôle de sécurité du coffre" },
];

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isLogin = mode === "login";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/vault");
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/vault` },
        });
        if (error) throw error;
        if (data.session) {
          router.push("/vault");
          router.refresh();
        } else setSentEmail(true);
      }
    } catch (err) {
      setError(err instanceof Error ? translate(err.message) : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  if (sentEmail) {
    return (
      <div className="w-full max-w-sm text-center">
        <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full" style={{ background: "color-mix(in srgb, var(--ok) 16%, transparent)", color: "var(--ok)" }}>
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <h1 className="text-xl font-semibold tracking-tight">Vérifiez vos e-mails</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Un lien de confirmation a été envoyé à{" "}
          <span className="text-[var(--text)]">{email}</span>.
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm text-[var(--accent)] hover:underline">
          Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh w-full lg:grid-cols-2">
      {/* Volet de marque (desktop) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden p-10 lg:flex" style={{ background: "linear-gradient(160deg, var(--surface), var(--bg))" }}>
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--color-brass-400), transparent 70%)" }}
        />
        <Logo />
        <div className="relative max-w-sm">
          <h2 className="text-2xl font-semibold leading-snug tracking-tight">
            Vos secrets, scellés sur votre appareil.
          </h2>
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            VaultKeep chiffre chaque entrée avant qu'elle ne quitte votre
            navigateur. Personne d'autre ne peut les lire — pas même nous.
          </p>
          <ul className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-[var(--text)]">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--surface-2)] text-[var(--accent)]">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-[var(--text-faint)]">Chiffrement de bout en bout · Open source</p>
      </aside>

      {/* Formulaire */}
      <main className="grid place-items-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo className="justify-center" />
          </div>
          <div className="mb-7">
            <span className="eyebrow">{isLogin ? "Connexion" : "Inscription"}</span>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              {isLogin ? "Bon retour" : "Créer un compte"}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              {isLogin ? "Accédez à votre coffre chiffré." : "Quelques secondes suffisent."}
            </p>
          </div>

          <form className="space-y-4" onSubmit={submit}>
            <Field label="E-mail" htmlFor="email">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@exemple.com" className="pl-10" autoComplete="email" required />
              </div>
            </Field>

            <Field label="Mot de passe du compte" htmlFor="password" hint={!isLogin ? "Sert à vous connecter. Distinct du mot de passe maître." : undefined}>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="pl-10" autoComplete={isLogin ? "current-password" : "new-password"} minLength={8} required />
              </div>
            </Field>

            {error && <p className="text-sm text-[var(--danger)]">{error}</p>}

            <Button type="submit" className="w-full" loading={loading}>
              {isLogin ? "Se connecter" : "Créer le compte"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--text-muted)]">
            {isLogin ? "Pas encore de compte ? " : "Vous avez déjà un compte ? "}
            <Link href={isLogin ? "/register" : "/login"} className="font-medium text-[var(--accent)] hover:underline">
              {isLogin ? "S'inscrire" : "Se connecter"}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function translate(message: string): string {
  const map: Record<string, string> = {
    "Invalid login credentials": "E-mail ou mot de passe incorrect.",
    "User already registered": "Un compte existe déjà avec cet e-mail.",
    "Email not confirmed": "Veuillez confirmer votre e-mail avant de vous connecter.",
    "Password should be at least 6 characters": "Le mot de passe doit faire au moins 6 caractères.",
  };
  return map[message] ?? message;
}
