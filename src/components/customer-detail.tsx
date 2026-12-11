"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Mail, MessageSquare, Pencil, Plus, Star, Trash2 } from "lucide-react";

import { ApiError, apiFetch } from "@/components/fetcher";
import { FinancialStatusBadge, FulfillmentStatusBadge } from "@/components/order-status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TagInput } from "@/components/tag-input";
import type {
  Connection,
  CustomerAddress,
  CustomerDetail,
  CustomerMarketingState,
  CustomerOrderListItem,
} from "@/lib/types";
import { gidToId } from "@/lib/utils";

const MARKETING_STATES: CustomerMarketingState[] = [
  "SUBSCRIBED",
  "NOT_SUBSCRIBED",
  "PENDING",
  "UNSUBSCRIBED",
];

function formatMoney(amount: string, currency: string) {
  const n = Number(amount);
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n);
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatAddress(a: CustomerAddress): string {
  return [a.address1, a.address2, a.city, a.provinceCode ?? a.province, a.zip, a.countryCodeV2 ?? a.country]
    .filter(Boolean)
    .join(", ");
}

export function CustomerDetailView({
  customer,
  onChanged,
}: {
  customer: CustomerDetail;
  onChanged: () => void;
}) {
  const customerNumericId = gidToId(customer.id);
  const router = useRouter();

  const [profileOpen, setProfileOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState<CustomerAddress | "new" | null>(null);
  const [saving, setSaving] = useState(false);

  const lifetimeOrders = Number(customer.numberOfOrders) || 0;
  const totalSpent = Number(customer.amountSpent.amount) || 0;
  const avgOrder = lifetimeOrders > 0 ? totalSpent / lifetimeOrders : 0;

  const ordersKey = `/api/customers/${customerNumericId}/orders?first=25`;
  const { data: ordersData } = useSWR<Connection<CustomerOrderListItem>>(ordersKey, (u: string) =>
    apiFetch<Connection<CustomerOrderListItem>>(u),
  );

  const callApi = async <T,>(path: string, init: RequestInit): Promise<T | null> => {
    setSaving(true);
    try {
      return await apiFetch<T>(path, init);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Request failed");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const updateEmailConsent = async (state: CustomerMarketingState) => {
    const ok = await callApi(`/api/customers/${customerNumericId}/email-marketing`, {
      method: "PUT",
      body: JSON.stringify({ marketingState: state, marketingOptInLevel: "SINGLE_OPT_IN" }),
    });
    if (ok) {
      toast.success("Email marketing consent updated");
      onChanged();
    }
  };

  const updateSmsConsent = async (state: CustomerMarketingState) => {
    const ok = await callApi(`/api/customers/${customerNumericId}/sms-marketing`, {
      method: "PUT",
      body: JSON.stringify({ marketingState: state, marketingOptInLevel: "SINGLE_OPT_IN" }),
    });
    if (ok) {
      toast.success("SMS marketing consent updated");
      onChanged();
    }
  };

  const deleteCustomer = async () => {
    if (!confirm(`Delete ${customer.displayName}? This cannot be undone.`)) return;
    const ok = await callApi(`/api/customers/${customerNumericId}`, { method: "DELETE" });
    if (ok) {
      toast.success("Customer deleted");
      router.push("/customers");
    }
  };

  const deleteAddress = async (addressId: string) => {
    if (!confirm("Delete this address?")) return;
    const ok = await callApi(
      `/api/customers/${customerNumericId}/addresses/${gidToId(addressId)}`,
      { method: "DELETE" },
    );
    if (ok) {
      toast.success("Address removed");
      onChanged();
    }
  };

  const setDefaultAddress = async (addressId: string) => {
    const ok = await callApi(
      `/api/customers/${customerNumericId}/addresses/${gidToId(addressId)}/default`,
      { method: "PUT" },
    );
    if (ok) {
      toast.success("Default address updated");
      onChanged();
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatTile label="Orders" value={String(lifetimeOrders)} />
        <StatTile
          label="Total spent"
          value={formatMoney(customer.amountSpent.amount, customer.amountSpent.currencyCode)}
        />
        <StatTile
          label="Average order"
          value={formatMoney(String(avgOrder.toFixed(2)), customer.amountSpent.currencyCode)}
        />
        <StatTile label="State" value={customer.state} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          {/* Profile */}
          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <CardTitle>Profile</CardTitle>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setProfileOpen(true)}>
                  <Pencil className="size-4" /> Edit
                </Button>
                <Button size="sm" variant="destructive" onClick={deleteCustomer} disabled={saving}>
                  <Trash2 className="size-4" /> Delete
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 text-sm">
              <Field label="Name" value={customer.displayName} />
              <Field label="Email" value={customer.email} />
              <Field label="Phone" value={customer.phone} />
              <Field label="Locale" value={customer.locale} />
              <Field label="Verified email" value={customer.verifiedEmail ? "Yes" : "No"} />
              <Field label="Tax exempt" value={customer.taxExempt ? "Yes" : "No"} />
              <Field label="Created" value={formatDate(customer.createdAt)} />
              <Field label="Updated" value={formatDate(customer.updatedAt)} />
              <div className="md:col-span-2">
                <Label className="text-xs text-muted-foreground">Tags</Label>
                <div className="mt-1 flex flex-wrap gap-1">
                  {customer.tags.length === 0 ? (
                    <span className="text-muted-foreground text-sm">—</span>
                  ) : (
                    customer.tags.map((t) => (
                      <Badge key={t} variant="secondary">
                        {t}
                      </Badge>
                    ))
                  )}
                </div>
              </div>
              <div className="md:col-span-2">
                <Label className="text-xs text-muted-foreground">Note</Label>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {customer.note || <span className="text-muted-foreground">—</span>}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Addresses */}
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Addresses</CardTitle>
              <Button size="sm" variant="outline" onClick={() => setAddressOpen("new")}>
                <Plus className="size-4" /> Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {customer.addresses.length === 0 && (
                <p className="text-sm text-muted-foreground">No addresses on file.</p>
              )}
              {customer.addresses.map((a) => {
                const isDefault = customer.defaultAddress?.id === a.id;
                return (
                  <div
                    key={a.id}
                    className="flex items-start justify-between gap-3 rounded-md border p-3"
                  >
                    <div className="text-sm">
                      <div className="font-medium">
                        {a.name || [a.firstName, a.lastName].filter(Boolean).join(" ") || "—"}
                        {isDefault && (
                          <Badge variant="outline" className="ml-2">
                            Default
                          </Badge>
                        )}
                      </div>
                      {a.company && <div className="text-muted-foreground">{a.company}</div>}
                      <div className="text-muted-foreground">{formatAddress(a)}</div>
                      {a.phone && <div className="text-muted-foreground">{a.phone}</div>}
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      {!isDefault && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDefaultAddress(a.id)}
                          disabled={saving}
                        >
                          <Star className="size-4" /> Default
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setAddressOpen(a)}>
                        <Pencil className="size-4" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteAddress(a.id)}
                        disabled={saving}
                      >
                        <Trash2 className="size-4" /> Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Order history */}
          <Card>
            <CardHeader>
              <CardTitle>Recent orders</CardTitle>
            </CardHeader>
            <CardContent>
              {!ordersData ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : ordersData.nodes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No orders yet.</p>
              ) : (
                <div className="space-y-2">
                  {ordersData.nodes.map((o) => (
                    <Link
                      key={o.id}
                      href={`/orders/${gidToId(o.id)}`}
                      className="flex items-center justify-between rounded-md border p-2 text-sm hover:bg-accent"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{o.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {formatDate(o.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FinancialStatusBadge status={o.displayFinancialStatus} />
                        <FulfillmentStatusBadge status={o.displayFulfillmentStatus} />
                        <span className="tabular-nums font-medium">
                          {formatMoney(
                            o.currentTotalPriceSet.shopMoney.amount,
                            o.currentTotalPriceSet.shopMoney.currencyCode,
                          )}
                        </span>
                      </div>
                    </Link>
                  ))}
                  <Link
                    href={`/orders?customerId=${encodeURIComponent(customer.id)}`}
                    className="block text-center text-sm text-muted-foreground hover:underline"
                  >
                    View all orders →
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Marketing */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="size-4" /> Email marketing
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <Label className="text-xs text-muted-foreground">State</Label>
                <div className="font-medium">
                  {customer.emailMarketingConsent?.marketingState ?? "NOT_SUBSCRIBED"}
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Opt-in level</Label>
                <div>{customer.emailMarketingConsent?.marketingOptInLevel ?? "—"}</div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Updated</Label>
                <div>{formatDate(customer.emailMarketingConsent?.consentUpdatedAt)}</div>
              </div>
              <Select
                value={customer.emailMarketingConsent?.marketingState ?? "NOT_SUBSCRIBED"}
                onValueChange={(v) => updateEmailConsent(v as CustomerMarketingState)}
                disabled={saving}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MARKETING_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="size-4" /> SMS marketing
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <Label className="text-xs text-muted-foreground">State</Label>
                <div className="font-medium">
                  {customer.smsMarketingConsent?.marketingState ?? "NOT_SUBSCRIBED"}
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Opt-in level</Label>
                <div>{customer.smsMarketingConsent?.marketingOptInLevel ?? "—"}</div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Updated</Label>
                <div>{formatDate(customer.smsMarketingConsent?.consentUpdatedAt)}</div>
              </div>
              <Select
                value={customer.smsMarketingConsent?.marketingState ?? "NOT_SUBSCRIBED"}
                onValueChange={(v) => updateSmsConsent(v as CustomerMarketingState)}
                disabled={saving || !customer.phone}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MARKETING_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!customer.phone && (
                <p className="text-xs text-muted-foreground">Add a phone number to enable SMS.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {profileOpen && (
        <ProfileDialog
          customer={customer}
          onClose={() => setProfileOpen(false)}
          onSaved={() => {
            setProfileOpen(false);
            onChanged();
          }}
        />
      )}

      {addressOpen && (
        <AddressDialog
          customerId={customerNumericId}
          address={addressOpen === "new" ? null : addressOpen}
          onClose={() => setAddressOpen(null)}
          onSaved={() => {
            setAddressOpen(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="font-medium">{value || <span className="text-muted-foreground">—</span>}</div>
    </div>
  );
}

function ProfileDialog({
  customer,
  onClose,
  onSaved,
}: {
  customer: CustomerDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [firstName, setFirstName] = useState(customer.firstName ?? "");
  const [lastName, setLastName] = useState(customer.lastName ?? "");
  const [email, setEmail] = useState(customer.email ?? "");
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [note, setNote] = useState(customer.note ?? "");
  const [tags, setTags] = useState<string[]>(customer.tags);
  const [taxExempt, setTaxExempt] = useState(customer.taxExempt);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await apiFetch(`/api/customers/${gidToId(customer.id)}`, {
        method: "PUT",
        body: JSON.stringify({
          firstName: firstName || null,
          lastName: lastName || null,
          email: email || null,
          phone: phone || null,
          note: note || null,
          tags,
          taxExempt,
        }),
      });
      toast.success("Customer updated");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit customer</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label>First name</Label>
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div>
            <Label>Last name</Label>
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div>
            <Label>Email</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <Label>Note</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          </div>
          <div className="md:col-span-2">
            <Label>Tags</Label>
            <TagInput value={tags} onChange={setTags} placeholder="Add tag…" />
          </div>
          <div className="md:col-span-2 flex items-center gap-2">
            <input
              id="taxExempt"
              type="checkbox"
              checked={taxExempt}
              onChange={(e) => setTaxExempt(e.target.checked)}
            />
            <Label htmlFor="taxExempt">Tax exempt</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddressDialog({
  customerId,
  address,
  onClose,
  onSaved,
}: {
  customerId: string;
  address: CustomerAddress | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [firstName, setFirstName] = useState(address?.firstName ?? "");
  const [lastName, setLastName] = useState(address?.lastName ?? "");
  const [company, setCompany] = useState(address?.company ?? "");
  const [address1, setAddress1] = useState(address?.address1 ?? "");
  const [address2, setAddress2] = useState(address?.address2 ?? "");
  const [city, setCity] = useState(address?.city ?? "");
  const [province, setProvince] = useState(address?.province ?? "");
  const [zip, setZip] = useState(address?.zip ?? "");
  const [countryCode, setCountryCode] = useState(address?.countryCodeV2 ?? "");
  const [phone, setPhone] = useState(address?.phone ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const body = {
        firstName: firstName || null,
        lastName: lastName || null,
        company: company || null,
        address1: address1 || null,
        address2: address2 || null,
        city: city || null,
        province: province || null,
        zip: zip || null,
        countryCode: countryCode ? countryCode.toUpperCase() : null,
        phone: phone || null,
      };
      if (address) {
        await apiFetch(`/api/customers/${customerId}/addresses/${gidToId(address.id)}`, {
          method: "PUT",
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch(`/api/customers/${customerId}/addresses`, {
          method: "POST",
          body: JSON.stringify(body),
        });
      }
      toast.success(address ? "Address updated" : "Address added");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{address ? "Edit address" : "New address"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label>First name</Label>
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div>
            <Label>Last name</Label>
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <Label>Company</Label>
            <Input value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <Label>Address line 1</Label>
            <Input value={address1} onChange={(e) => setAddress1(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <Label>Address line 2</Label>
            <Input value={address2} onChange={(e) => setAddress2(e.target.value)} />
          </div>
          <div>
            <Label>City</Label>
            <Input value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div>
            <Label>Province / State</Label>
            <Input value={province} onChange={(e) => setProvince(e.target.value)} />
          </div>
          <div>
            <Label>ZIP / Postal</Label>
            <Input value={zip} onChange={(e) => setZip(e.target.value)} />
          </div>
          <div>
            <Label>Country code (ISO)</Label>
            <Input
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              placeholder="US"
              maxLength={2}
            />
          </div>
          <div className="md:col-span-2">
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
