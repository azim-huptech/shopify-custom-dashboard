"use client";

import { useState } from "react";
import useSWR from "swr";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { apiFetch } from "@/components/fetcher";

type Entry = {
  id: string;
  action: string;
  resource: string;
  resourceId: string | null;
  metadata: unknown;
  createdAt: string;
  user: { id: string; email: string; name: string } | null;
};

export default function AuditPage() {
  const [resource, setResource] = useState("");
  const [action, setAction] = useState("");
  const qs = new URLSearchParams();
  if (resource) qs.set("resource", resource);
  if (action) qs.set("action", action);
  const { data, isLoading } = useSWR<{ entries: Entry[] }>(
    `/api/settings/audit${qs.size ? `?${qs.toString()}` : ""}`,
    apiFetch,
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Audit log"
        description="Recent writes made through the dashboard. Entries are kept forever and cannot be edited."
      />
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="resource">Resource</Label>
            <Input
              id="resource"
              placeholder="e.g. settings, auth, orders"
              value={resource}
              onChange={(e) => setResource(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="action">Action</Label>
            <Input
              id="action"
              placeholder="e.g. user.create"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Entries</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.entries.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-nowrap text-xs">{new Date(e.createdAt).toLocaleString()}</TableCell>
                    <TableCell className="text-sm">{e.user ? e.user.name : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{e.action}</Badge>
                    </TableCell>
                    <TableCell>{e.resource}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{e.resourceId}</TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                      {e.metadata ? JSON.stringify(e.metadata) : ""}
                    </TableCell>
                  </TableRow>
                ))}
                {data && data.entries.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-sm text-muted-foreground">
                      No entries yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
