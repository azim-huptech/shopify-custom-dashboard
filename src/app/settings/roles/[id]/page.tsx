"use client";

import { useParams } from "next/navigation";
import useSWR from "swr";

import { PageHeader } from "@/components/page-header";
import { RoleForm, type Permission } from "@/components/role-form";
import { apiFetch } from "@/components/fetcher";

type RolePayload = {
  role: { id: string; name: string; description: string | null; userCount: number; permissionIds: string[] };
};
type RolesPayload = { permissions: Permission[] };

export default function EditRolePage() {
  const { id } = useParams<{ id: string }>();
  const { data: roleData } = useSWR<RolePayload>(`/api/settings/roles/${id}`, apiFetch);
  const { data: rolesData } = useSWR<RolesPayload>("/api/settings/roles", apiFetch);
  if (!roleData || !rolesData) return <p className="text-sm text-muted-foreground">Loading…</p>;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={roleData.role.name} description={`${roleData.role.userCount} users assigned`} />
      <RoleForm
        roleId={id}
        initial={{
          name: roleData.role.name,
          description: roleData.role.description,
          permissionIds: roleData.role.permissionIds,
        }}
        permissions={rolesData.permissions}
      />
    </div>
  );
}
