/* Client-safe helpers for the product create/edit form. */
import type { ProductDetail, WeightUnit } from "./types";
import type { ProductFormInput } from "./validators";

export interface FormOption {
  key: string;
  id?: string;
  name: string;
  values: { id?: string; name: string }[];
}

export interface FormVariant {
  key: string;
  id?: string;
  title: string;
  optionValues: { optionName: string; name: string }[];
  price: string;
  compareAtPrice: string;
  sku: string;
  barcode: string;
  tracked: boolean;
  weight: string;
  weightUnit: WeightUnit;
  mediaId: string | null;
  /** Per-location initial stock, keyed by location GID. Blank means "don't set". */
  stock: Record<string, string>;
}

export interface FormMedia {
  key: string;
  id?: string;
  originalSource?: string;
  previewUrl: string | null;
  alt: string;
  contentType: "IMAGE" | "VIDEO" | "EXTERNAL_VIDEO" | "MODEL_3D";
  status?: string;
}

export interface FormMetafield {
  key: string;
  id?: string;
  namespace: string;
  metaKey: string;
  type: string;
  value: string;
}

export interface ProductFormState {
  title: string;
  descriptionHtml: string;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED" | "UNLISTED";
  vendor: string;
  productType: string;
  tags: string[];
  handle: string;
  seoTitle: string;
  seoDescription: string;
  collectionIds: string[];
  collectionsDirty: boolean;
  options: FormOption[];
  variants: FormVariant[];
  media: FormMedia[];
  metafields: FormMetafield[];
}

let keySeq = 0;
export const newKey = (prefix = "k") => `${prefix}-${Date.now().toString(36)}-${(keySeq++).toString(36)}`;

export const DEFAULT_OPTION_NAME = "Title";
export const DEFAULT_OPTION_VALUE = "Default Title";

export function emptyVariant(optionValues: FormVariant["optionValues"], base?: Partial<FormVariant>): FormVariant {
  return {
    key: newKey("v"),
    title: optionValues.map((o) => o.name).join(" / "),
    optionValues,
    price: base?.price ?? "0.00",
    compareAtPrice: base?.compareAtPrice ?? "",
    sku: "",
    barcode: "",
    tracked: base?.tracked ?? true,
    weight: base?.weight ?? "",
    weightUnit: base?.weightUnit ?? "KILOGRAMS",
    mediaId: null,
    stock: {},
  };
}

export function emptyProductForm(): ProductFormState {
  return {
    title: "",
    descriptionHtml: "",
    status: "DRAFT",
    vendor: "",
    productType: "",
    tags: [],
    handle: "",
    seoTitle: "",
    seoDescription: "",
    collectionIds: [],
    collectionsDirty: false,
    options: [],
    variants: [emptyVariant([{ optionName: DEFAULT_OPTION_NAME, name: DEFAULT_OPTION_VALUE }])],
    media: [],
    metafields: [],
  };
}

export function isDefaultOnly(options: FormOption[]) {
  return options.length === 0;
}

const variantKey = (ov: { optionName: string; name: string }[]) =>
  ov
    .map((o) => `${o.optionName.toLowerCase()}=${o.name.toLowerCase()}`)
    .sort()
    .join("|");

/**
 * Generates the cartesian product of option values, preserving existing variants
 * (id, price, SKU, …) whose option combination still exists.
 */
export function buildVariantMatrix(options: FormOption[], existing: FormVariant[]): FormVariant[] {
  const usable = options
    .map((o) => ({ name: o.name.trim(), values: o.values.map((v) => v.name.trim()).filter(Boolean) }))
    .filter((o) => o.name && o.values.length > 0);

  const template = existing[0];

  if (usable.length === 0) {
    const ov = [{ optionName: DEFAULT_OPTION_NAME, name: DEFAULT_OPTION_VALUE }];
    const match = existing.find((v) => variantKey(v.optionValues) === variantKey(ov));
    return [match ?? { ...emptyVariant(ov, template), id: existing.length === 1 ? existing[0].id : undefined }];
  }

  let combos: { optionName: string; name: string }[][] = [[]];
  for (const opt of usable) {
    const next: typeof combos = [];
    for (const combo of combos) {
      for (const value of opt.values) next.push([...combo, { optionName: opt.name, name: value }]);
    }
    combos = next;
  }

  const byKey = new Map(existing.map((v) => [variantKey(v.optionValues), v]));
  return combos.map((ov) => {
    const found = byKey.get(variantKey(ov));
    if (found) return { ...found, optionValues: ov, title: ov.map((o) => o.name).join(" / ") };
    return emptyVariant(ov, template);
  });
}

export function detailToForm(p: ProductDetail): ProductFormState {
  const realOptions = p.options.filter(
    (o) => !(o.name === DEFAULT_OPTION_NAME && o.optionValues.length === 1 && o.optionValues[0].name === DEFAULT_OPTION_VALUE),
  );
  return {
    title: p.title,
    descriptionHtml: p.descriptionHtml ?? "",
    status: p.status,
    vendor: p.vendor ?? "",
    productType: p.productType ?? "",
    tags: p.tags ?? [],
    handle: p.handle ?? "",
    seoTitle: p.seo?.title ?? "",
    seoDescription: p.seo?.description ?? "",
    collectionIds: p.collections.nodes.map((c) => c.id),
    collectionsDirty: false,
    options: realOptions
      .sort((a, b) => a.position - b.position)
      .map((o) => ({
        key: newKey("o"),
        id: o.id,
        name: o.name,
        values: o.optionValues.map((v) => ({ id: v.id, name: v.name })),
      })),
    variants: p.variants.nodes
      .sort((a, b) => a.position - b.position)
      .map((v) => ({
        key: newKey("v"),
        id: v.id,
        title: v.title,
        optionValues: v.selectedOptions.map((s) => ({ optionName: s.name, name: s.value })),
        price: v.price ?? "0.00",
        compareAtPrice: v.compareAtPrice ?? "",
        sku: v.sku ?? "",
        barcode: v.barcodes?.nodes?.[0]?.value ?? "",
        tracked: v.inventoryItem?.tracked ?? true,
        weight:
          v.inventoryItem?.measurement?.weight?.value != null ? String(v.inventoryItem.measurement.weight.value) : "",
        weightUnit: v.inventoryItem?.measurement?.weight?.unit ?? "KILOGRAMS",
        mediaId: v.media?.nodes?.[0]?.id ?? null,
        stock: {},
      })),
    media: p.media.nodes.map((m) => ({
      key: newKey("m"),
      id: m.id,
      previewUrl: m.preview?.image?.url ?? null,
      alt: m.alt ?? "",
      contentType: m.mediaContentType,
      status: m.status,
    })),
    metafields: p.metafields.nodes.map((m) => ({
      key: newKey("mf"),
      id: m.id,
      namespace: m.namespace,
      metaKey: m.key,
      type: m.type,
      value: m.value,
    })),
  };
}

/** Converts form state into the JSON body validated by `productFormSchema`. */
export function formToPayload(f: ProductFormState): ProductFormInput {
  return {
    title: f.title,
    descriptionHtml: f.descriptionHtml,
    status: f.status,
    vendor: f.vendor,
    productType: f.productType,
    tags: f.tags,
    handle: f.handle,
    seoTitle: f.seoTitle,
    seoDescription: f.seoDescription,
    collectionIds: f.collectionsDirty ? f.collectionIds : undefined,
    options: f.options.map((o) => ({
      id: o.id,
      name: o.name,
      values: o.values.filter((v) => v.name.trim()).map((v) => ({ id: v.id, name: v.name })),
    })),
    variants: f.variants.map((v) => ({
      id: v.id,
      optionValues: v.optionValues,
      price: v.price || "0",
      compareAtPrice: v.compareAtPrice || null,
      sku: v.sku,
      barcode: v.barcode,
      tracked: v.tracked,
      weight: v.weight === "" ? null : Number(v.weight),
      weightUnit: v.weightUnit,
      mediaId: v.mediaId,
      inventoryQuantities: Object.entries(v.stock)
        .map(([locationId, raw]) => ({ locationId, raw: raw.trim() }))
        .filter((q) => q.raw !== "" && !Number.isNaN(Number(q.raw)))
        .map((q) => ({ locationId: q.locationId, quantity: Math.max(0, Math.trunc(Number(q.raw))) })),
    })),
    media: f.media.map((m) => ({
      id: m.id,
      originalSource: m.id ? undefined : m.originalSource,
      alt: m.alt,
      contentType: m.contentType,
    })),
    metafields: f.metafields.map((m) => ({
      id: m.id,
      namespace: m.namespace,
      key: m.metaKey,
      type: m.type,
      value: m.value,
    })),
  };
}
