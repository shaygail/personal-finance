"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/brand";
import { Logo } from "./logo";
import { NAV, isActive } from "./nav";

export function AppShell({ name, children }: { name: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  const sidebar = (
    <div className="flex h-full w-64 flex-col border-r border-line bg-paper-2 pb-6 pt-[max(2rem,env(safe-area-inset-top))]">
      <div className="mb-10 flex items-center gap-3 px-6">
        <Logo />
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-ink">{APP_NAME}</p>
          <p className="truncate text-xs text-ink-muted">{name}</p>
        </div>
      </div>
      <nav className="flex flex-col">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 border-l-2 px-6 py-3 text-sm transition-colors",
                active ? "border-accent text-ink" : "border-transparent text-ink-muted hover:text-ink"
              )}
            >
              <item.icon className="h-4 w-4" strokeWidth={1.75} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <button
        type="button"
        onClick={() => signOut({ callbackUrl: "/login" })}
        className="mt-auto flex items-center gap-3 px-6 py-3 text-sm text-ink-muted hover:text-ink"
      >
        <LogOut className="h-4 w-4" strokeWidth={1.75} />
        Sign out
      </button>
    </div>
  );

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-paper">
      <aside className="hidden lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="relative h-full w-64">
            {sidebar}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-[max(1.5rem,env(safe-area-inset-top))] p-2 text-ink-muted"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden">
          <div className="flex items-center gap-2.5">
            <Logo className="h-6 w-6" />
            <p className="text-sm font-semibold uppercase tracking-[0.16em]">{APP_NAME}</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center text-ink-soft"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </header>

        <main className="flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-6xl px-5 pb-32 pt-8 sm:px-8 lg:px-12 lg:pb-16 lg:pt-12">{children}</div>
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-paper-2/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {NAV.filter((n) => n.mobile).map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 pb-2.5 pt-3 text-[11px] tracking-wide",
                  active ? "text-accent-ink" : "text-ink-muted"
                )}
              >
                <item.icon className="h-5 w-5" strokeWidth={1.75} />
                {item.short}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
