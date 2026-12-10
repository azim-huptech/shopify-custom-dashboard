"use client";

import Link from "next/link";
import Image from "next/image";
import useSWR from "swr";
import { Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ApiError, apiFetch } from "@/components/fetcher";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CollectionListItem, PageInfo } from "@/lib/types";
import { gidToId } from "@/lib/utils";

const PAGE_SIZE = 20;

export default function CollectionsPage() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [cursor, setCursor] = useState<{ after?: string; before?: string }>({});
  const [toDelete, setToDelete] = useState<CollectionListItem | null>(null);
  const [busy, setBusy] = useState(false);

  const p = new URLSearchParams({ first: String(PAGE_SIZE) });
  if (q) p.set("q", q);
  if (cursor.after) p.set("after", cursor.after);
  if (cursor.before) p.set("before", cursor.before);

  const { data, error, isLoading, mutate } = useSWR<{ pageInfo: PageInfo; items: CollectionListItem[] }>(
    `/api/collections?${p.toString()}`,
    (u: string) => apiFetch<{ pageInfo: PageInfo; items: CollectionListItem[] }>(u),
  );

  const onDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await apiFetch(`/api/collections/${gidToId(toDelete.id)}`, { method: "DELETE" });
      toast.success(`Deleted “${toDelete.title}”`);
      setToDelete(null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Collections"
        actions={
          <Button asChild>
            <Link href="/collections/new">
              <Plus className="size-4" /> New collection
            </Link>
          </Button>
        }
      />
      <form
        className="relative max-w-sm"
        onSubmit={(e) => {
          e.preventDefault();
          setCursor({});
          setQ(search);
        }}
      >
        <Search className="pointer-events-none absolute left-2 top-2.5 size-4 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search collections…" className="pl-8" />
      </form>

      {error && <ErrorState message={error.message} onRetry={() => mutate()} />}

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Collection</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Products</TableHead>
              <TableHead className="text-right w-[200px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={4}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : data?.items.length ? (
              data.items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="relative size-10 overflow-hidden rounded bg-muted shrink-0">
                        {c.imageUrl && (
                          <Image src={c.imageUrl} alt="" fill sizes="40px" className="object-cover" unoptimized />
                        )}
                      </div>
                      <Link href={`/collections/${gidToId(c.id)}`} className="font-medium hover:underline">
                        {c.title}
                      </Link>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={c.type === "AUTOMATED" ? "default" : "secondary"}>{c.type === "AUTOMATED" ? "Automated" : "Manual"}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{c.productsCount}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/collections/${gidToId(c.id)}`}>Edit</Link>
                      </Button>
                      <Button size="icon-sm" variant="ghost" onClick={() => setToDelete(c)} title="Delete">
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-10 text-muted-foreground">
                  No collections yet.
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

      <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{toDelete?.title}”?</DialogTitle>
            <DialogDescription>
              Products aren&apos;t deleted, but the collection and its rules will be removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={busy}>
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
