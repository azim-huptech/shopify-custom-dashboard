"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Ban, Ban as BanIcon, CheckCircle2, CreditCard, Package, RefreshCcw, RotateCcw, Save, Truck } from "lucide-react";

import { ApiError, apiFetch } from "@/components/fetcher";
import { FinancialStatusBadge, FulfillmentStatusBadge } from "@/components/order-status-badges";
import { TagInput } from "@/components/tag-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { FulfillmentOrder, OrderAddress, OrderDetail, OrderLineItem } from "@/lib/types";
import { gidToId } from "@/lib/utils";

function fmtMoney(amount: string, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(amount));
}

function fmtDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

function Address({ a, label }: { a: OrderAddress | null; label: string }) {
  if (!a) return (
    <div>
      <div className="text-sm font-medium">{label}</div>
      <div className="text-sm text-muted-foreground">No address on file.</div>
    </div>
  );
  return (
    <div>
      <div className="text-sm font-medium mb-1">{label}</div>
      <div className="text-sm text-muted-foreground whitespace-pre-line">
        {[
          a.name,
          a.address1,
          a.address2,
          [a.city, a.provinceCode, a.zip].filter(Boolean).join(", "),
          a.country,
          a.phone,
        ]
          .filter(Boolean)
          .join("\n")}
      </div>
    </div>
  );
}

export function OrderDetailView({ order, onChanged }: { order: OrderDetail; onChanged: () => void }) {
  const currency = order.currencyCode;

  const [note, setNote] = useState(order.note ?? "");
  const [tags, setTags] = useState(order.tags);
  const [savingMeta, setSavingMeta] = useState(false);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [fulfillOpen, setFulfillOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const id = gidToId(order.id);
  const outstanding = Number(order.totalOutstandingSet.shopMoney.amount);
  const canCapture = outstanding > 0 && order.transactions.some((t) => t.kind === "AUTHORIZATION" && t.status === "SUCCESS");
  const refundable = order.lineItems.nodes.some((l) => l.refundableQuantity > 0);
  const hasUnfulfilled = order.lineItems.nodes.some((l) => l.unfulfilledQuantity > 0);

  const call = async (name: string, fn: () => Promise<unknown>) => {
    setBusy(name);
    try {
      await fn();
      toast.success(`${name} done`);
      onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : `Failed to ${name.toLowerCase()}`);
    } finally {
      setBusy(null);
    }
  };

  const saveMeta = async () => {
    setSavingMeta(true);
    try {
      await apiFetch(`/api/orders/${id}`, {
        method: "PUT",
        body: JSON.stringify({ note: note || null, tags }),
      });
      toast.success("Order updated");
      onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update");
    } finally {
      setSavingMeta(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              Status
              <FinancialStatusBadge status={order.displayFinancialStatus} />
              <FulfillmentStatusBadge status={order.displayFulfillmentStatus} />
              {order.cancelledAt && <Badge variant="destructive">Cancelled {fmtDate(order.cancelledAt)}</Badge>}
              {order.closed && !order.cancelledAt && <Badge variant="outline">Closed</Badge>}
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              {canCapture && (
                <Button size="sm" variant="outline" onClick={() => setCaptureOpen(true)}>
                  <CreditCard className="size-4" /> Capture
                </Button>
              )}
              {hasUnfulfilled && !order.cancelledAt && (
                <Button size="sm" variant="outline" onClick={() => setFulfillOpen(true)}>
                  <Truck className="size-4" /> Fulfill
                </Button>
              )}
              {refundable && (
                <Button size="sm" variant="outline" onClick={() => setRefundOpen(true)}>
                  <RotateCcw className="size-4" /> Refund
                </Button>
              )}
              {!order.closed && !order.cancelledAt && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === "Close"}
                  onClick={() => call("Close", () => apiFetch(`/api/orders/${id}/close`, { method: "POST" }))}
                >
                  <CheckCircle2 className="size-4" /> Close
                </Button>
              )}
              {order.closed && !order.cancelledAt && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === "Reopen"}
                  onClick={() => call("Reopen", () => apiFetch(`/api/orders/${id}/reopen`, { method: "POST" }))}
                >
                  <RefreshCcw className="size-4" /> Reopen
                </Button>
              )}
              {!order.cancelledAt && (
                <Button size="sm" variant="destructive" onClick={() => setCancelOpen(true)}>
                  <BanIcon className="size-4" /> Cancel
                </Button>
              )}
            </div>
          </CardHeader>
        </Card>

        <Tabs defaultValue="items">
          <TabsList>
            <TabsTrigger value="items">Line items ({order.lineItems.nodes.length})</TabsTrigger>
            <TabsTrigger value="fulfillments">Fulfillments ({order.fulfillments.length})</TabsTrigger>
            <TabsTrigger value="transactions">Transactions ({order.transactions.length})</TabsTrigger>
            <TabsTrigger value="refunds">Refunds ({order.refunds.length})</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
          </TabsList>

          <TabsContent value="items">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Unit</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.lineItems.nodes.map((li) => (
                      <LineItemRow key={li.id} li={li} currency={currency} />
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fulfillments">
            <div className="space-y-3">
              {order.fulfillments.length === 0 && (
                <p className="text-sm text-muted-foreground">No fulfillments yet.</p>
              )}
              {order.fulfillments.map((f) => (
                <FulfillmentCard key={f.id} fulfillment={f} onChanged={onChanged} />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="transactions">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Kind</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Gateway</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.transactions.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="text-sm text-muted-foreground">{fmtDate(t.createdAt)}</TableCell>
                        <TableCell>{t.kind}</TableCell>
                        <TableCell>
                          <Badge variant={t.status === "SUCCESS" ? "success" : t.status === "FAILURE" ? "destructive" : "secondary"}>
                            {t.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{t.gateway ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {fmtMoney(t.amountSet.shopMoney.amount, t.amountSet.shopMoney.currencyCode)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {order.transactions.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                          No transactions.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="refunds">
            <div className="space-y-3">
              {order.refunds.length === 0 && (
                <p className="text-sm text-muted-foreground">No refunds yet.</p>
              )}
              {order.refunds.map((r) => (
                <Card key={r.id}>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <div className="text-sm font-medium">{fmtDate(r.createdAt)}</div>
                      {r.note && <div className="text-sm text-muted-foreground">{r.note}</div>}
                    </div>
                    <div className="tabular-nums font-medium">
                      −{fmtMoney(r.totalRefundedSet.shopMoney.amount, r.totalRefundedSet.shopMoney.currencyCode)}
                    </div>
                  </CardHeader>
                  {r.refundLineItems.nodes.length > 0 && (
                    <CardContent>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        {r.refundLineItems.nodes.map((rli, i) => (
                          <li key={i}>
                            {rli.quantity} × {rli.lineItem.title}
                            {rli.restockType !== "NO_RESTOCK" && (
                              <Badge variant="outline" className="ml-2">Restocked ({rli.restockType})</Badge>
                            )}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="timeline">
            <Card>
              <CardContent className="p-0">
                <ul className="divide-y">
                  {order.events.nodes.map((e) => (
                    <li key={e.id} className="p-3">
                      <div className="text-xs text-muted-foreground">{fmtDate(e.createdAt)}</div>
                      <div className="text-sm">{e.message}</div>
                    </li>
                  ))}
                  {order.events.nodes.length === 0 && (
                    <li className="p-6 text-center text-muted-foreground text-sm">No events.</li>
                  )}
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <Row label="Subtotal" value={fmtMoney(order.subtotalPriceSet.shopMoney.amount, currency)} />
            <Row label="Shipping" value={fmtMoney(order.totalShippingPriceSet.shopMoney.amount, currency)} />
            <Row label="Tax" value={fmtMoney(order.totalTaxSet.shopMoney.amount, currency)} />
            <Row label="Total" value={fmtMoney(order.totalPriceSet.shopMoney.amount, currency)} strong />
            <Row label="Refunded" value={fmtMoney(order.totalRefundedSet.shopMoney.amount, currency)} />
            <Row
              label="Outstanding"
              value={fmtMoney(order.totalOutstandingSet.shopMoney.amount, currency)}
              strong={outstanding > 0}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Customer</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-3">
            {order.customer ? (
              <div>
                <div className="font-medium">{order.customer.displayName}</div>
                {order.customer.email && <div className="text-muted-foreground">{order.customer.email}</div>}
                {order.customer.phone && <div className="text-muted-foreground">{order.customer.phone}</div>}
                {order.customer.numberOfOrders != null && (
                  <div className="text-muted-foreground text-xs mt-1">
                    {String(order.customer.numberOfOrders)} total orders
                  </div>
                )}
              </div>
            ) : (
              <div className="text-muted-foreground">Guest order</div>
            )}
            <Address a={order.shippingAddress} label="Shipping address" />
            <Address a={order.billingAddress} label="Billing address" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notes & tags</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="order-note">Note</Label>
              <Textarea id="order-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div>
              <Label>Tags</Label>
              <TagInput value={tags} onChange={setTags} placeholder="Add a tag" />
            </div>
            <Button size="sm" disabled={savingMeta} onClick={saveMeta}>
              <Save className="size-4" /> Save
            </Button>
          </CardContent>
        </Card>
      </div>

      <CancelDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        orderId={id}
        onDone={onChanged}
      />
      <CaptureDialog
        open={captureOpen}
        onOpenChange={setCaptureOpen}
        orderId={id}
        outstanding={outstanding}
        currency={currency}
        onDone={onChanged}
      />
      <FulfillDialog
        open={fulfillOpen}
        onOpenChange={setFulfillOpen}
        orderId={id}
        onDone={onChanged}
      />
      <RefundDialog
        open={refundOpen}
        onOpenChange={setRefundOpen}
        orderId={id}
        lineItems={order.lineItems.nodes}
        currency={currency}
        onDone={onChanged}
      />
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={"flex justify-between " + (strong ? "font-medium" : "text-muted-foreground")}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function LineItemRow({ li, currency }: { li: OrderLineItem; currency: string }) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <div className="relative size-10 overflow-hidden rounded bg-muted shrink-0">
            {li.image?.url && (
              <Image src={li.image.url} alt={li.image.altText ?? ""} fill sizes="40px" className="object-cover" unoptimized />
            )}
          </div>
          <div>
            {li.product ? (
              <Link href={`/products/${gidToId(li.product.id)}`} className="font-medium hover:underline">
                {li.title}
              </Link>
            ) : (
              <span className="font-medium">{li.title}</span>
            )}
            <div className="text-xs text-muted-foreground">
              {li.variantTitle && <span>{li.variantTitle} · </span>}
              {li.sku && <span>SKU {li.sku}</span>}
            </div>
            {(li.refundableQuantity > 0 || li.unfulfilledQuantity > 0) && (
              <div className="flex gap-1 mt-1">
                {li.unfulfilledQuantity > 0 && (
                  <Badge variant="outline">{li.unfulfilledQuantity} unfulfilled</Badge>
                )}
                {li.refundableQuantity > 0 && (
                  <Badge variant="outline">{li.refundableQuantity} refundable</Badge>
                )}
              </div>
            )}
          </div>
        </div>
      </TableCell>
      <TableCell className="text-right tabular-nums">{li.quantity}</TableCell>
      <TableCell className="text-right tabular-nums">
        {fmtMoney(li.originalUnitPriceSet.shopMoney.amount, currency)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {fmtMoney(li.originalTotalSet.shopMoney.amount, currency)}
      </TableCell>
    </TableRow>
  );
}

function FulfillmentCard({
  fulfillment,
  onChanged,
}: {
  fulfillment: OrderDetail["fulfillments"][number];
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [company, setCompany] = useState(fulfillment.trackingInfo[0]?.company ?? "");
  const [number, setNumber] = useState(fulfillment.trackingInfo[0]?.number ?? "");
  const [url, setUrl] = useState(fulfillment.trackingInfo[0]?.url ?? "");
  const [notify, setNotify] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/fulfillments/${gidToId(fulfillment.id)}/tracking`, {
        method: "PUT",
        body: JSON.stringify({
          notifyCustomer: notify,
          trackingInfo: {
            ...(company ? { company } : {}),
            ...(number ? { numbers: [number] } : {}),
            ...(url ? { urls: [url] } : {}),
          },
        }),
      });
      toast.success("Tracking updated");
      setEditing(false);
      onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update tracking");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!confirm("Cancel this fulfillment?")) return;
    try {
      await apiFetch(`/api/fulfillments/${gidToId(fulfillment.id)}/cancel`, { method: "POST" });
      toast.success("Fulfillment cancelled");
      onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to cancel");
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <div className="font-medium flex items-center gap-2">
            <Package className="size-4" /> {fulfillment.name}
            <Badge variant={fulfillment.status === "SUCCESS" ? "success" : "secondary"}>{fulfillment.status}</Badge>
          </div>
          <div className="text-xs text-muted-foreground">Created {fmtDate(fulfillment.createdAt)}</div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing((v) => !v)}>
            Edit tracking
          </Button>
          {fulfillment.status !== "CANCELLED" && (
            <Button size="sm" variant="ghost" onClick={cancel}>
              <Ban className="size-4" /> Cancel
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <ul className="text-sm text-muted-foreground space-y-1">
          {fulfillment.fulfillmentLineItems.nodes.map((fli) => (
            <li key={fli.id}>
              {fli.quantity} × {fli.lineItem.title}
              {fli.lineItem.sku && <span className="ml-1 font-mono text-xs">({fli.lineItem.sku})</span>}
            </li>
          ))}
        </ul>
        {editing ? (
          <div className="grid gap-2 sm:grid-cols-3">
            <Input placeholder="Carrier" value={company} onChange={(e) => setCompany(e.target.value)} />
            <Input placeholder="Tracking #" value={number} onChange={(e) => setNumber(e.target.value)} />
            <Input placeholder="Tracking URL" value={url} onChange={(e) => setUrl(e.target.value)} />
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <Checkbox checked={notify} onCheckedChange={(v) => setNotify(v === true)} /> Notify customer
            </label>
            <Button size="sm" onClick={save} disabled={busy}>Save</Button>
          </div>
        ) : fulfillment.trackingInfo.length ? (
          <div className="text-sm">
            {fulfillment.trackingInfo.map((t, i) => (
              <div key={i}>
                {t.company && <span className="font-medium">{t.company} </span>}
                {t.url ? (
                  <a className="underline" href={t.url} target="_blank" rel="noreferrer">
                    {t.number ?? t.url}
                  </a>
                ) : (
                  <span>{t.number}</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">No tracking info.</div>
        )}
      </CardContent>
    </Card>
  );
}

function CancelDialog({
  open,
  onOpenChange,
  orderId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  orderId: string;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("CUSTOMER");
  const [refund, setRefund] = useState(true);
  const [restock, setRestock] = useState(true);
  const [notify, setNotify] = useState(false);
  const [staffNote, setStaffNote] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/orders/${orderId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason, refund, restock, notifyCustomer: notify, staffNote }),
      });
      toast.success("Cancellation submitted");
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to cancel");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel order</DialogTitle>
          <DialogDescription>This starts a cancellation job in Shopify.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Reason</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="CUSTOMER">Customer</SelectItem>
                <SelectItem value="DECLINED">Declined</SelectItem>
                <SelectItem value="FRAUD">Fraud</SelectItem>
                <SelectItem value="INVENTORY">Inventory</SelectItem>
                <SelectItem value="STAFF">Staff</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={refund} onCheckedChange={(v) => setRefund(v === true)} /> Refund payments
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={restock} onCheckedChange={(v) => setRestock(v === true)} /> Restock items
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={notify} onCheckedChange={(v) => setNotify(v === true)} /> Notify customer
          </label>
          <div>
            <Label>Staff note</Label>
            <Textarea rows={2} value={staffNote} onChange={(e) => setStaffNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Close</Button>
          <Button variant="destructive" onClick={submit} disabled={busy}>Cancel order</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CaptureDialog({
  open,
  onOpenChange,
  orderId,
  outstanding,
  currency,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  orderId: string;
  outstanding: number;
  currency: string;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(outstanding.toFixed(2));
  const [finalCapture, setFinalCapture] = useState(true);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/orders/${orderId}/capture`, {
        method: "POST",
        body: JSON.stringify({ amount, finalCapture }),
      });
      toast.success("Payment captured");
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to capture");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Capture payment</DialogTitle>
          <DialogDescription>Outstanding: {new Intl.NumberFormat(undefined, { style: "currency", currency }).format(outstanding)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Amount ({currency})</Label>
            <Input value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={finalCapture} onCheckedChange={(v) => setFinalCapture(v === true)} /> Final capture
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>Capture</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FulfillDialog({
  open,
  onOpenChange,
  orderId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  orderId: string;
  onDone: () => void;
}) {
  const [data, setData] = useState<FulfillmentOrder[] | null>(null);
  const [company, setCompany] = useState("");
  const [number, setNumber] = useState("");
  const [url, setUrl] = useState("");
  const [notify, setNotify] = useState(true);
  const [picks, setPicks] = useState<Record<string, Record<string, number>>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = (await apiFetch(`/api/orders/${orderId}/fulfillments`)) as { fulfillmentOrders: FulfillmentOrder[] };
      setData(r.fulfillmentOrders);
      const initial: Record<string, Record<string, number>> = {};
      for (const fo of r.fulfillmentOrders) {
        initial[fo.id] = {};
        for (const li of fo.lineItems.nodes) {
          initial[fo.id][li.id] = li.remainingQuantity;
        }
      }
      setPicks(initial);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  const onOpen = (v: boolean) => {
    onOpenChange(v);
    if (v && !data) void load();
  };

  const setQty = (foId: string, liId: string, qty: number) => {
    setPicks((prev) => ({ ...prev, [foId]: { ...prev[foId], [liId]: Math.max(0, qty) } }));
  };

  const submit = async () => {
    setBusy(true);
    try {
      const lineItemsByFulfillmentOrder = Object.entries(picks)
        .map(([foId, items]) => ({
          fulfillmentOrderId: foId,
          fulfillmentOrderLineItems: Object.entries(items)
            .filter(([, qty]) => qty > 0)
            .map(([id, quantity]) => ({ id, quantity })),
        }))
        .filter((e) => e.fulfillmentOrderLineItems.length > 0);
      if (lineItemsByFulfillmentOrder.length === 0) {
        toast.error("Pick at least one item");
        return;
      }
      await apiFetch(`/api/orders/${orderId}/fulfillments`, {
        method: "POST",
        body: JSON.stringify({
          notifyCustomer: notify,
          trackingInfo: company || number || url ? { company, number, url: url || undefined } : undefined,
          lineItemsByFulfillmentOrder,
        }),
      });
      toast.success("Fulfillment created");
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to fulfill");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Fulfill items</DialogTitle>
          <DialogDescription>Create a fulfillment with optional tracking.</DialogDescription>
        </DialogHeader>
        {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {data && data.length === 0 && (
          <p className="text-sm text-muted-foreground">No unfulfilled items.</p>
        )}
        {data?.map((fo) => (
          <div key={fo.id} className="rounded border p-3 space-y-2">
            <div className="text-sm font-medium">
              {fo.assignedLocation?.location?.name ?? "Unknown location"}{" "}
              <Badge variant="outline">{fo.status}</Badge>
            </div>
            {fo.lineItems.nodes.map((li) => (
              <div key={li.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{li.lineItem.title}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">of {li.remainingQuantity}</span>
                  <Input
                    type="number"
                    min={0}
                    max={li.remainingQuantity}
                    value={picks[fo.id]?.[li.id] ?? 0}
                    onChange={(e) => setQty(fo.id, li.id, Number(e.target.value))}
                    className="w-20"
                  />
                </div>
              </div>
            ))}
          </div>
        ))}
        <div className="grid gap-2 sm:grid-cols-3">
          <Input placeholder="Carrier" value={company} onChange={(e) => setCompany(e.target.value)} />
          <Input placeholder="Tracking #" value={number} onChange={(e) => setNumber(e.target.value)} />
          <Input placeholder="Tracking URL" value={url} onChange={(e) => setUrl(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={notify} onCheckedChange={(v) => setNotify(v === true)} /> Notify customer
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !data}>Fulfill</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RefundDialog({
  open,
  onOpenChange,
  orderId,
  lineItems,
  currency,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  orderId: string;
  lineItems: OrderLineItem[];
  currency: string;
  onDone: () => void;
}) {
  const refundables = lineItems.filter((l) => l.refundableQuantity > 0);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [restock, setRestock] = useState(true);
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(false);
  const [refundShipping, setRefundShipping] = useState(false);
  const [busy, setBusy] = useState(false);

  const total = refundables.reduce((sum, li) => {
    const q = qty[li.id] ?? 0;
    return sum + q * Number(li.originalUnitPriceSet.shopMoney.amount);
  }, 0);

  const submit = async () => {
    setBusy(true);
    try {
      const refundLineItems = refundables
        .filter((l) => (qty[l.id] ?? 0) > 0)
        .map((l) => ({
          lineItemId: l.id,
          quantity: qty[l.id],
          restockType: restock ? "RETURN" : "NO_RESTOCK",
        }));
      await apiFetch(`/api/orders/${orderId}/refund`, {
        method: "POST",
        body: JSON.stringify({
          note: note || undefined,
          notify,
          refundLineItems,
          shipping: refundShipping ? { fullRefund: true } : undefined,
        }),
      });
      toast.success("Refund created");
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to refund");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create refund</DialogTitle>
          <DialogDescription>
            Pick quantities to refund. Line totals are estimated; Shopify calculates the final amount.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {refundables.map((li) => (
            <div key={li.id} className="flex items-center justify-between gap-2 text-sm">
              <div>
                <div className="font-medium">{li.title}</div>
                <div className="text-xs text-muted-foreground">
                  {fmtMoney(li.originalUnitPriceSet.shopMoney.amount, currency)} each · up to {li.refundableQuantity}
                </div>
              </div>
              <Input
                type="number"
                min={0}
                max={li.refundableQuantity}
                value={qty[li.id] ?? 0}
                onChange={(e) => setQty((p) => ({ ...p, [li.id]: Math.max(0, Math.min(li.refundableQuantity, Number(e.target.value))) }))}
                className="w-20"
              />
            </div>
          ))}
          {refundables.length === 0 && <p className="text-sm text-muted-foreground">Nothing to refund.</p>}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={restock} onCheckedChange={(v) => setRestock(v === true)} /> Restock items
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={refundShipping} onCheckedChange={(v) => setRefundShipping(v === true)} /> Refund shipping (full)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={notify} onCheckedChange={(v) => setNotify(v === true)} /> Notify customer
        </label>
        <div>
          <Label>Reason / note</Label>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="text-sm text-muted-foreground">
          Estimated line-item refund: {new Intl.NumberFormat(undefined, { style: "currency", currency }).format(total)}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy || total <= 0 && !refundShipping}>Refund</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
