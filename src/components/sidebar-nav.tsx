"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Package,
  Percent,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tags,
  Users,
  UserCog,
} from "lucide-react";

import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, perm: "dashboard:view" },
  { href: "/orders", label: "Orders", icon: ShoppingCart, perm: "orders:view" },
  { href: "/products", label: "Products", icon: Package, perm: "products:view" },
  { href: "/inventory", label: "Inventory", icon: Boxes, perm: "inventory:view" },
  { href: "/collections", label: "Collections", icon: Tags, perm: "collections:view" },
  { href: "/customers", label: "Customers", icon: Users, perm: "customers:view" },
  { href: "/discounts", label: "Discounts", icon: Percent, perm: "discounts:view" },
];

const settingsLinks = [
  { href: "/settings/users", label: "Users", icon: UserCog, perm: "settings:view" },
  { href: "/settings/roles", label: "Roles", icon: ShieldCheck, perm: "settings:view" },
  { href: "/settings/audit", label: "Audit log", icon: ClipboardList, perm: "audit:view" },
];

export function SidebarNav({ permissions }: { permissions: string[] }) {
  const pathname = usePathname();
  const canSee = (perm: string) => permissions.includes(perm);
  const visibleSettings = settingsLinks.filter((l) => canSee(l.perm));

  return (
    <nav className="flex flex-col gap-1 p-3 text-sm">
      {links.filter((l) => canSee(l.perm)).map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 font-medium transition-colors",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="size-4" />
            <span>{label}</span>
          </Link>
        );
      })}
      {visibleSettings.length > 0 && (
        <>
          <div className="mt-4 flex items-center gap-2 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Settings className="size-3.5" />
            <span>Settings</span>
          </div>
          {visibleSettings.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 font-medium transition-colors",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                <Icon className="size-4" />
                <span>{label}</span>
              </Link>
            );
          })}
        </>
      )}
    </nav>
  );
}
