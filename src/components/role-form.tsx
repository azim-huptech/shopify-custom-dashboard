"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { apiFetch, ApiError } from "@/components/fetcher";

export type Permission = { id: string; resource: string; action: string };

export function RoleForm({
  roleId,
  initial,
  permissions,
}: {
  roleId?: string;
  initial?: { name: string; description: string | null; permissionIds: string[] };
  permissions: Permission[];
}) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [permissionIds, setPermissionIds] = useState<Set<string>>(new Set(initial?.permissionIds ?? []));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initial) return;
    setName(initial.name);
    setDescription(initial.description ?? "");
    setPermissionIds(new Set(initial.permissionIds));
  }, [initial]);

  const grouped = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of permissions) {
      const list = map.get(p.resource) ?? [];
      list.push(p);
      map.set(p.resource, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  function togglePerm(id: string) {
    const copy = new Set(permissionIds);
    if (copy.has(id)) copy.delete(id);
    else copy.add(id);
    setPermissionIds(copy);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { name, description: description || null, permissionIds: [...permissionIds] };
      if (roleId) {
        await apiFetch(`/api/settings/roles/${roleId}`, { method: "PATCH", body: JSON.stringify(body) });
        toast.success("Role saved");
      } else {
        await apiFetch(`/api/settings/roles`, { method: "POST", body: JSON.stringify(body) });
        toast.success("Role created");
      }
      router.push("/settings/roles");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save role");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!roleId) return;
    if (!confirm("Delete this role? Users assigned to it must be updated first.")) return;
    try {
      await apiFetch(`/api/settings/roles/${roleId}`, { method: "DELETE" });
      toast.success("Role deleted");
      router.push("/settings/roles");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete");
    }
  }

  return (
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
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Permissions</Label>
            <div className="grid grid-cols-1 gap-3 rounded-md border p-3 md:grid-cols-2">
              {grouped.map(([resource, perms]) => (
                <div key={resource} className="rounded-md border p-2">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {resource}
                  </div>
                  <div className="flex flex-col gap-1">
                    {perms.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={permissionIds.has(p.id)} onCheckedChange={() => togglePerm(p.id)} />
                        <span className="capitalize">{p.action}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-between gap-2">
            {roleId ? (
              <Button type="button" variant="destructive" onClick={onDelete}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : roleId ? "Save" : "Create role"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
