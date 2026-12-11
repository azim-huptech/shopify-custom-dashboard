"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Ban, CheckCircle2, Save, Trash2 } from "lucide-react";

import { ApiError, apiFetch } from "@/components/fetcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  DiscountAutomaticBasicDetail,
  DiscountAutomaticBxgyDetail,
  DiscountAutomaticFreeShippingDetail,
  DiscountCodeBasicDetail,
  DiscountCodeBxgyDetail,
  DiscountCodeFreeShippingDetail,
  DiscountCustomerGetsValue,
  DiscountItems,
  DiscountNode,
  DiscountStatus,
} from "@/lib/types";

function fmt(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleString() : "—";
}
function toLocalDatetime(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function toIso(local: string): string {
  return local ? new Date(local).toISOString() : "";
}
function statusVariant(s: DiscountStatus): "success" | "secondary" | "outline" {
  if (s === "ACTIVE") return "success";
  if (s === "SCHEDULED") return "secondary";
  return "outline";
}

function describeValue(v: DiscountCustomerGetsValue, currency = "USD"): string {
  if (v.__typename === "DiscountPercentage") return `${(v.percentage * 100).toFixed(0)}% off`;
  if (v.__typename === "DiscountAmount")
    return `${new Intl.NumberFormat(undefined, { style: "currency", currency: v.amount.currencyCode || currency }).format(Number(v.amount.amount))} off${v.appliesOnEachItem ? " each item" : ""}`;
  if (v.__typename === "DiscountOnQuantity") {
    const eff =
      v.effect.__typename === "DiscountPercentage"
        ? `${(v.effect.percentage * 100).toFixed(0)}% off`
        : `${v.effect.amount.amount} ${v.effect.amount.currencyCode} off`;
    return `Gets ${v.quantity.quantity} × ${eff}`;
  }
  return "";
}

function describeItems(items: DiscountItems): string {
  if (items.__typename === "AllDiscountItems") return "All products";
  if (items.__typename === "DiscountCollections") {
    const names = items.collections.nodes.map((c) => c.title);
    return names.length ? `Collections: ${names.join(", ")}` : "No collections";
  }
  if (items.__typename === "DiscountProducts") {
    const p = items.products.nodes.map((n) => n.title);
    const v = items.productVariants.nodes.map((n) => `${n.product.title} · ${n.title}`);
    return [...p, ...v].join(", ") || "No products";
  }
  return "";
}

type CodeTypename = "DiscountCodeBasic" | "DiscountCodeBxgy" | "DiscountCodeFreeShipping";
type AutoTypename = "DiscountAutomaticBasic" | "DiscountAutomaticBxgy" | "DiscountAutomaticFreeShipping";

function endpointFor(typename: string): string | null {
  const map: Record<string, string> = {
    DiscountCodeBasic: "/api/discounts/code/basic",
    DiscountCodeBxgy: "/api/discounts/code/bxgy",
    DiscountCodeFreeShipping: "/api/discounts/code/free-shipping",
    DiscountAutomaticBasic: "/api/discounts/automatic/basic",
    DiscountAutomaticBxgy: "/api/discounts/automatic/bxgy",
    DiscountAutomaticFreeShipping: "/api/discounts/automatic/free-shipping",
  };
  return map[typename] ?? null;
}

export function DiscountDetailView({ node, onChanged }: { node: DiscountNode; onChanged: () => void }) {
  const router = useRouter();
  const d = node.discount;
  const isCode = d.__typename.startsWith("DiscountCode");

  const [title, setTitle] = useState(d.title);
  const [startsAt, setStartsAt] = useState(toLocalDatetime(d.startsAt));
  const [endsAt, setEndsAt] = useState(toLocalDatetime(d.endsAt));
  const [usageLimit, setUsageLimit] = useState(
    "usageLimit" in d && d.usageLimit ? String(d.usageLimit) : "",
  );
  const [busy, setBusy] = useState<string | null>(null);

  const call = async (name: string, fn: () => Promise<unknown>) => {
    setBusy(name);
    try {
      await fn();
      toast.success(`${name} succeeded`);
      onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : `${name} failed`);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    const endpoint = endpointFor(d.__typename);
    if (!endpoint) {
      toast.error("This discount type can't be edited from this dashboard.");
      return;
    }
    const body: Record<string, unknown> = {
      id: node.id,
      title,
      startsAt: toIso(startsAt),
      endsAt: endsAt ? toIso(endsAt) : null,
    };
    if (isCode && usageLimit !== "") {
      body.usageLimit = Number(usageLimit);
    } else if (isCode) {
      body.usageLimit = null;
    }
    await call("Save", () => apiFetch(endpoint, { method: "PUT", body: JSON.stringify(body) }));
  };

  const activate = () =>
    call("Activate", () => apiFetch(`/api/discounts/${encodeURIComponent(node.id)}/activate`, { method: "POST" }));
  const deactivate = () =>
    call("Deactivate", () => apiFetch(`/api/discounts/${encodeURIComponent(node.id)}/deactivate`, { method: "POST" }));
  const del = async () => {
    if (!confirm("Delete this discount? This cannot be undone.")) return;
    await call("Delete", async () => {
      await apiFetch(`/api/discounts/${encodeURIComponent(node.id)}`, { method: "DELETE" });
      router.push("/discounts");
    });
  };

  const d_basic = d as DiscountCodeBasicDetail | DiscountAutomaticBasicDetail;
  const d_fs = d as DiscountCodeFreeShippingDetail | DiscountAutomaticFreeShippingDetail;
  const d_bxgy = d as DiscountCodeBxgyDetail | DiscountAutomaticBxgyDetail;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Overview</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={statusVariant(d.status)}>{d.status}</Badge>
            {d.status === "ACTIVE" ? (
              <Button size="sm" variant="outline" disabled={busy === "Deactivate"} onClick={deactivate}>
                <Ban className="size-4" /> Deactivate
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled={busy === "Activate" || d.status === "EXPIRED"} onClick={activate}>
                <CheckCircle2 className="size-4" /> Activate
              </Button>
            )}
            <Button size="sm" variant="destructive" disabled={busy === "Delete"} onClick={del}>
              <Trash2 className="size-4" /> Delete
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 text-sm">
          <div><span className="text-muted-foreground">Type:</span> {d.__typename}</div>
          <div><span className="text-muted-foreground">Uses:</span> {d.asyncUsageCount ?? 0}{"usageLimit" in d && d.usageLimit ? ` / ${d.usageLimit}` : ""}</div>
          <div><span className="text-muted-foreground">Created:</span> {fmt(d.createdAt)}</div>
          <div><span className="text-muted-foreground">Updated:</span> {fmt(d.updatedAt)}</div>
          {"codes" in d && d.codes.nodes.length > 0 && (
            <div className="md:col-span-2">
              <span className="text-muted-foreground">Codes:</span>{" "}
              {d.codes.nodes.map((c) => (
                <Badge key={c.id} variant="secondary" className="mr-1 font-mono">{c.code}</Badge>
              ))}
            </div>
          )}
          {d.summary && <div className="md:col-span-2 text-muted-foreground">{d.summary}</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Edit</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label>Starts at</Label>
            <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </div>
          <div>
            <Label>Ends at (optional)</Label>
            <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
          {isCode && (
            <div>
              <Label>Total usage limit</Label>
              <Input type="number" min="1" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} placeholder="Unlimited" />
            </div>
          )}
          <div className="md:col-span-2 flex justify-end">
            <Button size="sm" disabled={busy === "Save"} onClick={save}>
              <Save className="size-4" /> {busy === "Save" ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Configuration</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <div><span className="text-muted-foreground">Starts:</span> {fmt(d.startsAt)}</div>
          <div><span className="text-muted-foreground">Ends:</span> {fmt(d.endsAt)}</div>
          <div>
            <span className="text-muted-foreground">Combines with:</span>{" "}
            {[
              d.combinesWith.orderDiscounts && "Order",
              d.combinesWith.productDiscounts && "Product",
              d.combinesWith.shippingDiscounts && "Shipping",
            ].filter(Boolean).join(", ") || "None"}
          </div>
          {"appliesOncePerCustomer" in d && (
            <div>
              <span className="text-muted-foreground">One use per customer:</span>{" "}
              {d.appliesOncePerCustomer ? "Yes" : "No"}
            </div>
          )}

          {(d.__typename === "DiscountCodeBasic" || d.__typename === "DiscountAutomaticBasic") && (
            <>
              <div><span className="text-muted-foreground">Value:</span> {describeValue(d_basic.customerGets.value)}</div>
              <div><span className="text-muted-foreground">Items:</span> {describeItems(d_basic.customerGets.items)}</div>
            </>
          )}

          {(d.__typename === "DiscountCodeFreeShipping" || d.__typename === "DiscountAutomaticFreeShipping") && (
            <>
              <div>
                <span className="text-muted-foreground">Destination:</span>{" "}
                {d_fs.destinationSelection.__typename === "DiscountCountryAll"
                  ? "All countries"
                  : `${d_fs.destinationSelection.countries.join(", ")}${d_fs.destinationSelection.includeRestOfWorld ? " + rest of world" : ""}`}
              </div>
              {d_fs.maximumShippingPrice && (
                <div>
                  <span className="text-muted-foreground">Max shipping price:</span>{" "}
                  {d_fs.maximumShippingPrice.amount} {d_fs.maximumShippingPrice.currencyCode}
                </div>
              )}
            </>
          )}

          {(d.__typename === "DiscountCodeBxgy" || d.__typename === "DiscountAutomaticBxgy") && (
            <>
              <div>
                <span className="text-muted-foreground">Customer buys:</span>{" "}
                {d_bxgy.customerBuys.value.__typename === "DiscountQuantity"
                  ? `${d_bxgy.customerBuys.value.quantity} items`
                  : `${d_bxgy.customerBuys.value.amount} spent`}{" "}
                — {describeItems(d_bxgy.customerBuys.items)}
              </div>
              <div>
                <span className="text-muted-foreground">Customer gets:</span>{" "}
                {describeValue(d_bxgy.customerGets.value)} — {describeItems(d_bxgy.customerGets.items)}
              </div>
            </>
          )}

          {"minimumRequirement" in d && d_basic.minimumRequirement && (
            <div>
              <span className="text-muted-foreground">Minimum:</span>{" "}
              {d_basic.minimumRequirement.__typename === "DiscountMinimumSubtotal"
                ? `${d_basic.minimumRequirement.greaterThanOrEqualToSubtotal?.amount} ${d_basic.minimumRequirement.greaterThanOrEqualToSubtotal?.currencyCode} subtotal`
                : `${d_basic.minimumRequirement.greaterThanOrEqualToQuantity} items`}
            </div>
          )}

          {"customerSelection" in d && (
            <div>
              <span className="text-muted-foreground">Eligibility:</span>{" "}
              {(d as DiscountCodeBasicDetail).customerSelection.__typename === "DiscountCustomerAll"
                ? "All customers"
                : (d as DiscountCodeBasicDetail).customerSelection.__typename === "DiscountCustomers"
                  ? `${(d as DiscountCodeBasicDetail & { customerSelection: { customers: { id: string }[] } }).customerSelection.customers.length} customer(s)`
                  : "Customer segment(s)"}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
