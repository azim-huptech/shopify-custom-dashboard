"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Plus, Search } from "lucide-react";
import { Suspense, useMemo, useState } from "react";

import { apiFetch } from "@/components/fetcher";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Connection, CustomerListItem } from "@/lib/types";
import { gidToId } from "@/lib/utils";

const PAGE_SIZE = 20;

const MARKETING_STATES = [
  "SUBSCRIBED",
  "NOT_SUBSCRIBED",
  "PENDING",
  "UNSUBSCRIBED",
  "REDACTED",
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
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function CustomersInner() {
  const router = useRouter();
  const params = useSearchParams();

  const q = params.get("q") ?? "";
  const tag = params.get("tag") ?? "";
  const emailMarketingState = params.get("emailMarketingState") ?? "";
  const smsMarketingState = params.get("smsMarketingState") ?? "";
  const hasOrders = params.get("hasOrders") ?? "";
  const totalSpentMin = params.get("totalSpentMin") ?? "";
  const totalSpentMax = params.get("totalSpentMax") ?? "";
  const after = params.get("after") ?? "";
  const before = params.get("before") ?? "";

  const [search, setSearch] = useState(q);
  const [tagDraft, setTagDraft] = useState(tag);

  const listKey = useMemo(
    () =>
      `/api/customers?${buildQS({
        q,
        tag,
        emailMarketingState,
        smsMarketingState,
        hasOrders,
        totalSpentMin,
        totalSpentMax,
        after,
        before,
        first: String(PAGE_SIZE),
      })}`,
    [q, tag, emailMarketingState, smsMarketingState, hasOrders, totalSpentMin, totalSpentMax, after, before],
  );

  const { data, error, isLoading, mutate } = useSWR<Connection<CustomerListItem>>(listKey, (u: string) =>
    apiFetch<Connection<CustomerListItem>>(u),
  );

  const updateQuery = (next: Record<string, string | null>) => {
    const current = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "") current.delete(k);
      else current.set(k, v);
    }
    current.delete("after");
    current.delete("before");
    router.push(`/customers?${current.toString()}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Shopify customers, marketing consent, and addresses"
        actions={
          <Button asChild size="sm">
            <Link href="/customers/new">
              <Plus className="size-4" /> New customer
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
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, phone…"
            className="pl-8"
          />
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateQuery({ tag: tagDraft || null });
          }}
        >
          <Input
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            placeholder="Tag"
            className="w-[160px]"
          />
        </form>
        <Select
          value={emailMarketingState || "ANY"}
          onValueChange={(v) => updateQuery({ emailMarketingState: v === "ANY" ? null : v })}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Email marketing" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any email state</SelectItem>
            {MARKETING_STATES.map((s) => (
              <SelectItem key={s} value={s}>
                Email: {s.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={smsMarketingState || "ANY"}
          onValueChange={(v) => updateQuery({ smsMarketingState: v === "ANY" ? null : v })}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="SMS marketing" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any SMS state</SelectItem>
            {MARKETING_STATES.map((s) => (
              <SelectItem key={s} value={s}>
                SMS: {s.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={hasOrders || "ANY"}
          onValueChange={(v) => updateQuery({ hasOrders: v === "ANY" ? null : v })}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Orders" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ANY">Any orders</SelectItem>
            <SelectItem value="true">Has orders</SelectItem>
            <SelectItem value="false">No orders</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="number"
          placeholder="Min spent"
          value={totalSpentMin}
          onChange={(e) => updateQuery({ totalSpentMin: e.target.value || null })}
          className="w-[120px]"
        />
        <Input
          type="number"
          placeholder="Max spent"
          value={totalSpentMax}
          onChange={(e) => updateQuery({ totalSpentMax: e.target.value || null })}
          className="w-[120px]"
        />
      </div>

      {error && <ErrorState message={error.message} onRetry={() => mutate()} />}

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Marketing</TableHead>
              <TableHead className="text-right">Orders</TableHead>
              <TableHead className="text-right">Total spent</TableHead>
              <TableHead>Created</TableHead>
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
              data.nodes.map((c) => {
                const email = c.emailMarketingConsent?.marketingState;
                const sms = c.smsMarketingConsent?.marketingState;
                return (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/customers/${gidToId(c.id)}`}
                          className="font-medium hover:underline"
                        >
                          {c.displayName || "—"}
                        </Link>
                        {c.state === "DISABLED" && <Badge variant="outline">Disabled</Badge>}
                      </div>
                      {c.tags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {c.tags.slice(0, 3).map((t) => (
                            <Badge key={t} variant="secondary" className="text-xs">
                              {t}
                            </Badge>
                          ))}
                          {c.tags.length > 3 && (
                            <span className="text-xs text-muted-foreground">
                              +{c.tags.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      <div>{c.email ?? "—"}</div>
                      {c.phone && (
                        <div className="text-xs text-muted-foreground">{c.phone}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {c.defaultAddress
                        ? [c.defaultAddress.city, c.defaultAddress.provinceCode ?? c.defaultAddress.country]
                            .filter(Boolean)
                            .join(", ") || "—"
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        {email && (
                          <Badge
                            variant={email === "SUBSCRIBED" ? "success" : "outline"}
                            className="w-fit text-xs"
                          >
                            Email: {email.replace(/_/g, " ")}
                          </Badge>
                        )}
                        {sms && (
                          <Badge
                            variant={sms === "SUBSCRIBED" ? "success" : "outline"}
                            className="w-fit text-xs"
                          >
                            SMS: {sms.replace(/_/g, " ")}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{c.numberOfOrders}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatMoney(c.amountSpent.amount, c.amountSpent.currencyCode)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(c.createdAt)}
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-10">
                  No customers match these filters.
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
                `/customers?${buildQS({
                  q,
                  tag,
                  emailMarketingState,
                  smsMarketingState,
                  hasOrders,
                  totalSpentMin,
                  totalSpentMax,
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
                `/customers?${buildQS({
                  q,
                  tag,
                  emailMarketingState,
                  smsMarketingState,
                  hasOrders,
                  totalSpentMin,
                  totalSpentMax,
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

export default function CustomersPage() {
  return (
    <Suspense>
      <CustomersInner />
    </Suspense>
  );
}
