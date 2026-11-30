"use client";

import { useActionState } from "react";
import type { FormState } from "./auth-actions";

type Field = { name: string; label: string; type: string; autoComplete: string; inputMode?: "numeric"; pattern?: string; maxLength?: number };

/** Formulaire d'authentification (mot de passe ou code) relié à une action serveur. */
export function AuthForm({
  action,
  fields,
  submit,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="auth-form">
      {fields.map((f, i) => (
        <label key={f.name} className="field">
          <span>{f.label}</span>
          <input
            name={f.name}
            type={f.type}
            autoComplete={f.autoComplete}
            inputMode={f.inputMode}
            pattern={f.pattern}
            maxLength={f.maxLength}
            required
            autoFocus={i === 0}
          />
        </label>
      ))}
      {state?.error && (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      )}
      <button className="a-btn a-btn--gold" type="submit" disabled={pending}>
        {pending ? "Vérification…" : submit}
      </button>
    </form>
  );
}
