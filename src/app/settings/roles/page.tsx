"use client";

import Link from "next/link";
import useSWR from "swr";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { apiFetch } from "@/components/fetcher";

type Payload = {
  roles: { id: string; name: string; description: string | null; userCount: number; permissionIds: string[] }[];
  permissions: { id: string; resource: string; action: string }[];
};

export default function RolesPage() {
  const { data, isLoading, error } = useSWR<Payload>("/api/settings/roles", apiFetch);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Roles"
        description="Define which dashboard modules each group of users can access."
        actions={
          <Button asChild>
            <Link href="/settings/roles/new">
              <Plus className="size-4" /> New role
            </Link>
          </Button>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>All roles</CardTitle>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="text-sm text-destructive">Failed to load roles.</p>
          ) : isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.roles.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-muted-foreground">{r.description}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{r.permissionIds.length}</Badge>
                    </TableCell>
                    <TableCell>{r.userCount}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/settings/roles/${r.id}`}>Edit</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
