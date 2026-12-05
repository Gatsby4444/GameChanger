"use client";

import { use, useActionState, useState } from "react";
import { googleSignInAction, signInAction, signUpAction } from "@/app/actions/auth";
import { Button, Field, Notice, Spinner, TextInput, buttonClass, cx } from "@/components/ui";

type Tab = "signup" | "signin";

export function LoginForm({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erreur?: string }>;
}) {
  const params = use(searchParams);
  const next = params.next ?? "/";
  const [tab, setTab] = useState<Tab>("signup");
  const [signUpState, signUp, signingUp] = useActionState(signUpAction, null);
  const [signInState, signIn, signingIn] = useActionState(signInAction, null);
  const [googlePending, setGooglePending] = useState(false);

  const error =
    tab === "signup"
      ? signUpState && !signUpState.ok
        ? signUpState.message
        : null
      : signInState && !signInState.ok
        ? signInState.message
        : null;
  const confirmationSent =
    tab === "signup" && signUpState?.ok && signUpState.data.needsConfirmation;

  return (
    <div className="flex flex-col gap-5">
      <div
        role="tablist"
        aria-label="Type de connexion"
        className="bg-surface grid grid-cols-2 rounded-md p-1"
      >
        {(
          [
            ["signup", "Créer un compte"],
            ["signin", "Se connecter"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cx(
              "min-h-11 rounded-[8px] text-[15px] font-medium transition-colors",
              tab === value ? "bg-bg text-ink shadow-sm" : "text-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <form action={googleSignInAction} onSubmit={() => setGooglePending(true)}>
        <input type="hidden" name="next" value={next} />
        <button
          type="submit"
          className={buttonClass("secondary", "lg", true)}
          disabled={googlePending}
        >
          {googlePending ? <Spinner /> : <GoogleMark />}
          Continuer avec Google
        </button>
      </form>

      <div className="text-subtle flex items-center gap-3 text-xs">
        <span className="bg-line h-px flex-1" />
        ou avec ton email
        <span className="bg-line h-px flex-1" />
      </div>

      {params.erreur ? <Notice>La connexion n&apos;a pas abouti. Réessaie.</Notice> : null}
      {error ? <Notice>{error}</Notice> : null}
      {confirmationSent ? (
        <Notice tone="success">
          Compte créé. Ouvre le lien reçu par email pour le confirmer, puis reviens ici.
        </Notice>
      ) : null}

      {tab === "signup" ? (
        <form action={signUp} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <Field label="Prénom" htmlFor="firstName">
            <TextInput
              id="firstName"
              name="firstName"
              autoComplete="given-name"
              required
              maxLength={40}
            />
          </Field>
          <Field label="Email" htmlFor="email-up">
            <TextInput
              id="email-up"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
            />
          </Field>
          <Field label="Mot de passe" htmlFor="password-up" hint="8 caractères minimum.">
            <TextInput
              id="password-up"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </Field>
          <Button type="submit" size="lg" block disabled={signingUp}>
            {signingUp ? <Spinner /> : null}
            Créer mon compte
          </Button>
        </form>
      ) : (
        <form action={signIn} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <Field label="Email" htmlFor="email-in">
            <TextInput
              id="email-in"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
            />
          </Field>
          <Field label="Mot de passe" htmlFor="password-in">
            <TextInput
              id="password-in"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </Field>
          <Button type="submit" size="lg" block disabled={signingIn}>
            {signingIn ? <Spinner /> : null}
            Se connecter
          </Button>
        </form>
      )}

      <p className="text-muted text-center text-sm">Gratuit. Pas besoin d&apos;email scolaire.</p>
    </div>
  );
}

function GoogleMark() {
  // Logo « G » de Google (couleurs officielles imposées par Google pour ce bouton).
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}
