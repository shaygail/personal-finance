"use client";

import { useActionState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import type { CatState } from "@/app/(app)/categories/actions";

type Action = (prev: CatState, formData: FormData) => Promise<CatState>;

function Status({ state }: { state: CatState }) {
  if (state?.error) return <p className="text-xs text-red-600">{state.error}</p>;
  if (state?.ok) return <p className="text-xs text-emerald-700">{state.ok}</p>;
  return null;
}

export function CategoryRow({
  action,
  values,
  resetOnSave,
  submitLabel = "Save",
}: {
  action: Action;
  values: { name: string; kind: string; color: string; monthlyBudget: string };
  resetOnSave?: boolean;
  submitLabel?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (p: CatState, fd: FormData) => {
    const r = await action(p, fd);
    if (r?.ok && resetOnSave) ref.current?.reset();
    return r;
  }, undefined);

  return (
    <form ref={ref} action={formAction} className="grid grid-cols-[2.25rem_1fr] gap-2 sm:grid-cols-[2.25rem_1fr_9rem_8rem_auto] sm:items-center">
      <input
        type="color"
        name="color"
        defaultValue={values.color}
        className="h-10 w-9 cursor-pointer border border-slate-300 bg-white p-1"
        aria-label="Colour"
      />
      <Input name="name" defaultValue={values.name} placeholder="Category name" aria-label="Name" required />
      <Select name="kind" defaultValue={values.kind} aria-label="Type" className="col-start-2 sm:col-start-auto">
        <option value="expense">Spending</option>
        <option value="income">Money in</option>
        <option value="transfer">Between my accounts</option>
      </Select>
      <Input
        name="monthlyBudget"
        inputMode="decimal"
        defaultValue={values.monthlyBudget}
        placeholder="Budget / mo"
        aria-label="Monthly budget"
        className="col-start-2 sm:col-start-auto"
      />
      <Button type="submit" variant="outline" disabled={pending} className="col-start-2 sm:col-start-auto">
        {submitLabel}
      </Button>
      <div className="col-start-2 sm:col-span-4">
        <Status state={state} />
      </div>
    </form>
  );
}

export function RuleForm({ action, categories }: { action: Action; categories: { id: string; name: string }[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (p: CatState, fd: FormData) => {
    const r = await action(p, fd);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={formAction} className="flex flex-wrap items-center gap-2">
      <Input name="pattern" placeholder="When the description has…" className="min-w-40 flex-1" aria-label="Words to match" required />
      <Select name="categoryId" className="w-auto" aria-label="Category" required defaultValue="">
        <option value="" disabled>
          Category
        </option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="outline" disabled={pending}>
        Add rule
      </Button>
      <div className="w-full">
        <Status state={state} />
      </div>
    </form>
  );
}
