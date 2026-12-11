"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Plus, Search } from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import { toast } from "sonner";

import { ApiError, apiFetch } from "@/components/fetcher";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Connection, DiscountListItem, DiscountStatus } from "@/lib/types";

const PAGE_SIZE = 20;

function buildQS(params: Record<string, string | null | undefined>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  return s.toString();
}

function fmtDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function statusVariant(s: DiscountStatus): "success" | "secondary" | "outline" {
  if (s === "ACTIVE") return "success";
  if (s === "SCHEDULED") return "secondary";
  return "outline";
}

function typeLabel(typename: string): string {
  const m: Record<string, string> = {
    DiscountCodeBasic: "Code · Basic",
    DiscountCodeBxgy: "Code · BXGY",
    DiscountCodeFreeShipping: "Code · Free shipping",
    DiscountCodeApp: "Code · App",
    DiscountAutomaticBasic: "Automatic · Basic",
    DiscountAutomaticBxgy: "Automatic · BXGY",
    DiscountAutomaticFreeShipping: "Automatic · Free shipping",
    DiscountAutomaticApp: "Automatic · App",
  };
  return m[typename] ?? typename;
}

function methodOf(typename: string): "CODE" | "AUTOMATIC" {
  return typename.startsWith("DiscountCode") ? "CODE" : "AUTOMATIC";
}

function DiscountsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "";
  const method = params.get("method") ?? "";
  const type = params.get("type") ?? "";
  const after = params.get("after") ?? "";
  const before = params.get("before") ?? "";

  const [search, setSearch] = useState(q);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const listKey = useMemo(
    () =>
      `/api/discounts?${buildQS({
        q,
        status,
        method,
        type,
        after,
        before,
        first: String(PAGE_SIZE),
      })}`,
    [q, status, method, type, after, before],
  );

  const { data, error, isLoading, mutate } = useSWR<Connection<DiscountListItem>>(listKey, (u: string) =>
    apiFetch<Connection<DiscountListItem>>(u),
  );

  const updateQuery = (next: Record<string, string | null>) => {
    const current = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "") current.delete(k);
      else current.set(k, v);
    }
    current.delete("after");
    current.delete("before");
    router.push(`/discounts?${current.toString()}`);
  };

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleAll = () => {
    if (!data) return;
    if (selected.size === data.nodes.length) setSelected(new Set());
    else setSelected(new Set(data.nodes.map((n) => n.id)));
  };

  const runBulk = async (action: "activate" | "deactivate" | "delete") => {
    if (selected.size === 0) return;
    if (action === "delete" && !confirm(`Delete ${selected.size} discount(s)? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ succeeded: string[]; failed: { id: string; error: string }[] }>(
        "/api/discounts/bulk",
        { method: "POST", body: JSON.stringify({ action, ids: Array.from(selected) }) },
      );
      if (res.failed.length > 0) {
        toast.error(`${res.succeeded.length} succeeded, ${res.failed.length} failed: ${res.failed[0].error}`);
      } else {
        toast.success(`${action} succeeded on ${res.succeeded.length} discount${res.succeeded.length === 1 ? "" : "s"}`);
      }
      setSelected(new Set());
      mutate();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Bulk action failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discounts"
        description="Code and automatic discounts"
        actions={
          <Button asChild size="sm">
            <Link href="/discounts/new">
              <Plus className="size-4" /> New discount
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        <form
          className="relative flex-1 min-w-[220px]"
          onSubmit={(e) => {
            e.preventDefault();
            updateQuery({ q: search || null });
          }}
        >
          <Search className="pointer-events-none absolute left-2 top-2.5 size-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title or code…" className="pl-8" />
        </form>
        <Select value={status || "ANY"} onValueChange={(v) => updateQuery({ status: v === "ANY" ? null : v })}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any status</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="SCHEDULED">Scheduled</SelectItem>
            <SelectItem value="EXPIRED">Expired</SelectItem>
          </SelectContent>
        </Select>
        <Select value={method || "ANY"} onValueChange={(v) => updateQuery({ method: v === "ANY" ? null : v })}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Method" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any method</SelectItem>
            <SelectItem value="CODE">Code</SelectItem>
            <SelectItem value="AUTOMATIC">Automatic</SelectItem>
          </SelectContent>
        </Select>
        <Select value={type || "ANY"} onValueChange={(v) => updateQuery({ type: v === "ANY" ? null : v })}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any type</SelectItem>
            <SelectItem value="BASIC">Basic</SelectItem>
            <SelectItem value="BXGY">Buy X Get Y</SelectItem>
            <SelectItem value="FREE_SHIPPING">Free shipping</SelectItem>
            <SelectItem value="APP">App</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
          <span className="text-sm">{selected.size} selected</span>
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => runBulk("activate")}>Activate</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => runBulk("deactivate")}>Deactivate</Button>
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => runBulk("delete")}>Delete</Button>
          </div>
        </div>
      )}

      {error && <ErrorState message={error.message} onRetry={() => mutate()} />}

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <Checkbox
                  checked={!!data && selected.size === data.nodes.length && data.nodes.length > 0}
                  onCheckedChange={toggleAll}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Starts</TableHead>
              <TableHead>Ends</TableHead>
              <TableHead className="text-right">Uses</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell>
                </TableRow>
              ))
            ) : data && data.nodes.length > 0 ? (
              data.nodes.map((node) => {
                const d = node.codeDiscount;
                if (!d) return null;
                const isCode = methodOf(d.__typename) === "CODE";
                const code = d.codes?.nodes?.[0]?.code;
                return (
                  <TableRow key={node.id}>
                    <TableCell>
                      <Checkbox
                        checked={selected.has(node.id)}
                        onCheckedChange={() => toggle(node.id)}
                        aria-label="Select"
                      />
                    </TableCell>
                    <TableCell>
                      <Link href={`/discounts/${encodeURIComponent(node.id)}`} className="font-medium hover:underline">
                        {d.title || "—"}
                      </Link>
                      {isCode && code && (
                        <div className="mt-1">
                          <Badge variant="secondary" className="font-mono text-xs">{code}</Badge>
                        </div>
                      )}
                      {d.summary && (
                        <div className="mt-1 text-xs text-muted-foreground line-clamp-1">{d.summary}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{typeLabel(d.__typename)}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(d.status)}>{d.status}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDate(d.startsAt)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDate(d.endsAt)}</TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      {d.asyncUsageCount ?? 0}
                      {d.usageLimit ? ` / ${d.usageLimit}` : ""}
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-10">
                  No discounts match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {data && (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!data.pageInfo.hasPreviousPage}
            onClick={() =>
              data.pageInfo.startCursor &&
              router.push(`/discounts?${buildQS({ q, status, method, type, before: data.pageInfo.startCursor })}`)
            }
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!data.pageInfo.hasNextPage}
            onClick={() =>
              data.pageInfo.endCursor &&
              router.push(`/discounts?${buildQS({ q, status, method, type, after: data.pageInfo.endCursor })}`)
            }
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

export default function DiscountsPage() {
  return (
    <Suspense>
      <DiscountsInner />
    </Suspense>
  );
}
