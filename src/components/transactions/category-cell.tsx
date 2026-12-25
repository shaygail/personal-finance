"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { rememberCategory, setCategory } from "@/app/(app)/transactions/actions";
import type { CategoryOption } from "@/lib/data";
import { suggestPattern } from "@/lib/categorise";

const KIND_LABEL = { income: "Money in", expense: "Spending", transfer: "Between my accounts" } as const;

export function CategorySelect({
  categories,
  value,
  name,
  id,
  onChange,
  className,
}: {
  categories: CategoryOption[];
  value: string;
  name?: string;
  id?: string;
  onChange?: (v: string) => void;
  className?: string;
}) {
  return (
    <select
      id={id}
      name={name}
      value={onChange ? value : undefined}
      defaultValue={onChange ? undefined : value}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      className={className}
    >
      <option value="">Not sorted</option>
      {(["expense", "income", "transfer"] as const).map((kind) => (
        <optgroup key={kind} label={KIND_LABEL[kind]}>
          {categories
            .filter((c) => c.kind === kind)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

export function CategoryCell({
  transactionId,
  description,
  categoryId,
  categories,
}: {
  transactionId: string;
  description: string;
  categoryId: string | null;
  categories: CategoryOption[];
}) {
  const [value, setValue] = useState(categoryId ?? "");
  const [offer, setOffer] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const pattern = suggestPattern(description);
  const color = categories.find((c) => c.id === value)?.color ?? "#3a4048";

  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <CategorySelect
          categories={categories}
          value={value}
          onChange={(v) => {
            setValue(v);
            setMessage("");
            setOffer(Boolean(v));
            start(() => setCategory(transactionId, v || null));
          }}
          className={`-my-1 w-full min-w-0 max-w-56 border-0 bg-transparent py-1 text-sm focus:outline-none focus:ring-1 focus:ring-line ${value ? "text-ink-soft" : "text-accent-ink"} ${pending ? "opacity-50" : ""}`}
        />
      </div>
      {offer && (
        <button
          type="button"
          className="ml-4 text-left text-xs text-accent-ink hover:underline"
          onClick={() => {
            setOffer(false);
            start(async () => {
              const r = await rememberCategory(pattern, value);
              setMessage(r.sorted ? `Saved · sorted ${r.sorted} more` : "Saved for next time");
              if (r.sorted) setTimeout(() => router.refresh(), 1500);
            });
          }}
        >
          Always use this for “{pattern}”
        </button>
      )}
      {message && <p className="ml-4 text-xs text-ink-muted">{message}</p>}
    </div>
  );
}
