"use client";

import useSWR from "swr";

import { PageHeader } from "@/components/page-header";
import { RoleForm, type Permission } from "@/components/role-form";
import { apiFetch } from "@/components/fetcher";

type Payload = { permissions: Permission[] };

export default function NewRolePage() {
  const { data } = useSWR<Payload>("/api/settings/roles", apiFetch);
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="New role" description="Group permissions into a role you can assign to users." />
      <RoleForm permissions={data.permissions} />
    </div>
  );
}
