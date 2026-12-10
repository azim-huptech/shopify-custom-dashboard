import { z } from "zod";

/* ------------------------------- Common ------------------------------- */

export const gidSchema = (type: string) =>
  z
    .string()
    .regex(new RegExp(`^gid://shopify/${type}/\\d+`), `Expected a Shopify ${type} ID`);

export const productStatusSchema = z.enum(["ACTIVE", "DRAFT", "ARCHIVED", "UNLISTED"]);
export const weightUnitSchema = z.enum(["GRAMS", "KILOGRAMS", "OUNCES", "POUNDS"]);

const moneyString = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,4})?$/, "Enter a valid amount, e.g. 19.99");

const optionalMoney = z
  .union([moneyString, z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

export const paginationQuerySchema = z.object({
  first: z.coerce.number().int().min(1).max(250).optional(),
  after: z.string().optional(),
  before: z.string().optional(),
  q: z.string().trim().max(500).optional(),
});

/* ------------------------------ Products ------------------------------ */

export const productListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED", "UNLISTED", "ALL"]).optional(),
  vendor: z.string().optional(),
  productType: z.string().optional(),
  tag: z.string().optional(),
  sort: z.enum(["TITLE", "UPDATED_AT", "CREATED_AT", "INVENTORY_TOTAL", "VENDOR", "PRODUCT_TYPE"]).optional(),
  reverse: z.enum(["true", "false"]).optional(),
});

export const productOptionSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Option name is required").max(255),
  values: z
    .array(z.object({ id: z.string().optional(), name: z.string().trim().min(1).max(255) }))
    .min(1, "Each option needs at least one value"),
});

export const productVariantSchema = z.object({
  id: z.string().optional(),
  optionValues: z.array(z.object({ optionName: z.string().min(1), name: z.string().min(1) })).min(1),
  price: moneyString,
  compareAtPrice: optionalMoney,
  sku: z.string().trim().max(255).optional().default(""),
  barcode: z.string().trim().max(255).optional().default(""),
  tracked: z.boolean().default(true),
  weight: z.coerce.number().min(0).nullable().optional(),
  weightUnit: weightUnitSchema.default("KILOGRAMS"),
  mediaId: z.string().nullable().optional(),
  /** Initial stock on create, per location. productSet only applies these when the variant is new. */
  inventoryQuantities: z
    .array(
      z.object({
        locationId: gidSchema("Location"),
        quantity: z.coerce.number().int().min(0).max(1_000_000),
      }),
    )
    .max(20)
    .optional(),
});

export const productMediaSchema = z
  .object({
    id: z.string().optional(),
    originalSource: z.string().url().optional(),
    alt: z.string().max(512).optional().default(""),
    contentType: z.enum(["IMAGE", "VIDEO", "EXTERNAL_VIDEO", "MODEL_3D"]).default("IMAGE"),
  })
  .refine((m) => m.id || m.originalSource, "Media needs an id or a source URL");

export const metafieldSchema = z.object({
  id: z.string().optional(),
  namespace: z.string().trim().min(3, "Namespace must be at least 3 characters").max(255),
  key: z
    .string()
    .trim()
    .min(2, "Key must be at least 2 characters")
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Key may contain letters, numbers, _ and -"),
  type: z.string().trim().min(1).default("single_line_text_field"),
  value: z.string().min(1, "Metafield value is required"),
});

export const productFormSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(255),
    descriptionHtml: z.string().default(""),
    status: productStatusSchema.default("DRAFT"),
    vendor: z.string().trim().max(255).default(""),
    productType: z.string().trim().max(255).default(""),
    tags: z.array(z.string().trim().min(1).max(255)).max(250).default([]),
    handle: z
      .string()
      .trim()
      .max(255)
      .regex(/^[a-z0-9-]*$/, "Handle may only contain lowercase letters, numbers and dashes")
      .default(""),
    seoTitle: z.string().trim().max(70, "SEO title should be 70 characters or fewer").default(""),
    seoDescription: z.string().trim().max(320, "Meta description should be 320 characters or fewer").default(""),
    collectionIds: z.array(z.string()).optional(),
    options: z.array(productOptionSchema).max(3, "Shopify supports up to 3 options"),
    variants: z.array(productVariantSchema).min(1, "At least one variant is required").max(2048),
    media: z.array(productMediaSchema).max(250).default([]),
    metafields: z.array(metafieldSchema).default([]),
  })
  .superRefine((p, ctx) => {
    const names = p.options.map((o) => o.name.toLowerCase());
    if (new Set(names).size !== names.length) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "Option names must be unique" });
    }
    const keys = p.metafields.map((m) => `${m.namespace}.${m.key}`);
    if (new Set(keys).size !== keys.length) {
      ctx.addIssue({ code: "custom", path: ["metafields"], message: "Metafield namespace.key pairs must be unique" });
    }
  });

export type ProductFormInput = z.input<typeof productFormSchema>;
export type ProductFormData = z.output<typeof productFormSchema>;

export const idsBodySchema = z.object({
  ids: z.array(gidSchema("Product")).min(1).max(250),
});

export const duplicateBodySchema = z.object({
  newTitle: z.string().trim().min(1).max(255).optional(),
  newStatus: productStatusSchema.optional(),
});

/* ------------------------------- Uploads ------------------------------ */

export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

export const uploadResourceSchema = z.enum(["IMAGE", "VIDEO", "MODEL_3D", "FILE", "COLLECTION_IMAGE"]);

/* ------------------------------ Inventory ----------------------------- */

export const inventoryListQuerySchema = paginationQuerySchema.extend({
  locationId: gidSchema("Location"),
});

export const quantityNameSchema = z.enum(["available", "on_hand"]);

export const inventorySetBodySchema = z.object({
  locationId: gidSchema("Location"),
  name: quantityNameSchema.default("available"),
  /** Compare-and-swap: when true, `changeFromQuantity` on each row is enforced. */
  items: z
    .array(
      z.object({
        inventoryItemId: gidSchema("InventoryItem"),
        quantity: z.coerce.number().int().min(-1_000_000).max(1_000_000),
        changeFromQuantity: z.coerce.number().int().nullable().optional(),
      }),
    )
    .min(1)
    .max(250),
});

export const inventoryImportRowSchema = z
  .object({
    inventory_item_id: z.string().trim().optional(),
    sku: z.string().trim().optional(),
    quantity: z.coerce.number().int(),
  })
  .refine((r) => r.inventory_item_id || r.sku, "Each row needs inventory_item_id or sku");

export const inventoryImportBodySchema = z.object({
  locationId: gidSchema("Location"),
  name: quantityNameSchema.default("available"),
  rows: z.array(inventoryImportRowSchema).min(1).max(5000),
});

/* ----------------------------- Collections ---------------------------- */

export const RULE_COLUMNS = [
  "TAG",
  "TITLE",
  "TYPE",
  "VENDOR",
  "VARIANT_TITLE",
  "VARIANT_PRICE",
  "VARIANT_COMPARE_AT_PRICE",
  "VARIANT_WEIGHT",
  "VARIANT_INVENTORY",
] as const;

export const RULE_RELATIONS = [
  "EQUALS",
  "NOT_EQUALS",
  "CONTAINS",
  "NOT_CONTAINS",
  "STARTS_WITH",
  "ENDS_WITH",
  "GREATER_THAN",
  "LESS_THAN",
  "IS_SET",
  "IS_NOT_SET",
] as const;

export type RuleColumn = (typeof RULE_COLUMNS)[number];
export type RuleRelation = (typeof RULE_RELATIONS)[number];

/** Which relations each column supports (mirrors Shopify's typed condition enums). */
export const RELATIONS_BY_COLUMN: Record<RuleColumn, RuleRelation[]> = {
  TAG: ["EQUALS", "NOT_EQUALS"],
  TITLE: ["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS", "STARTS_WITH", "ENDS_WITH"],
  TYPE: ["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS", "STARTS_WITH", "ENDS_WITH"],
  VENDOR: ["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS", "STARTS_WITH", "ENDS_WITH"],
  VARIANT_TITLE: ["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS", "STARTS_WITH", "ENDS_WITH"],
  VARIANT_PRICE: ["EQUALS", "NOT_EQUALS", "GREATER_THAN", "LESS_THAN"],
  VARIANT_COMPARE_AT_PRICE: ["EQUALS", "NOT_EQUALS", "GREATER_THAN", "LESS_THAN", "IS_SET", "IS_NOT_SET"],
  VARIANT_WEIGHT: ["EQUALS", "NOT_EQUALS", "GREATER_THAN", "LESS_THAN"],
  VARIANT_INVENTORY: ["EQUALS", "GREATER_THAN", "LESS_THAN"],
};

export const collectionRuleSchema = z
  .object({
    column: z.enum(RULE_COLUMNS),
    relation: z.enum(RULE_RELATIONS),
    condition: z.string().trim().default(""),
  })
  .superRefine((r, ctx) => {
    if (!RELATIONS_BY_COLUMN[r.column].includes(r.relation)) {
      ctx.addIssue({ code: "custom", path: ["relation"], message: `${r.relation} is not valid for ${r.column}` });
    }
    const needsValue = r.relation !== "IS_SET" && r.relation !== "IS_NOT_SET";
    if (needsValue && !r.condition) {
      ctx.addIssue({ code: "custom", path: ["condition"], message: "Condition value is required" });
    }
    const numeric = ["VARIANT_PRICE", "VARIANT_COMPARE_AT_PRICE", "VARIANT_WEIGHT", "VARIANT_INVENTORY"];
    if (needsValue && numeric.includes(r.column) && Number.isNaN(Number.parseFloat(r.condition))) {
      ctx.addIssue({ code: "custom", path: ["condition"], message: "Condition must be a number" });
    }
  });

export type CollectionRule = z.output<typeof collectionRuleSchema>;

export const ruleSetSchema = z.object({
  appliedDisjunctively: z.boolean().default(false),
  rules: z.array(collectionRuleSchema).min(1, "Add at least one condition").max(60),
});

/**
 * Mirrors Shopify's `CollectionSortOrder` enum. `MOST_RELEVANT` is what Shopify
 * returns for many collections; leaving it out made every save of such a
 * collection fail validation.
 */
export const COLLECTION_SORT_ORDERS = [
  "MANUAL",
  "BEST_SELLING",
  "MOST_RELEVANT",
  "ALPHA_ASC",
  "ALPHA_DESC",
  "PRICE_ASC",
  "PRICE_DESC",
  "CREATED",
  "CREATED_DESC",
] as const;
export const collectionSortOrderSchema = z.enum(COLLECTION_SORT_ORDERS);
export type CollectionSortOrder = (typeof COLLECTION_SORT_ORDERS)[number];

export const collectionFormSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(255),
    descriptionHtml: z.string().default(""),
    handle: z
      .string()
      .trim()
      .max(255)
      .regex(/^[a-z0-9-]*$/, "Handle may only contain lowercase letters, numbers and dashes")
      .default(""),
    seoTitle: z.string().trim().max(70).default(""),
    seoDescription: z.string().trim().max(320).default(""),
    image: z
      .object({ src: z.string().url().optional(), altText: z.string().max(512).default("") })
      .nullable()
      .optional(),
    sortOrder: collectionSortOrderSchema.optional(),
    mode: z.enum(["MANUAL", "AUTOMATED"]),
    ruleSet: ruleSetSchema.optional(),
    /** Manual mode on create: initial products. */
    productIds: z.array(gidSchema("Product")).max(250).default([]),
  })
  .superRefine((c, ctx) => {
    if (c.mode === "AUTOMATED" && !c.ruleSet) {
      ctx.addIssue({ code: "custom", path: ["ruleSet"], message: "Automated collections need conditions" });
    }
  });

export type CollectionFormInput = z.input<typeof collectionFormSchema>;
export type CollectionFormData = z.output<typeof collectionFormSchema>;

export const collectionProductsBodySchema = z.object({
  productIds: z.array(gidSchema("Product")).min(1).max(250),
});
