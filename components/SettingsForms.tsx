"use client";

import { useActionState } from "react";
import {
  changePasswordAction,
  changePinAction,
  deleteEverythingAction,
  resetHistoryAction,
  signOutOthersAction,
  updateChildAction,
  type FormState,
} from "@/app/actions";
import { Field } from "./AuthForms";
import { btn, input } from "./ui";

const danger =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-700 px-5 py-3 font-semibold text-white hover:bg-rose-800 disabled:opacity-50";

/** Result line under a form: errors are announced at once (alert), successes politely. */
function Message({ state }: { state: FormState }) {
  return (
    <>
      {state.error ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-700">
          {state.error}
        </p>
      ) : null}
      <div aria-live="polite">
        {!state.error && state.ok ? (
          <p className="rounded-xl bg-emerald-50 px-4 py-3 text-emerald-800">{state.ok}</p>
        ) : null}
      </div>
    </>
  );
}

export function ChildProfileForm({
  name,
  timeZone,
  zones,
}: {
  name: string;
  timeZone: string;
  zones: readonly { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(updateChildAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Child's first name or nickname">
        <input name="childName" type="text" maxLength={40} required defaultValue={name} autoComplete="off" className={input} />
      </Field>
      <Field label="Time zone" help="Decides when a new day and a new week (Monday) start.">
        <select name="timeZone" defaultValue={timeZone} className={input}>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.label}
            </option>
          ))}
        </select>
      </Field>
      <Message state={state} />
      <button type="submit" disabled={pending} className={btn.primary}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

export function ChangePinForm() {
  const [state, action, pending] = useActionState(changePinAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Your password">
        <input name="password" type="password" autoComplete="current-password" required className={input} />
      </Field>
      <Field label="New PIN (4 to 6 digits)">
        <input name="pin" type="password" inputMode="numeric" pattern="\d{4,6}" autoComplete="off" required className={input} />
      </Field>
      <Field label="New PIN again">
        <input name="confirmPin" type="password" inputMode="numeric" pattern="\d{4,6}" autoComplete="off" required className={input} />
      </Field>
      <Message state={state} />
      <button type="submit" disabled={pending} className={btn.primary}>
        {pending ? "Saving…" : "Change PIN"}
      </button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Current password">
        <input name="current" type="password" autoComplete="current-password" required className={input} />
      </Field>
      <Field label="New password" help="At least 10 characters.">
        <input name="password" type="password" autoComplete="new-password" minLength={10} required className={input} />
      </Field>
      <Field label="New password again">
        <input name="confirm" type="password" autoComplete="new-password" required className={input} />
      </Field>
      <Message state={state} />
      <button type="submit" disabled={pending} className={btn.primary}>
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}

export function SignOutOthersForm({ others }: { others: number }) {
  const [state, action, pending] = useActionState(signOutOthersAction, {});
  return (
    <form action={action} className="space-y-3">
      <p className="text-slate-700">
        {others === 0
          ? "No other device is signed in."
          : `Signed in on ${others} other ${others === 1 ? "device or browser" : "devices or browsers"}.`}
      </p>
      <Message state={state} />
      <button type="submit" disabled={pending || others === 0} className={btn.secondary}>
        {pending ? "Signing out…" : "Sign out other devices"}
      </button>
    </form>
  );
}

function DangerForm({
  word,
  action: serverAction,
  button,
  pendingText,
}: {
  word: "RESET" | "DELETE";
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  button: string;
  pendingText: string;
}) {
  const [state, action, pending] = useActionState(serverAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Your password">
        <input name="password" type="password" autoComplete="current-password" required className={input} />
      </Field>
      <Field label={`Type ${word} to confirm`}>
        <input name="confirmWord" type="text" autoComplete="off" autoCapitalize="characters" required className={input} />
      </Field>
      <Message state={state} />
      <button type="submit" disabled={pending} className={danger}>
        {pending ? pendingText : button}
      </button>
    </form>
  );
}

export function ResetHistoryForm() {
  return <DangerForm word="RESET" action={resetHistoryAction} button="Clear learning history" pendingText="Clearing…" />;
}

export function DeleteEverythingForm() {
  return (
    <DangerForm word="DELETE" action={deleteEverythingAction} button="Delete everything" pendingText="Deleting…" />
  );
}
