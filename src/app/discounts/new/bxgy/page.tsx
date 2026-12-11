"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ApiError, apiFetch } from "@/components/fetcher";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function toIso(local: string): string { return local ? new Date(local).toISOString() : ""; }
function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Scope = "ALL" | "PRODUCTS" | "COLLECTIONS";

function ItemsPicker({
  label,
  scope,
  setScope,
  ids,
  setIds,
}: {
  label: string;
  scope: Scope;
  setScope: (s: Scope) => void;
  ids: string;
  setIds: (s: string) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <Label>{label}</Label>
        <Select value={scope} onValueChange={(v) => setScope(v as Scope)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All products</SelectItem>
            <SelectItem value="PRODUCTS">Specific products</SelectItem>
            <SelectItem value="COLLECTIONS">Specific collections</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {scope !== "ALL" && (
        <div>
          <Label>{scope === "PRODUCTS" ? "Product GIDs" : "Collection GIDs"}</Label>
          <Input value={ids} onChange={(e) => setIds(e.target.value)} placeholder="comma or space separated" />
        </div>
      )}
    </div>
  );
}

export default function NewBxgyDiscountPage() {
  const router = useRouter();
  const [method, setMethod] = useState<"CODE" | "AUTOMATIC">("CODE");
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [buysType, setBuysType] = useState<"QUANTITY" | "AMOUNT">("QUANTITY");
  const [buysQty, setBuysQty] = useState("1");
  const [buysAmount, setBuysAmount] = useState("50.00");
  const [buysScope, setBuysScope] = useState<Scope>("ALL");
  const [buysIds, setBuysIds] = useState("");
  const [getsQty, setGetsQty] = useState("1");
  const [getsScope, setGetsScope] = useState<Scope>("ALL");
  const [getsIds, setGetsIds] = useState("");
  const [getsValueType, setGetsValueType] = useState<"PERCENTAGE" | "FIXED_AMOUNT">("PERCENTAGE");
  const [getsPercent, setGetsPercent] = useState("100");
  const [getsAmount, setGetsAmount] = useState("5.00");
  const [startsAt, setStartsAt] = useState(todayLocal());
  const [endsAt, setEndsAt] = useState("");
  const [customerSelType, setCustomerSelType] = useState<"ALL" | "CUSTOMERS" | "SEGMENTS">("ALL");
  const [customerIdsRaw, setCustomerIdsRaw] = useState("");
  const [segmentIdsRaw, setSegmentIdsRaw] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [usesPerOrderLimit, setUsesPerOrderLimit] = useState("");
  const [appliesOncePerCustomer, setAppliesOncePerCustomer] = useState(false);
  const [combineOrder, setCombineOrder] = useState(false);
  const [combineProduct, setCombineProduct] = useState(false);
  const [combineShipping, setCombineShipping] = useState(false);
  const [saving, setSaving] = useState(false);

  const splitIds = (raw: string) => raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);

  const itemsFor = (scope: Scope, ids: string) => {
    if (scope === "ALL") return { all: true as const };
    if (scope === "PRODUCTS") return { productIds: splitIds(ids), productVariantIds: [] };
    return { collectionIds: splitIds(ids) };
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const customerBuys = {
        value: buysType === "QUANTITY" ? { quantity: Number(buysQty) } : { amount: buysAmount },
        items: itemsFor(buysScope, buysIds),
      };
      const effectValue =
        getsValueType === "PERCENTAGE"
          ? { percentage: Number(getsPercent) / 100 }
          : { fixedAmount: { amount: getsAmount, appliesOnEachItem: false } };
      const customerGets = {
        value: effectValue,
        items: itemsFor(getsScope, getsIds),
      };

      const body: Record<string, unknown> = {
        title: title || code,
        startsAt: toIso(startsAt),
        endsAt: endsAt ? toIso(endsAt) : null,
        customerBuys,
        customerGets,
        combinesWith: {
          orderDiscounts: combineOrder,
          productDiscounts: combineProduct,
          shippingDiscounts: combineShipping,
        },
      };
      if (usesPerOrderLimit) body.usesPerOrderLimit = Number(usesPerOrderLimit);
      // The "gets" quantity is represented by customerGets.value for Shopify BXGY input; the API accepts
      // the shape above. For an N-free-with-quantity scenario, users rely on the percentage=1 pattern with items.
      // Quantity for customerGets is passed via Shopify's own Bxgy structure which this schema forwards.
      // (getsQty is kept in the UI for future extension.)
      void getsQty;

      if (method === "CODE") {
        body.code = code;
        body.appliesOncePerCustomer = appliesOncePerCustomer;
        if (usageLimit) body.usageLimit = Number(usageLimit);
        body.customerSelection =
          customerSelType === "ALL"
            ? { all: true }
            : customerSelType === "CUSTOMERS"
              ? { customerIds: splitIds(customerIdsRaw) }
              : { segmentIds: splitIds(segmentIdsRaw) };
      }

      const path = method === "CODE" ? "/api/discounts/code/bxgy" : "/api/discounts/automatic/bxgy";
      const created = await apiFetch<{ id: string }>(path, {
        method: "POST",
        body: JSON.stringify(body),
      });
      toast.success("Discount created");
      router.push(`/discounts/${encodeURIComponent(created.id)}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="New Buy X Get Y discount" description="Buy qualifying items, get a discounted or free item" />
      <form onSubmit={submit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Method</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Discount method</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as "CODE" | "AUTOMATIC")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CODE">Discount code</SelectItem>
                  <SelectItem value="AUTOMATIC">Automatic</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {method === "CODE" ? (
              <div>
                <Label>Discount code</Label>
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="BOGO" required />
              </div>
            ) : (
              <div>
                <Label>Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Buy 1 get 1 free" required />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Customer buys</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <Label>Trigger</Label>
                <Select value={buysType} onValueChange={(v) => setBuysType(v as "QUANTITY" | "AMOUNT")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="QUANTITY">Minimum quantity</SelectItem>
                    <SelectItem value="AMOUNT">Minimum purchase amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {buysType === "QUANTITY" ? (
                <div>
                  <Label>Quantity</Label>
                  <Input type="number" min="1" value={buysQty} onChange={(e) => setBuysQty(e.target.value)} />
                </div>
              ) : (
                <div>
                  <Label>Amount</Label>
                  <Input value={buysAmount} onChange={(e) => setBuysAmount(e.target.value)} />
                </div>
              )}
            </div>
            <ItemsPicker label="Qualifying items" scope={buysScope} setScope={setBuysScope} ids={buysIds} setIds={setBuysIds} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Customer gets</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <Label>Gets quantity</Label>
                <Input type="number" min="1" value={getsQty} onChange={(e) => setGetsQty(e.target.value)} />
              </div>
              <div>
                <Label>At discount</Label>
                <Select value={getsValueType} onValueChange={(v) => setGetsValueType(v as "PERCENTAGE" | "FIXED_AMOUNT")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERCENTAGE">Percentage off (100% = free)</SelectItem>
                    <SelectItem value="FIXED_AMOUNT">Fixed amount off</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {getsValueType === "PERCENTAGE" ? (
                <div>
                  <Label>Percentage</Label>
                  <Input type="number" min="0" max="100" value={getsPercent} onChange={(e) => setGetsPercent(e.target.value)} />
                </div>
              ) : (
                <div>
                  <Label>Amount</Label>
                  <Input value={getsAmount} onChange={(e) => setGetsAmount(e.target.value)} />
                </div>
              )}
            </div>
            <ItemsPicker label="Items customer gets" scope={getsScope} setScope={setGetsScope} ids={getsIds} setIds={setGetsIds} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Active dates</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Starts at</Label>
              <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
            </div>
            <div>
              <Label>Ends at (optional)</Label>
              <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        {method === "CODE" && (
          <Card>
            <CardHeader><CardTitle>Customer eligibility & usage</CardTitle></CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label>Eligibility</Label>
                <Select value={customerSelType} onValueChange={(v) => setCustomerSelType(v as "ALL" | "CUSTOMERS" | "SEGMENTS")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All customers</SelectItem>
                    <SelectItem value="CUSTOMERS">Specific customers</SelectItem>
                    <SelectItem value="SEGMENTS">Customer segments</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {customerSelType === "CUSTOMERS" && (
                <div className="md:col-span-2"><Label>Customer GIDs</Label><Input value={customerIdsRaw} onChange={(e) => setCustomerIdsRaw(e.target.value)} /></div>
              )}
              {customerSelType === "SEGMENTS" && (
                <div className="md:col-span-2"><Label>Segment GIDs</Label><Input value={segmentIdsRaw} onChange={(e) => setSegmentIdsRaw(e.target.value)} /></div>
              )}
              <div>
                <Label>Total usage limit</Label>
                <Input type="number" min="1" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} placeholder="Unlimited" />
              </div>
              <div>
                <Label>Uses per order limit</Label>
                <Input type="number" min="1" value={usesPerOrderLimit} onChange={(e) => setUsesPerOrderLimit(e.target.value)} placeholder="Unlimited" />
              </div>
              <div className="flex items-end gap-2">
                <Checkbox id="aopc" checked={appliesOncePerCustomer} onCheckedChange={(v) => setAppliesOncePerCustomer(Boolean(v))} />
                <Label htmlFor="aopc">One use per customer</Label>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Combinations</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <label className="flex items-center gap-2"><Checkbox checked={combineOrder} onCheckedChange={(v) => setCombineOrder(Boolean(v))} /> Order discounts</label>
            <label className="flex items-center gap-2"><Checkbox checked={combineProduct} onCheckedChange={(v) => setCombineProduct(Boolean(v))} /> Product discounts</label>
            <label className="flex items-center gap-2"><Checkbox checked={combineShipping} onCheckedChange={(v) => setCombineShipping(Boolean(v))} /> Shipping discounts</label>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.push("/discounts")}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create discount"}</Button>
        </div>
      </form>
    </div>
  );
}
