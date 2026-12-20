import { X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { CategoryDot } from "@/components/ui/money";
import { CategoryRow, RuleForm } from "@/components/categories/category-forms";
import { db } from "@/lib/db";
import { addRule, deleteCategory, deleteRule, saveCategory } from "./actions";

const GROUPS = [
  { kind: "expense", label: "Spending" },
  { kind: "income", label: "Money in" },
  { kind: "transfer", label: "Between my accounts (not counted as in or out)" },
];

export default async function CategoriesPage() {
  const [categories, rules] = await Promise.all([
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { transactions: true } } } }),
    db.rule.findMany({ orderBy: { pattern: "asc" }, include: { category: { select: { name: true, color: true } } } }),
  ]);

  return (
    <>
      <PageHeader title="Categories" description="Sort spending into groups, set monthly budgets, and teach the app which payee goes where." />

      <div className="space-y-6">
        {GROUPS.map((g) => (
          <Card key={g.kind}>
            <CardHeader>
              <CardTitle>{g.label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {categories
                .filter((c) => c.kind === g.kind)
                .map((c) => (
                  <div key={c.id} className="flex items-start gap-2">
                    <div className="flex-1">
                      <CategoryRow
                        action={saveCategory.bind(null, c.id)}
                        values={{ name: c.name, kind: c.kind, color: c.color, monthlyBudget: c.monthlyBudget?.toString() ?? "" }}
                      />
                    </div>
                    <form action={deleteCategory.bind(null, c.id)}>
                      <button
                        type="submit"
                        className="mt-2.5 p-1 text-slate-400 hover:text-red-600"
                        aria-label={`Delete ${c.name}`}
                        title={c._count.transactions ? `${c._count.transactions} transactions will become “Not sorted”` : "Delete"}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                ))}
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardHeader>
            <CardTitle>New category</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryRow
              action={saveCategory.bind(null, null)}
              values={{ name: "", kind: "expense", color: "#64748b", monthlyBudget: "" }}
              resetOnSave
              submitLabel="Add"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rules</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              New transactions whose description contains these words are sorted automatically. The longest match wins,
              so “uber eats” beats “uber”. Spaces and punctuation are ignored.
            </p>
            <RuleForm action={addRule} categories={categories.map((c) => ({ id: c.id, name: c.name }))} />
            <ul className="flex flex-wrap gap-2">
              {rules.map((r) => (
                <li key={r.id} className="flex items-center gap-1.5 border border-slate-200 bg-slate-50 py-1 pl-2.5 pr-1 text-sm">
                  <CategoryDot color={r.category.color} />
                  <span>{r.pattern}</span>
                  <span className="text-slate-400">→ {r.category.name}</span>
                  <form action={deleteRule.bind(null, r.id)}>
                    <button type="submit" className="p-0.5 text-slate-400 hover:text-red-600" aria-label={`Delete rule ${r.pattern}`}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
