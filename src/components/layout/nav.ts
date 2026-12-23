import { CalendarClock, Landmark, LayoutDashboard, ListOrdered, PiggyBank, Settings, Tags } from "lucide-react";

export const NAV = [
  { href: "/", label: "Overview", short: "Home", icon: LayoutDashboard, mobile: true },
  { href: "/transactions", label: "In & out", short: "In & out", icon: ListOrdered, mobile: true },
  { href: "/funds", label: "Funds", short: "Funds", icon: PiggyBank, mobile: true },
  { href: "/upcoming", label: "Coming up", short: "Coming up", icon: CalendarClock, mobile: true },
  { href: "/accounts", label: "Accounts", short: "Accounts", icon: Landmark, mobile: false },
  { href: "/categories", label: "Categories", short: "Categories", icon: Tags, mobile: false },
  { href: "/settings", label: "Settings", short: "Settings", icon: Settings, mobile: false },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
