"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ListChecks, PlusCircle, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/logs", label: "Work Logs", icon: ListChecks },
  { href: "/logs/new", label: "Add Work Log", icon: PlusCircle },
];

const SHARED_ITEM: NavItem = { href: "/shared", label: "Shared with me", icon: Users };

function isActive(pathname: string, href: string) {
  if (href === "/" || href === "/logs") return pathname === href;
  return pathname.startsWith(href);
}

export function NavLinks({ onNavigate, showShared }: { onNavigate?: () => void; showShared?: boolean }) {
  const pathname = usePathname();
  const items = showShared ? [...NAV_ITEMS, SHARED_ITEM] : NAV_ITEMS;

  return (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {items.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
