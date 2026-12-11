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

function toIso(local: string): string {
  if (!local) return "";
  return new Date(local).toISOString();
}
function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function NewFreeShippingDiscountPage() {
  const router = useRouter();
  const [method, setMethod] = useState<"CODE" | "AUTOMATIC">("CODE");
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [startsAt, setStartsAt] = useState(todayLocal());
  const [endsAt, setEndsAt] = useState("");
  const [minType, setMinType] = useState<"NONE" | "SUBTOTAL" | "QUANTITY">("NONE");
  const [minSubtotal, setMinSubtotal] = useState("");
  const [minQuantity, setMinQuantity] = useState("");
  const [destType, setDestType] = useState<"ALL" | "COUNTRIES">("ALL");
  const [countryCodesRaw, setCountryCodesRaw] = useState("");
  const [includeRestOfWorld, setIncludeRestOfWorld] = useState(false);
  const [maximumShippingPrice, setMaximumShippingPrice] = useState("");
  const [customerSelType, setCustomerSelType] = useState<"ALL" | "CUSTOMERS" | "SEGMENTS">("ALL");
  const [customerIdsRaw, setCustomerIdsRaw] = useState("");
  const [segmentIdsRaw, setSegmentIdsRaw] = useState("");
  const [appliesOncePerCustomer, setAppliesOncePerCustomer] = useState(false);
  const [usageLimit, setUsageLimit] = useState("");
  const [combineOrder, setCombineOrder] = useState(false);
  const [combineProduct, setCombineProduct] = useState(false);
  const [saving, setSaving] = useState(false);

  const splitIds = (raw: string) => raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
  const splitCountries = (raw: string) => raw.split(/[\s,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const minimumRequirement =
        minType === "NONE"
          ? { none: true as const }
          : minType === "SUBTOTAL"
            ? { subtotal: minSubtotal }
            : { quantity: Number(minQuantity) };
      const destination =
        destType === "ALL"
          ? { all: true as const }
          : { countryCodes: splitCountries(countryCodesRaw), includeRestOfWorld };

      const body: Record<string, unknown> = {
        title: title || code,
        startsAt: toIso(startsAt),
        endsAt: endsAt ? toIso(endsAt) : null,
        destination,
        minimumRequirement,
        combinesWith: {
          orderDiscounts: combineOrder,
          productDiscounts: combineProduct,
          shippingDiscounts: false,
        },
      };
      if (maximumShippingPrice) body.maximumShippingPrice = maximumShippingPrice;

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

      const path = method === "CODE" ? "/api/discounts/code/free-shipping" : "/api/discounts/automatic/free-shipping";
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
      <PageHeader title="New free shipping discount" description="Offer free or capped shipping" />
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
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="FREESHIP" required />
              </div>
            ) : (
              <div>
                <Label>Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Free shipping over $50" required />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Countries</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Destination</Label>
              <Select value={destType} onValueChange={(v) => setDestType(v as "ALL" | "COUNTRIES")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All countries</SelectItem>
                  <SelectItem value="COUNTRIES">Specific countries</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {destType === "COUNTRIES" && (
              <>
                <div>
                  <Label>Country codes (comma-separated ISO-2)</Label>
                  <Input value={countryCodesRaw} onChange={(e) => setCountryCodesRaw(e.target.value)} placeholder="US, CA, GB" />
                </div>
                <div className="flex items-end gap-2 md:col-span-2">
                  <Checkbox id="irow" checked={includeRestOfWorld} onCheckedChange={(v) => setIncludeRestOfWorld(Boolean(v))} />
                  <Label htmlFor="irow">Include rest of world</Label>
                </div>
              </>
            )}
            <div className="md:col-span-2">
              <Label>Maximum shipping price (optional)</Label>
              <Input value={maximumShippingPrice} onChange={(e) => setMaximumShippingPrice(e.target.value)} placeholder="e.g. 20.00" />
            </div>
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
                  <Input value={customerIdsRaw} onChange={(e) => setCustomerIdsRaw(e.target.value)} />
                </div>
              )}
              {customerSelType === "SEGMENTS" && (
                <div className="md:col-span-2">
                  <Label>Segment GIDs</Label>
                  <Input value={segmentIdsRaw} onChange={(e) => setSegmentIdsRaw(e.target.value)} />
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
          <CardContent className="grid gap-3 md:grid-cols-2">
            <label className="flex items-center gap-2"><Checkbox checked={combineOrder} onCheckedChange={(v) => setCombineOrder(Boolean(v))} /> Order discounts</label>
            <label className="flex items-center gap-2"><Checkbox checked={combineProduct} onCheckedChange={(v) => setCombineProduct(Boolean(v))} /> Product discounts</label>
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
