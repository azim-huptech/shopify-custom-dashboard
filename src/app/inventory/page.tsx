"use client";

import Image from "next/image";
import useSWR from "swr";
import { Download, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { ApiError, apiFetch } from "@/components/fetcher";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { InventoryRow, Location, PageInfo } from "@/lib/types";

const PAGE_SIZE = 25;

interface Edit {
  quantity: number;
  original: number;
}

export default function InventoryPage() {
  const { data: locations } = useSWR<Location[]>("/api/locations", (u: string) => apiFetch<Location[]>(u));
  const [locationId, setLocationId] = useState<string | null>(null);
  const [name, setName] = useState<"available" | "on_hand">("available");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [cursor, setCursor] = useState<{ after?: string; before?: string }>({});
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!locationId && locations?.length) setLocationId(locations[0].id);
  }, [locations, locationId]);

  const listKey = useMemo(() => {
    if (!locationId) return null;
    const p = new URLSearchParams({ locationId, first: String(PAGE_SIZE) });
    if (q) p.set("q", q);
    if (cursor.after) p.set("after", cursor.after);
    if (cursor.before) p.set("before", cursor.before);
    return `/api/inventory?${p.toString()}`;
  }, [locationId, q, cursor]);

  const { data, error, isLoading, mutate } = useSWR<{ pageInfo: PageInfo; rows: InventoryRow[] }>(
    listKey,
    (u: string) => apiFetch<{ pageInfo: PageInfo; rows: InventoryRow[] }>(u),
  );

  useEffect(() => {
    setEdits({});
  }, [listKey]);

  const value = (row: InventoryRow) => edits[row.inventoryItemId]?.quantity ?? row[name === "available" ? "available" : "onHand"];
  const dirty = (row: InventoryRow) => {
    const e = edits[row.inventoryItemId];
    if (!e) return false;
    return e.quantity !== e.original;
  };
  const onChangeQty = (row: InventoryRow, qty: string) => {
    const n = qty === "" || qty === "-" ? 0 : Number(qty);
    if (!Number.isFinite(n)) return;
    setEdits((e) => ({
      ...e,
      [row.inventoryItemId]: {
        quantity: Math.trunc(n),
        original: e[row.inventoryItemId]?.original ?? row[name === "available" ? "available" : "onHand"],
      },
    }));
  };
  const adjust = (row: InventoryRow, delta: number) => onChangeQty(row, String(value(row) + delta));

  const dirtyCount = Object.values(edits).filter((e) => e.quantity !== e.original).length;

  const save = async () => {
    if (!locationId || !data) return;
    const items = data.rows
      .filter((r) => dirty(r))
      .map((r) => ({
        inventoryItemId: r.inventoryItemId,
        quantity: edits[r.inventoryItemId].quantity,
        changeFromQuantity: edits[r.inventoryItemId].original,
      }));
    if (!items.length) return;
    setSaving(true);
    try {
      await apiFetch("/api/inventory", {
        method: "POST",
        body: JSON.stringify({ locationId, name, items }),
      });
      toast.success(`Updated ${items.length} variant${items.length === 1 ? "" : "s"}`);
      setEdits({});
      await mutate();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    if (!locationId) return;
    const p = new URLSearchParams({ locationId });
    if (q) p.set("q", q);
    window.open(`/api/inventory/export?${p.toString()}`, "_blank");
  };

  const onImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !locationId) return;
    try {
      const text = await file.text();
      const [header, ...lines] = text.split(/\r?\n/).filter((l) => l.trim());
      const cols = header.split(",").map((c) => c.trim().toLowerCase());
      const idxItem = cols.indexOf("inventory_item_id");
      const idxSku = cols.indexOf("sku");
      const idxQty = cols.indexOf(name) >= 0 ? cols.indexOf(name) : cols.indexOf("quantity");
      if (idxQty < 0 || (idxItem < 0 && idxSku < 0)) {
        toast.error("CSV must have inventory_item_id or sku, and a quantity column");
        return;
      }
      const rows = lines.map((line) => {
        const parts = parseCsvLine(line);
        return {
          inventory_item_id: idxItem >= 0 ? parts[idxItem] : undefined,
          sku: idxSku >= 0 ? parts[idxSku] : undefined,
          quantity: Number(parts[idxQty]),
        };
      });
      const body = { locationId, name, rows };
      const res = (await apiFetch("/api/inventory/import", { method: "POST", body: JSON.stringify(body) })) as {
        updated: number;
        errors: { line: number; message: string }[];
      };
      if (res.errors.length) toast.warning(`Imported ${res.updated}, ${res.errors.length} error${res.errors.length === 1 ? "" : "s"}`);
      else toast.success(`Imported ${res.updated} rows`);
      await mutate();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Import failed");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Adjust available or on-hand quantities per location with compare-and-swap safety."
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={!locationId}>
              <Download className="size-4" /> Export CSV
            </Button>
            <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={!locationId}>
              <Upload className="size-4" /> Import CSV
            </Button>
            <input ref={fileInput} type="file" accept=".csv,text/csv" hidden onChange={onImportFile} />
            <Button onClick={save} disabled={dirtyCount === 0 || saving}>
              {saving ? "Saving…" : `Save ${dirtyCount || ""}`.trim()}
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Select value={locationId ?? undefined} onValueChange={(v) => setLocationId(v)}>
          <SelectTrigger className="w-[240px]">
            <SelectValue placeholder="Select location" />
          </SelectTrigger>
          <SelectContent>
            {locations?.map((l) => (
              <SelectItem key={l.id} value={l.id}>
                {l.name}
                {!l.isActive && " (inactive)"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={name} onValueChange={(v: "available" | "on_hand") => setName(v)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="available">Available</SelectItem>
            <SelectItem value="on_hand">On hand</SelectItem>
          </SelectContent>
        </Select>
        <form
          className="flex-1 min-w-[200px]"
          onSubmit={(e) => {
            e.preventDefault();
            setCursor({});
            setQ(search);
          }}
        >
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search variants…" />
        </form>
      </div>

      {error && <ErrorState message={error.message} onRetry={() => mutate()} />}

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Variant</TableHead>
              <TableHead>Options</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Incoming</TableHead>
              <TableHead className="text-right">Committed</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead className="text-right">On hand</TableHead>
              <TableHead className="text-right w-[220px]">Adjust {name === "available" ? "available" : "on hand"}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading || !locationId ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={9}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : data?.rows.length ? (
              groupByProduct(data.rows).flatMap((group) => [
                <TableRow key={`h-${group.productId}`} className="bg-muted/40 hover:bg-muted/40">
                  <TableCell colSpan={9}>
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded bg-muted overflow-hidden relative shrink-0">
                        {group.productImageUrl && (
                          <Image src={group.productImageUrl} alt="" fill sizes="40px" className="object-cover" unoptimized />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{group.productTitle}</p>
                        <p className="text-xs text-muted-foreground">
                          {group.rows.length} {group.rows.length === 1 ? "variant" : "variants"}
                          {group.productVariantsCount > group.rows.length
                            ? ` on this page of ${group.productVariantsCount}`
                            : ""}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>,
                ...group.rows.map((r) => (
                  <TableRow key={r.variantId}>
                    <TableCell>
                      <div className="flex items-center gap-2 pl-6">
                        <div className="size-10 rounded bg-muted overflow-hidden relative shrink-0">
                          {r.imageUrl ? (
                            <Image src={r.imageUrl} alt="" fill sizes="40px" className="object-cover" unoptimized />
                          ) : null}
                        </div>
                        <div>
                          <p className="font-medium text-sm">{r.variantTitle || "Default"}</p>
                          {!r.hasVariantImage && r.imageUrl && (
                            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Product image</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.selectedOptions.length
                        ? r.selectedOptions.map((o) => `${o.name}: ${o.value}`).join(" · ")
                        : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.sku ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums text-sm">{r.price ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.incoming}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.committed}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.available}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.onHand}</TableCell>
                    <TableCell>
                      {!r.tracked ? (
                        <Badge variant="outline">Untracked</Badge>
                      ) : !r.stocked ? (
                        <Badge variant="outline">Not stocked here</Badge>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <Button size="icon-sm" variant="outline" onClick={() => adjust(r, -1)}>
                            −
                          </Button>
                          <Input
                            value={String(value(r))}
                            onChange={(e) => onChangeQty(r, e.target.value)}
                            className={`h-8 w-20 text-right ${dirty(r) ? "ring-2 ring-primary/40" : ""}`}
                          />
                          <Button size="icon-sm" variant="outline" onClick={() => adjust(r, 1)}>
                            +
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )),
              ])
            ) : (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-10 text-muted-foreground">
                  No variants here.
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
            onClick={() => setCursor({ before: data.pageInfo.startCursor ?? undefined })}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!data.pageInfo.hasNextPage}
            onClick={() => setCursor({ after: data.pageInfo.endCursor ?? undefined })}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((c) => c.trim());
}


interface ProductGroup {
  productId: string;
  productTitle: string;
  productImageUrl: string | null;
  productVariantsCount: number;
  rows: InventoryRow[];
}

/**
 * Buckets variants by product, preserving the order they arrive in and each
 * product's variants' position within the product. Shopify's `productVariants`
 * connection is sorted by FULL_TITLE, which already keeps a product's variants
 * together; this function tolerates any order and still groups cleanly.
 */
function groupByProduct(rows: InventoryRow[]): ProductGroup[] {
  const groups = new Map<string, ProductGroup>();
  const order: string[] = [];
  for (const r of rows) {
    let g = groups.get(r.productId);
    if (!g) {
      g = {
        productId: r.productId,
        productTitle: r.productTitle,
        productImageUrl: r.productImageUrl,
        productVariantsCount: r.productVariantsCount,
        rows: [],
      };
      groups.set(r.productId, g);
      order.push(r.productId);
    }
    g.rows.push(r);
  }
  for (const g of groups.values()) g.rows.sort((a, b) => a.position - b.position);
  return order.map((id) => groups.get(id)!);
}
