"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Search } from "lucide-react";
import { Suspense, useMemo, useState } from "react";

import { apiFetch } from "@/components/fetcher";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { FinancialStatusBadge, FulfillmentStatusBadge } from "@/components/order-status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Connection, OrderListItem } from "@/lib/types";
import { gidToId } from "@/lib/utils";

const PAGE_SIZE = 20;

const FIN_STATUSES = [
  "PAID",
  "PENDING",
  "AUTHORIZED",
  "PARTIALLY_PAID",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
  "VOIDED",
  "EXPIRED",
];
const FUL_STATUSES = [
  "UNFULFILLED",
  "PARTIALLY_FULFILLED",
  "FULFILLED",
  "IN_PROGRESS",
  "SCHEDULED",
  "ON_HOLD",
  "RESTOCKED",
];

function buildQS(params: Record<string, string | null | undefined>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  return s.toString();
}

function formatMoney(amount: string, currency: string) {
  const n = Number(amount);
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function OrdersInner() {
  const router = useRouter();
  const params = useSearchParams();

  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "ANY";
  const financialStatus = params.get("financialStatus") ?? "";
  const fulfillmentStatus = params.get("fulfillmentStatus") ?? "";
  const createdAtMin = params.get("createdAtMin") ?? "";
  const createdAtMax = params.get("createdAtMax") ?? "";
  const after = params.get("after") ?? "";
  const before = params.get("before") ?? "";

  const [search, setSearch] = useState(q);

  const listKey = useMemo(
    () =>
      `/api/orders?${buildQS({
        q,
        status: status === "ANY" ? null : status,
        financialStatus,
        fulfillmentStatus,
        createdAtMin,
        createdAtMax,
        after,
        before,
        first: String(PAGE_SIZE),
      })}`,
    [q, status, financialStatus, fulfillmentStatus, createdAtMin, createdAtMax, after, before],
  );

  const { data, error, isLoading, mutate } = useSWR<Connection<OrderListItem>>(listKey, (u: string) =>
    apiFetch<Connection<OrderListItem>>(u),
  );

  const updateQuery = (next: Record<string, string | null>) => {
    const current = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "") current.delete(k);
      else current.set(k, v);
    }
    current.delete("after");
    current.delete("before");
    router.push(`/orders?${current.toString()}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Orders" description="Shopify orders and fulfillments" />

      <div className="flex flex-wrap gap-2">
        <form
          className="relative flex-1 min-w-[220px]"
          onSubmit={(e) => {
            e.preventDefault();
            updateQuery({ q: search || null });
          }}
        >
          <Search className="pointer-events-none absolute left-2 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order number, email, customer…"
            className="pl-8"
          />
        </form>
        <Select value={status} onValueChange={(v) => updateQuery({ status: v === "ANY" ? null : v })}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any status</SelectItem>
            <SelectItem value="OPEN">Open</SelectItem>
            <SelectItem value="CLOSED">Closed</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={financialStatus || "ANY"}
          onValueChange={(v) => updateQuery({ financialStatus: v === "ANY" ? null : v })}
        >
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Payment" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any payment</SelectItem>
            {FIN_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={fulfillmentStatus || "ANY"}
          onValueChange={(v) => updateQuery({ fulfillmentStatus: v === "ANY" ? null : v })}
        >
          <SelectTrigger className="w-[200px]"><SelectValue placeholder="Fulfillment" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any fulfillment</SelectItem>
            {FUL_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={createdAtMin}
          onChange={(e) => updateQuery({ createdAtMin: e.target.value || null })}
          className="w-[160px]"
          title="From"
        />
        <Input
          type="date"
          value={createdAtMax}
          onChange={(e) => updateQuery({ createdAtMax: e.target.value || null })}
          className="w-[160px]"
          title="To"
        />
      </div>

      {error && <ErrorState message={error.message} onRetry={() => mutate()} />}

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Fulfillment</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead className="text-right">Total</TableHead>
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
              data.nodes.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Link href={`/orders/${gidToId(o.id)}`} className="font-medium hover:underline">
                        {o.name}
                      </Link>
                      {o.cancelledAt && <Badge variant="destructive">Cancelled</Badge>}
                      {o.closed && !o.cancelledAt && <Badge variant="outline">Closed</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDate(o.createdAt)}</TableCell>
                  <TableCell>
                    {o.customer ? (
                      <div>
                        <div className="text-sm font-medium">{o.customer.displayName ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">{o.customer.email ?? ""}</div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">No customer</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <FinancialStatusBadge status={o.displayFinancialStatus} />
                  </TableCell>
                  <TableCell>
                    <FulfillmentStatusBadge status={o.displayFulfillmentStatus} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{o.currentSubtotalLineItemsQuantity}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatMoney(o.currentTotalPriceSet.shopMoney.amount, o.currentTotalPriceSet.shopMoney.currencyCode)}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-10">
                  No orders match these filters.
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
              router.push(
                `/orders?${buildQS({
                  q,
                  status: status === "ANY" ? null : status,
                  financialStatus,
                  fulfillmentStatus,
                  createdAtMin,
                  createdAtMax,
                  before: data.pageInfo.startCursor,
                })}`,
              )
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
              router.push(
                `/orders?${buildQS({
                  q,
                  status: status === "ANY" ? null : status,
                  financialStatus,
                  fulfillmentStatus,
                  createdAtMin,
                  createdAtMax,
                  after: data.pageInfo.endCursor,
                })}`,
              )
            }
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense>
      <OrdersInner />
    </Suspense>
  );
}
