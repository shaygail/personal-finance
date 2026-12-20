"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { CategorySelect } from "./category-cell";
import type { CategoryOption } from "@/lib/data";
import type { FormState } from "@/app/(app)/transactions/actions";

type Values = {
  date: string;
  description: string;
  amount: string;
  direction: "in" | "out";
  accountId: string;
  categoryId: string;
  note: string;
};

export function TransactionForm({
  action,
  values,
  accounts,
  categories,
  bankLine,
  submitLabel,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  values: Values;
  accounts: { id: string; name: string }[];
  categories: CategoryOption[];
  /** Imported from the bank: only the description, category and note can change */
  bankLine?: boolean;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const select = "h-11 w-full border border-slate-300 bg-white px-3 text-base sm:h-10 sm:text-sm";

  return (
    <form action={formAction} className="space-y-4">
      {bankLine && (
        <p className="border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          This came from your bank, so the date, amount and account stay as the bank has them.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Money" htmlFor="direction">
          <Select id="direction" name="direction" defaultValue={values.direction} disabled={bankLine}>
            <option value="out">Going out</option>
            <option value="in">Coming in</option>
          </Select>
          {bankLine && <input type="hidden" name="direction" value={values.direction} />}
        </Field>
        <Field label="Amount" htmlFor="amount">
          <Input id="amount" name="amount" inputMode="decimal" defaultValue={values.amount} placeholder="0.00" readOnly={bankLine} required />
        </Field>
        <Field label="Date" htmlFor="date">
          <Input id="date" name="date" type="date" defaultValue={values.date} readOnly={bankLine} required />
        </Field>
        <Field label="Account" htmlFor="accountId">
          <Select id="accountId" name="accountId" defaultValue={values.accountId} disabled={bankLine} required>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          {bankLine && <input type="hidden" name="accountId" value={values.accountId} />}
        </Field>
      </div>
      <Field label="Description" htmlFor="description">
        <Input id="description" name="description" defaultValue={values.description} placeholder="e.g. Haircut" required />
      </Field>
      <Field label="Category" htmlFor="categoryId" hint="Leave as “Not sorted” to sort it automatically from your rules.">
        <CategorySelect id="categoryId" name="categoryId" categories={categories} value={values.categoryId} className={select} />
      </Field>
      <Field label="Note" htmlFor="note">
        <Textarea id="note" name="note" defaultValue={values.note} rows={2} />
      </Field>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Link href="/transactions" className={buttonClass("ghost")}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
