"use client";

import { useActionState, useRef } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import type { AccountFormState } from "@/app/(app)/accounts/actions";

type Action = (prev: AccountFormState, formData: FormData) => Promise<AccountFormState>;

function Status({ state }: { state: AccountFormState }) {
  if (state?.error) return <p className="text-sm text-red-600">{state.error}</p>;
  if (state?.ok) return <p className="text-sm text-emerald-700">{state.ok}</p>;
  return null;
}

function useResettingAction(action: Action) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: AccountFormState, fd: FormData) => {
    const r = await action(prev, fd);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return { ref, state, formAction, pending };
}

export function NewAccountForm({ action }: { action: Action }) {
  const { ref, state, formAction, pending } = useResettingAction(action);
  return (
    <form ref={ref} action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="acc-name">
          <Input id="acc-name" name="name" placeholder="e.g. ANZ Everyday" required />
        </Field>
        <Field label="Type" htmlFor="acc-kind">
          <Select id="acc-kind" name="kind" defaultValue="everyday">
            <option value="everyday">Everyday</option>
            <option value="savings">Savings</option>
            <option value="credit">Credit card</option>
            <option value="cash">Cash</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Bank" htmlFor="acc-bank" hint="Optional">
          <Input id="acc-bank" name="institution" placeholder="e.g. ANZ" />
        </Field>
        <Field
          label="Balance before your first imported transaction"
          htmlFor="acc-open"
          hint="So the balance here matches your bank. Credit cards: enter what you owed as a negative."
        >
          <Input id="acc-open" name="openingBalance" inputMode="decimal" placeholder="0.00" />
        </Field>
      </div>
      <Status state={state} />
      <Button type="submit" disabled={pending}>
        Add account
      </Button>
    </form>
  );
}

export function ImportForm({ action, accounts }: { action: Action; accounts: { id: string; name: string }[] }) {
  const { ref, state, formAction, pending } = useResettingAction(action);
  return (
    <form ref={ref} action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account" htmlFor="imp-acc">
          <Select id="imp-acc" name="accountId" required>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="CSV file" htmlFor="imp-file" hint="Lines you've already imported are skipped, so overlapping files are fine.">
          <Input id="imp-file" name="file" type="file" accept=".csv,text/csv" className="h-auto py-2" required />
        </Field>
      </div>
      <Status state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Importing…" : "Import"}
      </Button>
    </form>
  );
}

export function EditAccountForm({
  action,
  name,
  openingBalance,
  archived,
  linked,
}: {
  action: Action;
  name: string;
  openingBalance: number;
  archived: boolean;
  linked: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto_auto] sm:items-end">
      <Field label="Name" htmlFor={`n-${name}`}>
        <Input id={`n-${name}`} name="name" defaultValue={name} required />
      </Field>
      <Field label="Opening balance" htmlFor={`o-${name}`}>
        <Input id={`o-${name}`} name="openingBalance" inputMode="decimal" defaultValue={openingBalance.toFixed(2)} disabled={linked} />
      </Field>
      <label className="flex h-10 items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="archived" defaultChecked={archived} /> Hide
      </label>
      <Button type="submit" variant="outline" disabled={pending}>
        Save
      </Button>
      <div className="sm:col-span-4">
        <Status state={state} />
      </div>
    </form>
  );
}

export function SyncButton({ action }: { action: () => Promise<AccountFormState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-3">
      <Button type="submit" disabled={pending}>
        <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />
        {pending ? "Syncing…" : "Sync now"}
      </Button>
      <Status state={state} />
    </form>
  );
}
