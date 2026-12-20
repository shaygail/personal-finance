"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { changePassword } from "@/app/(app)/settings/actions";

export function PasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, undefined);
  return (
    <form action={formAction} className="max-w-sm space-y-4">
      <Field label="Current password" htmlFor="current">
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" htmlFor="next" hint="At least 8 characters">
        <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
      <Button type="submit" disabled={pending}>
        Change password
      </Button>
    </form>
  );
}
