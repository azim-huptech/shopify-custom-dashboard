"use client";

import { useRouter } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHeader } from "@/components/page-header";
import { apiFetch, ApiError } from "@/components/fetcher";

type RolesPayload = { roles: { id: string; name: string; description: string | null }[] };

export default function NewUserPage() {
  const router = useRouter();
  const { data: rolesData } = useSWR<RolesPayload>("/api/settings/roles", apiFetch);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [roleIds, setRoleIds] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  function toggleRole(id: string) {
    const copy = new Set(roleIds);
    if (copy.has(id)) copy.delete(id);
    else copy.add(id);
    setRoleIds(copy);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/settings/users", {
        method: "POST",
        body: JSON.stringify({ email, name, password, roleIds: [...roleIds] }),
      });
      toast.success("User created");
      router.push("/settings/users");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create user");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="New user" description="Create a dashboard account and assign roles." />
      <form onSubmit={onSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Initial password</Label>
              <Input
                id="password"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">At least 8 characters. Share it with the user; they can change it after signing in.</p>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Roles</Label>
              <div className="flex flex-col gap-2 rounded-md border p-3">
                {rolesData?.roles.map((r) => (
                  <label key={r.id} className="flex items-start gap-2 text-sm">
                    <Checkbox checked={roleIds.has(r.id)} onCheckedChange={() => toggleRole(r.id)} />
                    <div>
                      <div className="font-medium">{r.name}</div>
                      {r.description && <div className="text-xs text-muted-foreground">{r.description}</div>}
                    </div>
                  </label>
                ))}
                {rolesData && rolesData.roles.length === 0 && (
                  <p className="text-xs text-muted-foreground">Create a role first.</p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => router.back()}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Creating…" : "Create user"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
