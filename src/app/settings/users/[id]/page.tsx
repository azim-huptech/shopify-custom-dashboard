"use client";

import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/page-header";
import { apiFetch, ApiError } from "@/components/fetcher";

type UserPayload = {
  user: {
    id: string;
    email: string;
    name: string;
    isActive: boolean;
    createdAt: string;
    roles: { id: string; name: string }[];
  };
};

type RolesPayload = { roles: { id: string; name: string; description: string | null }[] };

export default function EditUserPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data } = useSWR<UserPayload>(`/api/settings/users/${id}`, apiFetch);
  const { data: rolesData } = useSWR<RolesPayload>("/api/settings/roles", apiFetch);

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [roleIds, setRoleIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    setName(data.user.name);
    setIsActive(data.user.isActive);
    setRoleIds(new Set(data.user.roles.map((r) => r.id)));
  }, [data]);

  function toggleRole(rid: string) {
    const copy = new Set(roleIds);
    if (copy.has(rid)) copy.delete(rid);
    else copy.add(rid);
    setRoleIds(copy);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/api/settings/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          isActive,
          roleIds: [...roleIds],
          ...(password ? { password } : {}),
        }),
      });
      toast.success("User saved");
      setPassword("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function onDeactivate() {
    if (!confirm("Deactivate this user? They will no longer be able to sign in.")) return;
    try {
      await apiFetch(`/api/settings/users/${id}`, { method: "DELETE" });
      toast.success("User deactivated");
      router.push("/settings/users");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to deactivate");
    }
  }

  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={data.user.name} description={data.user.email} />
      <form onSubmit={onSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Reset password</Label>
              <Input
                id="password"
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to keep the current password"
              />
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label className="text-sm">Active</Label>
                <p className="text-xs text-muted-foreground">Inactive users cannot sign in.</p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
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
              </div>
            </div>
            <div className="flex justify-between gap-2">
              <Button type="button" variant="destructive" onClick={onDeactivate} disabled={!data.user.isActive}>
                Deactivate
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
