"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, Menu, Wallet, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { NAV, isActive } from "./nav";
import { APP_NAME } from "@/lib/brand";

export function AppShell({ name, children }: { name: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  const links = (
    <nav className="flex flex-col gap-0.5 px-3">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 text-sm",
              active ? "bg-white/10 font-medium text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full w-64 flex-col bg-slate-900 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="mb-6 flex items-center gap-2.5 px-6">
        <span className="flex h-8 w-8 items-center justify-center bg-emerald-600">
          <Wallet className="h-4 w-4 text-white" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">{APP_NAME}</p>
          <p className="truncate text-xs text-slate-400">{name}</p>
        </div>
      </div>
      {links}
      <div className="mt-auto px-3">
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-[100dvh] overflow-hidden">
      <aside className="hidden lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative h-full w-64">
            {sidebar}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-2 top-[max(0.75rem,env(safe-area-inset-top))] p-2 text-slate-300"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center border border-slate-200"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <p className="text-sm font-semibold">{APP_NAME}</p>
        </header>

        <main className="flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-6xl p-4 pb-28 sm:p-6 lg:p-8">{children}</div>
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          {NAV.filter((n) => n.mobile).map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px]",
                  active ? "font-medium text-emerald-700" : "text-slate-500"
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.short}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
