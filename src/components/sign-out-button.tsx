"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const router = useRouter();
  async function onClick() {
    await fetch("/api/auth/sign-out", { method: "POST" });
    router.replace("/sign-in");
    router.refresh();
  }
  return (
    <Button variant="ghost" size="sm" onClick={onClick}>
      <LogOut className="size-4" />
      <span className="ml-1 hidden sm:inline">Sign out</span>
    </Button>
  );
}
