"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ApiError, apiFetch } from "@/components/fetcher";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

function toIso(local: string): string {
  if (!local) return "";
  const d = new Date(local);
  return d.toISOString();
}

function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function NewBasicDiscountPage() {
  const router = useRouter();
  const [method, setMethod] = useState<"CODE" | "AUTOMATIC">("CODE");
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [valueType, setValueType] = useState<"PERCENTAGE" | "FIXED_AMOUNT">("PERCENTAGE");
  const [percent, setPercent] = useState("10");
  const [amount, setAmount] = useState("5.00");
  const [appliesOnEachItem, setAppliesOnEachItem] = useState(false);
  const [itemScope, setItemScope] = useState<"ALL" | "PRODUCTS" | "COLLECTIONS">("ALL");
  const [productIdsRaw, setProductIdsRaw] = useState("");
  const [collectionIdsRaw, setCollectionIdsRaw] = useState("");
  const [startsAt, setStartsAt] = useState(todayLocal());
  const [endsAt, setEndsAt] = useState("");
  const [minType, setMinType] = useState<"NONE" | "SUBTOTAL" | "QUANTITY">("NONE");
  const [minSubtotal, setMinSubtotal] = useState("");
  const [minQuantity, setMinQuantity] = useState("");
  const [customerSelType, setCustomerSelType] = useState<"ALL" | "CUSTOMERS" | "SEGMENTS">("ALL");
  const [customerIdsRaw, setCustomerIdsRaw] = useState("");
  const [segmentIdsRaw, setSegmentIdsRaw] = useState("");
  const [appliesOncePerCustomer, setAppliesOncePerCustomer] = useState(false);
  const [usageLimit, setUsageLimit] = useState("");
  const [combineOrder, setCombineOrder] = useState(false);
  const [combineProduct, setCombineProduct] = useState(false);
  const [combineShipping, setCombineShipping] = useState(false);
  const [saving, setSaving] = useState(false);

  const splitIds = (raw: string) => raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const value =
        valueType === "PERCENTAGE"
          ? { percentage: Number(percent) / 100 }
          : { fixedAmount: { amount, appliesOnEachItem } };
      const items =
        itemScope === "ALL"
          ? { all: true as const }
          : itemScope === "PRODUCTS"
            ? { productIds: splitIds(productIdsRaw), productVariantIds: [] }
            : { collectionIds: splitIds(collectionIdsRaw) };
      const minimumRequirement =
        minType === "NONE"
          ? { none: true as const }
          : minType === "SUBTOTAL"
            ? { subtotal: minSubtotal }
            : { quantity: Number(minQuantity) };

      const body: Record<string, unknown> = {
        title: title || code,
        startsAt: toIso(startsAt),
        endsAt: endsAt ? toIso(endsAt) : null,
        customerGets: { value, items },
        minimumRequirement,
        combinesWith: {
          orderDiscounts: combineOrder,
          productDiscounts: combineProduct,
          shippingDiscounts: combineShipping,
        },
      };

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

      const path = method === "CODE" ? "/api/discounts/code/basic" : "/api/discounts/automatic/basic";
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
      <PageHeader title="New basic discount" description="Amount off products or order" />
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
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SUMMER10" required />
              </div>
            ) : (
              <div>
                <Label>Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Summer sale" required />
              </div>
            )}
            {method === "CODE" && (
              <div className="md:col-span-2">
                <Label>Internal title (optional)</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Defaults to the code" />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Value</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div>
              <Label>Type</Label>
              <Select value={valueType} onValueChange={(v) => setValueType(v as "PERCENTAGE" | "FIXED_AMOUNT")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                  <SelectItem value="FIXED_AMOUNT">Fixed amount</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {valueType === "PERCENTAGE" ? (
              <div>
                <Label>Percentage</Label>
                <Input type="number" min="0" max="100" step="0.01" value={percent} onChange={(e) => setPercent(e.target.value)} />
              </div>
            ) : (
              <>
                <div>
                  <Label>Amount</Label>
                  <Input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5.00" />
                </div>
                <div className="flex items-end gap-2">
                  <Checkbox id="aoei" checked={appliesOnEachItem} onCheckedChange={(v) => setAppliesOnEachItem(Boolean(v))} />
                  <Label htmlFor="aoei">Per item</Label>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Applies to</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            <div>
              <Label>Scope</Label>
              <Select value={itemScope} onValueChange={(v) => setItemScope(v as "ALL" | "PRODUCTS" | "COLLECTIONS")}>
                <SelectTrigger className="w-[260px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All products</SelectItem>
                  <SelectItem value="PRODUCTS">Specific products</SelectItem>
                  <SelectItem value="COLLECTIONS">Specific collections</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {itemScope === "PRODUCTS" && (
              <div>
                <Label>Product GIDs (comma or space separated)</Label>
                <Input value={productIdsRaw} onChange={(e) => setProductIdsRaw(e.target.value)} placeholder="gid://shopify/Product/123, gid://shopify/Product/456" />
              </div>
            )}
            {itemScope === "COLLECTIONS" && (
              <div>
                <Label>Collection GIDs (comma or space separated)</Label>
                <Input value={collectionIdsRaw} onChange={(e) => setCollectionIdsRaw(e.target.value)} placeholder="gid://shopify/Collection/123" />
              </div>
            )}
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

        <Card>
          <CardHeader><CardTitle>Minimum requirements</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div>
              <Label>Requirement</Label>
              <Select value={minType} onValueChange={(v) => setMinType(v as "NONE" | "SUBTOTAL" | "QUANTITY")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None</SelectItem>
                  <SelectItem value="SUBTOTAL">Minimum purchase amount</SelectItem>
                  <SelectItem value="QUANTITY">Minimum quantity</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {minType === "SUBTOTAL" && (
              <div>
                <Label>Subtotal</Label>
                <Input value={minSubtotal} onChange={(e) => setMinSubtotal(e.target.value)} placeholder="50.00" />
              </div>
            )}
            {minType === "QUANTITY" && (
              <div>
                <Label>Quantity</Label>
                <Input type="number" min="1" value={minQuantity} onChange={(e) => setMinQuantity(e.target.value)} />
              </div>
            )}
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
                <div className="md:col-span-2">
                  <Label>Customer GIDs</Label>
                  <Input value={customerIdsRaw} onChange={(e) => setCustomerIdsRaw(e.target.value)} placeholder="gid://shopify/Customer/123" />
                </div>
              )}
              {customerSelType === "SEGMENTS" && (
                <div className="md:col-span-2">
                  <Label>Segment GIDs</Label>
                  <Input value={segmentIdsRaw} onChange={(e) => setSegmentIdsRaw(e.target.value)} placeholder="gid://shopify/Segment/123" />
                </div>
              )}
              <div>
                <Label>Total usage limit</Label>
                <Input type="number" min="1" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} placeholder="Unlimited" />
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
