"use client";

import { useActionState } from "react";
import { loginAction, setupAction, unlockAction, type FormState } from "@/app/actions";
import { btn, input } from "./ui";

function ErrorText({ state }: { state: FormState }) {
  return state.error ? (
    <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-700">
      {state.error}
    </p>
  ) : null;
}

export function Field({ label, children, help }: { label: string; children: React.ReactNode; help?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block font-semibold text-slate-700">{label}</span>
      {children}
      {help ? <span className="mt-1 block text-sm text-slate-500">{help}</span> : null}
    </label>
  );
}

export function SetupForm() {
  const [state, action, pending] = useActionState(setupAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Your email (parent)">
        <input name="email" type="email" autoComplete="email" required className={input} />
      </Field>
      <Field label="Password" help="At least 10 characters.">
        <input name="password" type="password" autoComplete="new-password" minLength={10} required className={input} />
      </Field>
      <Field label="Confirm password">
        <input name="confirm" type="password" autoComplete="new-password" required className={input} />
      </Field>
      <Field label="Parent PIN (4 to 6 digits)" help="Your child needs this PIN to leave the learning area. Keep it secret.">
        <input name="pin" type="password" inputMode="numeric" pattern="\d{4,6}" autoComplete="off" required className={input} />
      </Field>
      <Field label="Child's first name or nickname" help="Only this name is stored about your child.">
        <input name="childName" type="text" maxLength={40} autoComplete="off" required className={input} />
      </Field>
      <ErrorText state={state} />
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Setting up…" : "Create our family space"}
      </button>
    </form>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Email">
        <input name="email" type="email" autoComplete="email" required className={input} />
      </Field>
      <Field label="Password">
        <input name="password" type="password" autoComplete="current-password" required className={input} />
      </Field>
      <ErrorText state={state} />
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}

export function PinForm() {
  const [state, action, pending] = useActionState(unlockAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Parent PIN">
        <input
          name="pin"
          type="password"
          inputMode="numeric"
          pattern="\d{4,6}"
          autoComplete="off"
          required
          autoFocus
          className={`${input} text-center text-2xl tracking-[0.5em]`}
        />
      </Field>
      <ErrorText state={state} />
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Checking…" : "Unlock parent area"}
      </button>
    </form>
  );
}
