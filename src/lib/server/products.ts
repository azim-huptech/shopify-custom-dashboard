import "server-only";

import type { ProductFormData } from "@/lib/validators";
import { DEFAULT_OPTION_NAME, DEFAULT_OPTION_VALUE } from "@/lib/product-form";

/**
 * Maps validated form data to a `ProductSetInput`.
 *
 * productSet treats list fields (variants, options, files, metafields, collections)
 * as the full desired state: entries omitted are removed. That's what makes media
 * deletion and reordering work — the `files` array is sent in display order.
 */
export function toProductSetInput(data: ProductFormData) {
  const options =
    data.options.length > 0
      ? data.options.map((o, i) => ({
          ...(o.id ? { id: o.id } : {}),
          name: o.name,
          position: i + 1,
          values: o.values.map((v) => (v.id ? { id: v.id, name: v.name } : { name: v.name })),
        }))
      : [{ name: DEFAULT_OPTION_NAME, position: 1, values: [{ name: DEFAULT_OPTION_VALUE }] }];

  const variants = data.variants.map((v, i) => ({
    ...(v.id ? { id: v.id } : {}),
    position: i + 1,
    optionValues: data.options.length > 0 ? v.optionValues : [{ optionName: DEFAULT_OPTION_NAME, name: DEFAULT_OPTION_VALUE }],
    price: v.price,
    compareAtPrice: v.compareAtPrice,
    sku: v.sku || null,
    barcodes: v.barcode ? [{ value: v.barcode }] : [],
    inventoryItem: {
      tracked: v.tracked,
      ...(v.weight != null ? { measurement: { weight: { value: v.weight, unit: v.weightUnit } } } : {}),
    },
    ...(v.mediaId ? { file: { id: v.mediaId } } : {}),
    ...(v.inventoryQuantities && v.inventoryQuantities.length > 0
      ? {
          inventoryQuantities: v.inventoryQuantities.map((q) => ({
            locationId: q.locationId,
            name: "available",
            quantity: q.quantity,
          })),
        }
      : {}),
  }));

  const files = data.media.map((m) =>
    m.id
      ? { id: m.id, alt: m.alt || undefined }
      : { originalSource: m.originalSource, alt: m.alt || undefined, contentType: m.contentType },
  );

  return {
    title: data.title,
    descriptionHtml: data.descriptionHtml,
    status: data.status,
    vendor: data.vendor,
    productType: data.productType,
    tags: data.tags,
    ...(data.handle ? { handle: data.handle } : {}),
    seo: { title: data.seoTitle || null, description: data.seoDescription || null },
    ...(data.collectionIds ? { collections: data.collectionIds } : {}),
    productOptions: options,
    variants,
    files,
    metafields: data.metafields.map((m) => ({
      ...(m.id ? { id: m.id } : {}),
      namespace: m.namespace,
      key: m.key,
      type: m.type,
      value: m.value,
    })),
  };
}
