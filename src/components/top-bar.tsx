import Link from "next/link";
import { Store } from "lucide-react";

export function TopBar() {
  return (
    <header className="flex h-14 items-center justify-between border-b bg-background px-4">
      <Link href="/" className="flex items-center gap-2 font-semibold">
        <Store className="size-5" />
        <span>Shopify Dashboard</span>
      </Link>
    </header>
  );
}
