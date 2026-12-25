"use client";

import { useActionState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import type { FundFormState } from "@/app/(app)/funds/actions";

type Action = (prev: FundFormState, formData: FormData) => Promise<FundFormState>;

export function MovementForm({ action }: { action: Action }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: FundFormState, fd: FormData) => {
    const r = await action(prev, fd);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);

  return (
    <form ref={ref} action={formAction} className="flex flex-wrap items-end gap-2">
      <Select name="direction" defaultValue="in" className="w-auto" aria-label="Add or take out">
        <option value="in">Add</option>
        <option value="out">Take out</option>
      </Select>
      <Input name="amount" inputMode="decimal" placeholder="$0.00" className="w-28" aria-label="Amount" required />
      <Input name="note" placeholder="Note (optional)" className="min-w-32 flex-1" aria-label="Note" />
      <Button type="submit" variant="outline" disabled={pending}>
        Save
      </Button>
      {state?.error && <p className="w-full text-xs text-danger">{state.error}</p>}
      {state?.ok && <p className="w-full text-xs text-accent-ink">{state.ok}</p>}
    </form>
  );
}

type FundValues = {
  name: string;
  kind: string;
  target: string;
  targetDate: string;
  monthlyContribution: string;
  accountId: string;
  color: string;
};

const COLORS = ["#5b9bdb", "#7fb89a", "#d98a7e", "#d9a46f", "#b59ad6", "#6fc2b0", "#9aa3ae"];

export function FundForm({
  action,
  values,
  accounts,
  isNew,
}: {
  action: Action;
  values: FundValues;
  accounts: { id: string; name: string }[];
  isNew?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name">
          <Input id="name" name="name" defaultValue={values.name} placeholder="e.g. Japan trip" required />
        </Field>
        <Field label="Type" htmlFor="kind">
          <Select id="kind" name="kind" defaultValue={values.kind}>
            <option value="emergency">Emergency fund</option>
            <option value="travel">Travel</option>
            <option value="savings">Savings</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Target" htmlFor="target" hint="Optional">
          <Input id="target" name="target" inputMode="decimal" defaultValue={values.target} placeholder="$0" />
        </Field>
        <Field label="Reach it by" htmlFor="targetDate" hint="Optional">
          <Input id="targetDate" name="targetDate" type="date" defaultValue={values.targetDate} />
        </Field>
        <Field label="I plan to put in each month" htmlFor="monthlyContribution" hint="Optional">
          <Input id="monthlyContribution" name="monthlyContribution" inputMode="decimal" defaultValue={values.monthlyContribution} placeholder="$0" />
        </Field>
        <Field
          label="Kept in its own account?"
          htmlFor="accountId"
          hint="If this money sits in its own savings account, link it and the balance follows that account."
        >
          <Select id="accountId" name="accountId" defaultValue={values.accountId}>
            <option value="">No, I’ll record what I put in</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                Yes: {a.name}
              </option>
            ))}
          </Select>
        </Field>
        {isNew && (
          <Field label="Already saved" htmlFor="opening" hint="Only used when it isn’t linked to an account">
            <Input id="opening" name="opening" inputMode="decimal" placeholder="$0" />
          </Field>
        )}
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-ink-soft">Colour</legend>
        <div className="flex gap-2">
          {COLORS.map((c) => (
            <label key={c} className="cursor-pointer">
              <input type="radio" name="color" value={c} defaultChecked={values.color === c} className="peer sr-only" />
              <span
                className="block h-7 w-7 rounded-full ring-offset-2 ring-offset-paper peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent"
                style={{ backgroundColor: c }}
              />
              <span className="sr-only">{c}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-accent-ink">{state.ok}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : isNew ? "Create fund" : "Save"}
      </Button>
    </form>
  );
}
