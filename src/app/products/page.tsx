"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Copy, Plus, Search, Trash2 } from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import { toast } from "sonner";

import { ApiError, apiFetch } from "@/components/fetcher";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { ProductStatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Connection, FilterOptions, ProductListItem } from "@/lib/types";
import { gidToId } from "@/lib/utils";

const PAGE_SIZE = 20;

function buildQueryString(params: Record<string, string | null | undefined>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  return s.toString();
}

function ProductsPageInner() {
  const router = useRouter();
  const params = useSearchParams();

  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "ALL";
  const vendor = params.get("vendor") ?? "";
  const productType = params.get("productType") ?? "";
  const tag = params.get("tag") ?? "";
  const after = params.get("after") ?? "";
  const before = params.get("before") ?? "";

  const [search, setSearch] = useState(q);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const listKey = useMemo(() => {
    const qs = buildQueryString({ q, status: status === "ALL" ? null : status, vendor, productType, tag, after, before, first: String(PAGE_SIZE) });
    return `/api/products?${qs}`;
  }, [q, status, vendor, productType, tag, after, before]);

  const { data, error, isLoading, mutate } = useSWR<Connection<ProductListItem>>(listKey, (u: string) =>
    apiFetch<Connection<ProductListItem>>(u),
  );
  const { data: filters } = useSWR<FilterOptions>("/api/products/filters", (u: string) => apiFetch<FilterOptions>(u));

  const updateQuery = (next: Record<string, string | null>) => {
    const current = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "") current.delete(k);
      else current.set(k, v);
    }
    current.delete("after");
    current.delete("before");
    router.push(`/products?${current.toString()}`);
  };

  const applySearch = () => updateQuery({ q: search || null });
  const toggleAll = (checked: boolean) => {
    if (!data) return;
    setSelected(checked ? new Set(data.nodes.map((n) => n.id)) : new Set());
  };
  const toggleOne = (id: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(id);
    else next.delete(id);
    setSelected(next);
  };

  const onDelete = async () => {
    setBusy(true);
    try {
      const body = (await apiFetch("/api/products", {
        method: "DELETE",
        body: JSON.stringify({ ids: [...selected] }),
      })) as { deleted: string[]; failed: { id: string; message: string }[] };
      if (body.failed.length) toast.error(`Deleted ${body.deleted.length}, ${body.failed.length} failed`);
      else toast.success(`Deleted ${body.deleted.length} product${body.deleted.length === 1 ? "" : "s"}`);
      setSelected(new Set());
      setConfirmDelete(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete");
    } finally {
      setBusy(false);
    }
  };

  const onDuplicate = async (id: string) => {
    try {
      const body = (await apiFetch(`/api/products/${gidToId(id)}/duplicate`, { method: "POST", body: "{}" })) as {
        id: string;
      };
      toast.success("Product duplicated");
      router.push(`/products/${gidToId(body.id)}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to duplicate");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        actions={
          <>
            {selected.size > 0 && (
              <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" />
                Delete {selected.size}
              </Button>
            )}
            <Button asChild>
              <Link href="/products/new">
                <Plus className="size-4" /> New product
              </Link>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        <form
          className="relative flex-1 min-w-[220px]"
          onSubmit={(e) => {
            e.preventDefault();
            applySearch();
          }}
        >
          <Search className="pointer-events-none absolute left-2 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, SKU, barcode…"
            className="pl-8"
          />
        </form>
        <Select value={status} onValueChange={(v) => updateQuery({ status: v === "ALL" ? null : v })}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="DRAFT">Draft</SelectItem>
            <SelectItem value="ARCHIVED">Archived</SelectItem>
          </SelectContent>
        </Select>
        <Select value={vendor || "ALL"} onValueChange={(v) => updateQuery({ vendor: v === "ALL" ? null : v })}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Vendor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Any vendor</SelectItem>
            {filters?.vendors.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={productType || "ALL"} onValueChange={(v) => updateQuery({ productType: v === "ALL" ? null : v })}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Any type</SelectItem>
            {filters?.productTypes.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tag || "ALL"} onValueChange={(v) => updateQuery({ tag: v === "ALL" ? null : v })}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Tag" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Any tag</SelectItem>
            {filters?.tags.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && <ErrorState message={error.message} onRetry={() => mutate()} />}

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={!!data && data.nodes.length > 0 && selected.size === data.nodes.length}
                  onCheckedChange={(v) => toggleAll(v === true)}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Inventory</TableHead>
              <TableHead className="text-right w-[140px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : data && data.nodes.length > 0 ? (
              data.nodes.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Checkbox
                      checked={selected.has(p.id)}
                      onCheckedChange={(v) => toggleOne(p.id, v === true)}
                      aria-label={`Select ${p.title}`}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="size-10 overflow-hidden rounded bg-muted shrink-0 relative">
                        {p.featuredMedia?.preview?.image?.url && (
                          <Image
                            src={p.featuredMedia.preview.image.url}
                            alt={p.featuredMedia.preview.image.altText ?? ""}
                            fill
                            sizes="40px"
                            className="object-cover"
                            unoptimized
                          />
                        )}
                      </div>
                      <div>
                        <Link href={`/products/${gidToId(p.id)}`} className="font-medium hover:underline">
                          {p.title}
                        </Link>
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {p.tags.slice(0, 3).map((t) => (
                            <Badge key={t} variant="outline" className="text-[10px]">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <ProductStatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.vendor || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{p.productType || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {p.tracksInventory ? (
                      <span className="text-sm">
                        {p.totalInventory}
                        <span className="text-xs text-muted-foreground"> / {p.variantsCount?.count ?? 0} variants</span>
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Untracked</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="icon-sm" variant="ghost" onClick={() => onDuplicate(p.id)} title="Duplicate">
                        <Copy className="size-4" />
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/products/${gidToId(p.id)}`}>Edit</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-10">
                  No products match these filters.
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
            onClick={() => data.pageInfo.startCursor && router.push(`/products?${buildQueryString({ q, status: status === "ALL" ? null : status, vendor, productType, tag, before: data.pageInfo.startCursor })}`)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!data.pageInfo.hasNextPage}
            onClick={() => data.pageInfo.endCursor && router.push(`/products?${buildQueryString({ q, status: status === "ALL" ? null : status, vendor, productType, tag, after: data.pageInfo.endCursor })}`)}
          >
            Next
          </Button>
        </div>
      )}

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {selected.size} product{selected.size === 1 ? "" : "s"}?</DialogTitle>
            <DialogDescription>
              Deletion is permanent. Variants, media (if unused elsewhere) and inventory are removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={onDelete} disabled={busy}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense>
      <ProductsPageInner />
    </Suspense>
  );
}
