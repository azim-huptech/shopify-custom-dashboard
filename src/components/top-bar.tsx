import Link from "next/link";
import { Store } from "lucide-react";

import { SignOutButton } from "@/components/sign-out-button";

export function TopBar({ user }: { user?: { name: string; email: string } }) {
  return (
    <header className="flex h-14 items-center justify-between border-b bg-background px-4">
      <Link href="/" className="flex items-center gap-2 font-semibold">
        <Store className="size-5" />
        <span>Shopify Dashboard</span>
      </Link>
      {user && (
        <div className="flex items-center gap-3 text-sm">
          <div className="hidden text-right sm:block">
            <div className="font-medium leading-tight">{user.name}</div>
            <div className="text-xs text-muted-foreground leading-tight">{user.email}</div>
          </div>
          <SignOutButton />
        </div>
      )}
    </header>
  );
}
