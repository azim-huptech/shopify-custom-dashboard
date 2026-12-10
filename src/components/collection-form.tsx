"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Plus, Search, Trash2, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { ApiError, apiFetch } from "@/components/fetcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { CollectionProduct, ProductStatus } from "@/lib/types";
import { gidToId } from "@/lib/utils";
import {
  COLLECTION_SORT_ORDERS,
  RULE_COLUMNS,
  RELATIONS_BY_COLUMN,
  type CollectionFormInput,
  type CollectionRule,
  type CollectionSortOrder,
  type RuleColumn,
  type RuleRelation,
} from "@/lib/validators";

const COLUMN_LABEL: Record<RuleColumn, string> = {
  TAG: "Tag",
  TITLE: "Title",
  TYPE: "Product type",
  VENDOR: "Vendor",
  VARIANT_TITLE: "Variant title",
  VARIANT_PRICE: "Variant price",
  VARIANT_COMPARE_AT_PRICE: "Variant compare-at price",
  VARIANT_WEIGHT: "Variant weight",
  VARIANT_INVENTORY: "Variant inventory stock",
};

const RELATION_LABEL: Record<RuleRelation, string> = {
  EQUALS: "is equal to",
  NOT_EQUALS: "is not equal to",
  CONTAINS: "contains",
  NOT_CONTAINS: "does not contain",
  STARTS_WITH: "starts with",
  ENDS_WITH: "ends with",
  GREATER_THAN: "is greater than",
  LESS_THAN: "is less than",
  IS_SET: "is set",
  IS_NOT_SET: "is not set",
};

const SORT_ORDER_LABEL: Record<CollectionSortOrder, string> = {
  MANUAL: "Manual",
  BEST_SELLING: "Best selling",
  MOST_RELEVANT: "Most relevant",
  ALPHA_ASC: "Alphabetical: A–Z",
  ALPHA_DESC: "Alphabetical: Z–A",
  PRICE_ASC: "Price: low to high",
  PRICE_DESC: "Price: high to low",
  CREATED: "Oldest first",
  CREATED_DESC: "Newest first",
};

/** Shopify can return a sort order this form doesn't know; never send it back unvalidated. */
function normalizeSortOrder(value: string | null | undefined, mode: "MANUAL" | "AUTOMATED"): CollectionSortOrder {
  const upper = (value ?? "").toUpperCase();
  if ((COLLECTION_SORT_ORDERS as readonly string[]).includes(upper)) return upper as CollectionSortOrder;
  return mode === "MANUAL" ? "MANUAL" : "BEST_SELLING";
}

interface CollectionFormInitial {
  id: string;
  title: string;
  handle: string;
  descriptionHtml: string;
  sortOrder: string | null;
  image: { id: string; url: string; altText: string | null } | null;
  seo: { title: string | null; description: string | null };
  mode: "MANUAL" | "AUTOMATED";
  products: { id: string; title: string; status: string; featuredMedia: unknown | null }[];
  ruleSet: { appliedDisjunctively: boolean; rules: CollectionRule[] } | null;
}

interface Props {
  initial?: CollectionFormInitial;
}

interface PickerState {
  open: boolean;
  query: string;
}

export function CollectionForm({ initial }: Props) {
  const router = useRouter();
  const existingId = initial ? gidToId(initial.id) : null;

  const [title, setTitle] = useState(initial?.title ?? "");
  const [descriptionHtml, setDescriptionHtml] = useState(initial?.descriptionHtml ?? "");
  const [handle, setHandle] = useState(initial?.handle ?? "");
  const [sortOrder, setSortOrder] = useState<CollectionSortOrder>(() =>
    normalizeSortOrder(initial?.sortOrder, initial?.mode ?? "MANUAL"),
  );
  const [seoTitle, setSeoTitle] = useState(initial?.seo.title ?? "");
  const [seoDescription, setSeoDescription] = useState(initial?.seo.description ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(initial?.image?.url ?? null);
  const [imageAlt, setImageAlt] = useState<string>(initial?.image?.altText ?? "");
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState<"MANUAL" | "AUTOMATED">(initial?.mode ?? "MANUAL");
  const [rules, setRules] = useState<CollectionRule[]>(
    initial?.ruleSet?.rules ?? [{ column: "TAG", relation: "EQUALS", condition: "" }],
  );
  const [disjunctive, setDisjunctive] = useState(initial?.ruleSet?.appliedDisjunctively ?? false);
  const [products, setProducts] = useState<{ id: string; title: string; imageUrl: string | null }[]>(
    initial?.products.map((p) => ({ id: p.id, title: p.title, imageUrl: null })) ?? [],
  );
  const [picker, setPicker] = useState<PickerState>({ open: false, query: "" });
  const [submitting, setSubmitting] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const { data: searchResults } = useSWR<CollectionProduct[]>(
    picker.open ? `/api/products/search?q=${encodeURIComponent(picker.query)}&first=20` : null,
    (u: string) => apiFetch<CollectionProduct[]>(u),
  );

  const updateRule = (idx: number, next: Partial<CollectionRule>) =>
    setRules((rs) => rs.map((r, i) => (i === idx ? ({ ...r, ...next } as CollectionRule) : r)));
  const addRule = () => setRules((rs) => [...rs, { column: "TAG", relation: "EQUALS", condition: "" }]);
  const removeRule = (idx: number) => setRules((rs) => rs.filter((_, i) => i !== idx));

  const onColumnChange = (idx: number, column: RuleColumn) => {
    const relations = RELATIONS_BY_COLUMN[column];
    updateRule(idx, { column, relation: relations[0], condition: rules[idx].condition });
  };

  const onPickImage = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("resource", "COLLECTION_IMAGE");
      const res = (await apiFetch("/api/uploads", { method: "POST", body })) as { resourceUrl: string };
      setImageUrl(res.resourceUrl);
      setImageAlt(file.name.replace(/\.[^.]+$/, ""));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setSubmitting(true);
    try {
      const payload: CollectionFormInput = {
        title,
        descriptionHtml,
        handle,
        seoTitle,
        seoDescription,
        image: imageUrl ? { src: imageUrl, altText: imageAlt } : null,
        sortOrder,
        mode,
        ruleSet: mode === "AUTOMATED" ? { appliedDisjunctively: disjunctive, rules } : undefined,
        productIds: mode === "MANUAL" && !existingId ? products.map((p) => p.id) : [],
      };
      const path = existingId ? `/api/collections/${existingId}` : "/api/collections";
      const method = existingId ? "PUT" : "POST";
      const created = (await apiFetch(path, { method, body: JSON.stringify(payload) })) as { id: string };
      // For an existing manual collection, sync product membership separately.
      if (existingId && mode === "MANUAL") {
        const originalIds = new Set((initial?.products ?? []).map((p) => p.id));
        const nextIds = new Set(products.map((p) => p.id));
        const toAdd = [...nextIds].filter((id) => !originalIds.has(id));
        const toRemove = [...originalIds].filter((id) => !nextIds.has(id));
        if (toAdd.length)
          await apiFetch(`/api/collections/${existingId}/products`, {
            method: "POST",
            body: JSON.stringify({ productIds: toAdd }),
          });
        if (toRemove.length)
          await apiFetch(`/api/collections/${existingId}/products`, {
            method: "DELETE",
            body: JSON.stringify({ productIds: toRemove }),
          });
      }
      toast.success(existingId ? "Collection updated" : "Collection created");
      if (!existingId) router.push(`/collections/${gidToId(created.id)}`);
      else router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save collection");
    } finally {
      setSubmitting(false);
    }
  };

  const togglePickerProduct = (p: CollectionProduct) => {
    setProducts((cur) =>
      cur.some((x) => x.id === p.id)
        ? cur.filter((x) => x.id !== p.id)
        : [...cur, { id: p.id, title: p.title, imageUrl: p.imageUrl }],
    );
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Collection details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required className="mt-1" />
          </div>
          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={descriptionHtml}
              onChange={(e) => setDescriptionHtml(e.target.value)}
              className="mt-1 min-h-28"
            />
          </div>
          <div>
            <Label>Collection image</Label>
            <div className="mt-2 flex flex-wrap items-start gap-3">
              <div className="relative size-28 overflow-hidden rounded-md border bg-muted">
                {imageUrl ? (
                  <Image src={imageUrl} alt={imageAlt} fill sizes="112px" className="object-cover" unoptimized />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No image</div>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <input ref={fileInput} type="file" accept="image/*" hidden onChange={onPickImage} />
                <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()} disabled={uploading}>
                  <Upload className="size-4" /> {uploading ? "Uploading…" : imageUrl ? "Replace" : "Upload"}
                </Button>
                {imageUrl && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setImageUrl(null)}>
                    Remove
                  </Button>
                )}
                {imageUrl && (
                  <Input value={imageAlt} onChange={(e) => setImageAlt(e.target.value)} placeholder="Alt text" />
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Products</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={mode} onValueChange={(v) => setMode(v as "MANUAL" | "AUTOMATED")}>
            <TabsList>
              <TabsTrigger value="MANUAL">Manual</TabsTrigger>
              <TabsTrigger value="AUTOMATED">Automated</TabsTrigger>
            </TabsList>
            <TabsContent value="MANUAL" className="space-y-3 pt-4">
              <div>
                <Button type="button" variant="outline" onClick={() => setPicker({ open: true, query: "" })}>
                  <Plus className="size-4" /> Add products
                </Button>
              </div>
              <div className="rounded-md border divide-y">
                {products.length === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground">No products in this collection yet.</p>
                ) : (
                  products.map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-2">
                      <div className="flex items-center gap-2">
                        <div className="size-9 overflow-hidden rounded bg-muted relative">
                          {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="36px" className="object-cover" unoptimized />}
                        </div>
                        <span className="text-sm">{p.title}</span>
                      </div>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        type="button"
                        onClick={() => setProducts((cur) => cur.filter((x) => x.id !== p.id))}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
              {picker.open && (
                <ProductPicker
                  query={picker.query}
                  onQueryChange={(q) => setPicker({ open: true, query: q })}
                  onClose={() => setPicker({ open: false, query: "" })}
                  results={searchResults ?? []}
                  selected={new Set(products.map((p) => p.id))}
                  onToggle={togglePickerProduct}
                />
              )}
            </TabsContent>
            <TabsContent value="AUTOMATED" className="space-y-3 pt-4">
              <div className="flex items-center gap-4">
                <Label className="flex items-center gap-2">
                  Match
                  <Select value={disjunctive ? "ANY" : "ALL"} onValueChange={(v) => setDisjunctive(v === "ANY")}>
                    <SelectTrigger size="sm" className="w-28">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All conditions</SelectItem>
                      <SelectItem value="ANY">Any condition</SelectItem>
                    </SelectContent>
                  </Select>
                </Label>
              </div>
              <div className="space-y-2">
                {rules.map((r, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2">
                    <Select value={r.column} onValueChange={(v: RuleColumn) => onColumnChange(idx, v)}>
                      <SelectTrigger size="sm" className="w-48">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RULE_COLUMNS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {COLUMN_LABEL[c]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={r.relation} onValueChange={(v: RuleRelation) => updateRule(idx, { relation: v })}>
                      <SelectTrigger size="sm" className="w-48">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RELATIONS_BY_COLUMN[r.column as RuleColumn].map((rel) => (
                          <SelectItem key={rel} value={rel}>
                            {RELATION_LABEL[rel]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {r.relation !== "IS_SET" && r.relation !== "IS_NOT_SET" && (
                      <Input
                        value={r.condition}
                        onChange={(e) => updateRule(idx, { condition: e.target.value })}
                        placeholder="Value"
                        className="flex-1 min-w-[160px]"
                      />
                    )}
                    <Button size="icon-sm" variant="ghost" type="button" onClick={() => removeRule(idx)} disabled={rules.length <= 1}>
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={addRule}>
                  <Plus className="size-4" /> Add condition
                </Button>
              </div>
            </TabsContent>
          </Tabs>
          <div className="border-t pt-4">
            <Label htmlFor="sort">Sort order</Label>
            <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as CollectionSortOrder)}>
              <SelectTrigger id="sort" className="mt-1 w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COLLECTION_SORT_ORDERS.map((o) => (
                  <SelectItem key={o} value={o}>
                    {SORT_ORDER_LABEL[o]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SEO & URL handle</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="handle">URL handle</Label>
            <Input id="handle" value={handle} onChange={(e) => setHandle(e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label htmlFor="seoTitle">SEO title</Label>
            <Input id="seoTitle" maxLength={70} value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label htmlFor="seoDescription">Meta description</Label>
            <Textarea
              id="seoDescription"
              maxLength={320}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="mt-1"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/collections")}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || uploading}>
          {submitting ? "Saving…" : existingId ? "Save changes" : "Create collection"}
        </Button>
      </div>
    </form>
  );
}

function ProductPicker({
  query,
  onQueryChange,
  onClose,
  results,
  selected,
  onToggle,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  onClose: () => void;
  results: CollectionProduct[];
  selected: Set<string>;
  onToggle: (p: CollectionProduct) => void;
}) {
  return (
    <div className="rounded-md border bg-background p-3 space-y-2">
      <div className="flex items-center gap-2">
        <Search className="size-4 text-muted-foreground" />
        <Input value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="Search products…" autoFocus />
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="max-h-72 space-y-1 overflow-y-auto">
        {results.map((p) => {
          const isSelected = selected.has(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onToggle(p)}
              className={`flex w-full items-center gap-2 rounded-md border p-2 text-left text-sm ${isSelected ? "border-primary bg-primary/5" : "hover:bg-accent"}`}
            >
              <div className="size-9 overflow-hidden rounded bg-muted relative shrink-0">
                {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="36px" className="object-cover" unoptimized />}
              </div>
              <span className="flex-1">{p.title}</span>
              <StatusDot status={p.status} />
            </button>
          );
        })}
        {results.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">No results.</p>}
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: ProductStatus }) {
  const color = status === "ACTIVE" ? "bg-emerald-500" : status === "DRAFT" ? "bg-amber-500" : "bg-zinc-400";
  return <span className={`size-2 rounded-full ${color}`} aria-label={status.toLowerCase()} />;
}
