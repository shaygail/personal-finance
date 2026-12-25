import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/brand";

/** A section divided by a hairline, not a box. */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return <section className={cn("border-t border-line", className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center justify-between gap-3 py-4", className)} {...props} />;
}

/** Section headings are small uppercase labels. */
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("label", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("pb-6", className)} {...props} />;
}

export function PageHeader({
  title,
  section,
  description,
  children,
}: {
  title: string;
  /** Corner label, e.g. "Funds" → "SETTLE / FUNDS" */
  section?: string;
  /** The page's one soft line */
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="label mb-4 hidden lg:block">
          {APP_NAME} / {section ?? title}
        </p>
        <h1 className="text-[32px] font-semibold leading-[36px] tracking-tight text-ink sm:text-[40px] sm:leading-[44px]">{title}</h1>
        {description && <p className="mt-2 font-serif text-lg italic text-ink-soft">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "in" | "out" | "neutral";
}) {
  return (
    <div className="border-t border-line pt-3">
      <p className="label">{label}</p>
      <p className={cn("tabular mt-2 text-[28px] font-semibold leading-8", tone === "in" ? "text-accent-ink" : "text-ink")}>
        {value}
      </p>
      {hint && <p className="mt-1 text-[13px] text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-sm text-ink-muted">{children}</p>;
}
