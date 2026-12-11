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

/* -------------------------------- Orders ------------------------------- */

const ORDER_SORT_KEYS = [
  "CREATED_AT",
  "CUSTOMER_NAME",
  "FINANCIAL_STATUS",
  "FULFILLMENT_STATUS",
  "ORDER_NUMBER",
  "PROCESSED_AT",
  "TOTAL_PRICE",
  "UPDATED_AT",
] as const;

export const orderFinancialStatusSchema = z.enum([
  "AUTHORIZED",
  "PAID",
  "PARTIALLY_PAID",
  "PARTIALLY_REFUNDED",
  "PENDING",
  "REFUNDED",
  "VOIDED",
  "EXPIRED",
]);

export const orderFulfillmentStatusSchema = z.enum([
  "FULFILLED",
  "IN_PROGRESS",
  "ON_HOLD",
  "OPEN",
  "PARTIALLY_FULFILLED",
  "PENDING_FULFILLMENT",
  "RESTOCKED",
  "SCHEDULED",
  "UNFULFILLED",
  "REQUEST_DECLINED",
]);

export const orderStatusFilterSchema = z.enum(["OPEN", "CLOSED", "CANCELLED", "ANY"]);

export const orderListQuerySchema = paginationQuerySchema.extend({
  status: orderStatusFilterSchema.optional(),
  financialStatus: orderFinancialStatusSchema.optional(),
  fulfillmentStatus: orderFulfillmentStatusSchema.optional(),
  customerId: z.string().optional(),
  createdAtMin: z.string().optional(),
  createdAtMax: z.string().optional(),
  sort: z.enum(ORDER_SORT_KEYS).optional(),
  reverse: z.enum(["true", "false"]).optional(),
});

export const orderUpdateBodySchema = z.object({
  note: z.string().max(10_000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(255)).max(250).optional(),
  email: z.string().email().nullable().optional(),
  phone: z.string().max(30).nullable().optional(),
});

export const orderCancelBodySchema = z.object({
  reason: z.enum(["CUSTOMER", "DECLINED", "FRAUD", "INVENTORY", "OTHER", "STAFF"]).default("OTHER"),
  refund: z.boolean().default(true),
  restock: z.boolean().default(true),
  notifyCustomer: z.boolean().default(false),
  staffNote: z.string().max(1000).optional(),
});

export const orderCloseBodySchema = z.object({}).default({});

export const orderCaptureBodySchema = z.object({
  amount: z.string().regex(/^\d+(\.\d{1,4})?$/, "Enter a valid amount, e.g. 19.99"),
  currency: z.string().length(3).optional(),
  parentTransactionId: gidSchema("OrderTransaction").optional(),
  finalCapture: z.boolean().optional(),
});

export const refundLineItemSchema = z.object({
  lineItemId: gidSchema("LineItem"),
  quantity: z.coerce.number().int().min(1).max(1_000_000),
  restockType: z.enum(["NO_RESTOCK", "CANCEL", "RETURN", "LEGACY_RESTOCK"]).default("NO_RESTOCK"),
  locationId: gidSchema("Location").optional(),
});

export const refundCreateBodySchema = z.object({
  note: z.string().max(1000).optional(),
  notify: z.boolean().default(false),
  refundLineItems: z.array(refundLineItemSchema).default([]),
  shipping: z
    .object({
      amount: z.string().regex(/^\d+(\.\d{1,4})?$/).optional(),
      fullRefund: z.boolean().optional(),
    })
    .optional(),
  transactions: z
    .array(
      z.object({
        parentTransactionId: gidSchema("OrderTransaction"),
        amount: z.string().regex(/^\d+(\.\d{1,4})?$/),
        gateway: z.string().optional(),
        kind: z.enum(["REFUND", "SUGGESTED_REFUND"]).default("REFUND"),
      }),
    )
    .default([]),
});

export const fulfillmentCreateBodySchema = z.object({
  notifyCustomer: z.boolean().default(true),
  trackingInfo: z
    .object({
      company: z.string().max(255).optional(),
      number: z.string().max(255).optional(),
      url: z.string().url().optional(),
    })
    .optional(),
  lineItemsByFulfillmentOrder: z
    .array(
      z.object({
        fulfillmentOrderId: gidSchema("FulfillmentOrder"),
        fulfillmentOrderLineItems: z
          .array(
            z.object({
              id: gidSchema("FulfillmentOrderLineItem"),
              quantity: z.coerce.number().int().min(1),
            }),
          )
          .optional(),
      }),
    )
    .min(1, "Pick at least one fulfillment order to fulfill"),
});

export const fulfillmentTrackingBodySchema = z.object({
  notifyCustomer: z.boolean().default(false),
  trackingInfo: z.object({
    company: z.string().max(255).optional(),
    numbers: z.array(z.string().min(1).max(255)).max(50).optional(),
    urls: z.array(z.string().url()).max(50).optional(),
  }),
});

/* ------------------------------ Customers ----------------------------- */

const CUSTOMER_SORT_KEYS = [
  "CREATED_AT",
  "UPDATED_AT",
  "NAME",
  "LOCATION",
  "ORDERS_COUNT",
  "LAST_ORDER_DATE",
  "TOTAL_SPENT",
] as const;

export const customerMarketingStateSchema = z.enum([
  "NOT_SUBSCRIBED",
  "PENDING",
  "SUBSCRIBED",
  "UNSUBSCRIBED",
  "REDACTED",
  "INVALID",
]);

export const emailOptInLevelSchema = z.enum(["SINGLE_OPT_IN", "CONFIRMED_OPT_IN", "UNKNOWN"]);
export const smsOptInLevelSchema = z.enum(["SINGLE_OPT_IN", "CONFIRMED_OPT_IN", "UNKNOWN"]);

export const customerListQuerySchema = paginationQuerySchema.extend({
  tag: z.string().optional(),
  emailMarketingState: customerMarketingStateSchema.optional(),
  smsMarketingState: customerMarketingStateSchema.optional(),
  hasOrders: z.enum(["true", "false"]).optional(),
  totalSpentMin: z.string().optional(),
  totalSpentMax: z.string().optional(),
  sort: z.enum(CUSTOMER_SORT_KEYS).optional(),
  reverse: z.enum(["true", "false"]).optional(),
});

export const mailingAddressSchema = z.object({
  firstName: z.string().trim().max(255).nullable().optional(),
  lastName: z.string().trim().max(255).nullable().optional(),
  company: z.string().trim().max(255).nullable().optional(),
  address1: z.string().trim().max(255).nullable().optional(),
  address2: z.string().trim().max(255).nullable().optional(),
  city: z.string().trim().max(255).nullable().optional(),
  province: z.string().trim().max(255).nullable().optional(),
  provinceCode: z.string().trim().max(10).nullable().optional(),
  zip: z.string().trim().max(32).nullable().optional(),
  country: z.string().trim().max(255).nullable().optional(),
  countryCode: z.string().trim().length(2).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
});

export const customerCreateBodySchema = z
  .object({
    firstName: z.string().trim().max(255).optional(),
    lastName: z.string().trim().max(255).optional(),
    email: z.string().email().optional(),
    phone: z.string().trim().max(30).optional(),
    note: z.string().max(10_000).optional(),
    tags: z.array(z.string().trim().min(1).max(255)).max(250).optional(),
    locale: z.string().max(10).optional(),
    taxExempt: z.boolean().optional(),
    addresses: z.array(mailingAddressSchema).max(50).optional(),
  })
  .refine(
    (c) => c.email || c.phone || c.firstName || c.lastName,
    "At least one of email, phone, or a name is required",
  );

export const customerUpdateBodySchema = z.object({
  firstName: z.string().trim().max(255).nullable().optional(),
  lastName: z.string().trim().max(255).nullable().optional(),
  email: z.string().email().nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  note: z.string().max(10_000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(255)).max(250).optional(),
  locale: z.string().max(10).nullable().optional(),
  taxExempt: z.boolean().optional(),
});

export const customerEmailConsentBodySchema = z.object({
  marketingState: customerMarketingStateSchema,
  marketingOptInLevel: emailOptInLevelSchema.optional(),
  consentUpdatedAt: z.string().optional(),
});

export const customerSmsConsentBodySchema = z.object({
  marketingState: customerMarketingStateSchema,
  marketingOptInLevel: smsOptInLevelSchema.optional(),
  consentUpdatedAt: z.string().optional(),
});

export const customerAddressBodySchema = mailingAddressSchema;

export const customerOrdersQuerySchema = z.object({
  first: z.coerce.number().int().min(1).max(50).optional(),
  after: z.string().optional(),
});

/* ------------------------------- Discounts ---------------------------- */

const DISCOUNT_SORT_KEYS = ["CREATED_AT", "UPDATED_AT", "STARTS_AT", "ENDS_AT", "TITLE", "ID"] as const;

export const discountStatusFilterSchema = z.enum(["ACTIVE", "EXPIRED", "SCHEDULED"]);
export const discountMethodFilterSchema = z.enum(["CODE", "AUTOMATIC"]);
export const discountTypeFilterSchema = z.enum([
  "BASIC",
  "BXGY",
  "FREE_SHIPPING",
  "APP",
]);

export const discountListQuerySchema = paginationQuerySchema.extend({
  status: discountStatusFilterSchema.optional(),
  method: discountMethodFilterSchema.optional(),
  type: discountTypeFilterSchema.optional(),
  sort: z.enum(DISCOUNT_SORT_KEYS).optional(),
  reverse: z.enum(["true", "false"]).optional(),
});

const discountNumericId = (prefix: "DiscountCodeNode" | "DiscountAutomaticNode" | "DiscountNode") =>
  z.string().regex(
    new RegExp(`^gid://shopify/${prefix}/\\d+`),
    `Expected a Shopify ${prefix} GID`,
  );

export const discountGidSchema = z
  .string()
  .regex(
    /^gid:\/\/shopify\/(DiscountNode|DiscountCodeNode|DiscountAutomaticNode)\/\d+/,
    "Expected a Shopify Discount GID",
  );

const isoDatetime = z.string().datetime({ offset: true });
const optionalIsoDatetime = z.union([isoDatetime, z.literal(""), z.null()]).optional().transform((v) => (v ? v : null));

const moneyDecimal = z.string().regex(/^\d+(\.\d{1,4})?$/, "Enter a valid amount, e.g. 19.99");
const percentage = z.coerce.number().min(0).max(1);

export const combinesWithSchema = z.object({
  orderDiscounts: z.boolean().default(false),
  productDiscounts: z.boolean().default(false),
  shippingDiscounts: z.boolean().default(false),
});

const customerAllSchema = z.object({
  all: z.literal(true),
});
const customerIdsSchema = z.object({
  customerIds: z.array(z.string().min(1)).min(1).max(250),
});
const customerSegmentsSchema = z.object({
  segmentIds: z.array(z.string().min(1)).min(1).max(250),
});
export const customerSelectionSchema = z
  .union([customerAllSchema, customerIdsSchema, customerSegmentsSchema])
  .default({ all: true });

const minSubtotalSchema = z.object({ subtotal: moneyDecimal });
const minQuantitySchema = z.object({ quantity: z.coerce.number().int().min(1) });
export const minimumRequirementSchema = z
  .union([minSubtotalSchema, minQuantitySchema, z.object({ none: z.literal(true) })])
  .default({ none: true });

const itemsAllSchema = z.object({ all: z.literal(true) });
const itemsProductsSchema = z.object({
  productIds: z.array(z.string()).optional().default([]),
  productVariantIds: z.array(z.string()).optional().default([]),
});
const itemsCollectionsSchema = z.object({
  collectionIds: z.array(z.string()).min(1),
});
export const discountItemsSchema = z.union([itemsAllSchema, itemsProductsSchema, itemsCollectionsSchema]);

const valuePercentageSchema = z.object({ percentage });
const valueFixedAmountSchema = z.object({
  fixedAmount: z.object({
    amount: moneyDecimal,
    appliesOnEachItem: z.boolean().default(false),
  }),
});
export const discountValueSchema = z.union([valuePercentageSchema, valueFixedAmountSchema]);

const customerGetsSchema = z.object({
  value: discountValueSchema,
  items: discountItemsSchema,
  appliesOnOneTimePurchase: z.boolean().optional(),
  appliesOnSubscription: z.boolean().optional(),
});

const customerBuysValueSchema = z.union([
  z.object({ quantity: z.coerce.number().int().min(1) }),
  z.object({ amount: moneyDecimal }),
]);
const customerBuysSchema = z.object({
  value: customerBuysValueSchema,
  items: discountItemsSchema,
});

const destinationAllSchema = z.object({ all: z.literal(true) });
const destinationCountriesSchema = z.object({
  countryCodes: z.array(z.string().length(2)).min(1),
  includeRestOfWorld: z.boolean().default(false),
});
export const destinationSelectionSchema = z.union([destinationAllSchema, destinationCountriesSchema]);

const baseCreateFields = {
  title: z.string().trim().min(1).max(255),
  startsAt: isoDatetime,
  endsAt: optionalIsoDatetime,
  combinesWith: combinesWithSchema.optional(),
};

const codeFields = {
  code: z.string().trim().min(1).max(255),
  appliesOncePerCustomer: z.boolean().optional(),
  usageLimit: z.coerce.number().int().min(1).nullable().optional(),
  customerSelection: customerSelectionSchema.optional(),
};

export const discountCodeBasicCreateSchema = z.object({
  ...baseCreateFields,
  ...codeFields,
  customerGets: customerGetsSchema,
  minimumRequirement: minimumRequirementSchema.optional(),
  recurringCycleLimit: z.coerce.number().int().min(1).optional(),
});

export const discountCodeBasicUpdateSchema = discountCodeBasicCreateSchema.partial().extend({
  id: z.string().min(1),
});

export const discountCodeFreeShippingCreateSchema = z.object({
  ...baseCreateFields,
  ...codeFields,
  minimumRequirement: minimumRequirementSchema.optional(),
  destination: destinationSelectionSchema.optional(),
  maximumShippingPrice: moneyDecimal.nullable().optional(),
  appliesOnSubscription: z.boolean().optional(),
  appliesOnOneTimePurchase: z.boolean().optional(),
  recurringCycleLimit: z.coerce.number().int().min(1).optional(),
});

export const discountCodeFreeShippingUpdateSchema = discountCodeFreeShippingCreateSchema.partial().extend({
  id: z.string().min(1),
});

export const discountCodeBxgyCreateSchema = z.object({
  ...baseCreateFields,
  ...codeFields,
  customerBuys: customerBuysSchema,
  customerGets: customerGetsSchema,
  usesPerOrderLimit: z.coerce.number().int().min(1).nullable().optional(),
});

export const discountCodeBxgyUpdateSchema = discountCodeBxgyCreateSchema.partial().extend({
  id: z.string().min(1),
});

export const discountAutomaticBasicCreateSchema = z.object({
  ...baseCreateFields,
  customerGets: customerGetsSchema,
  minimumRequirement: minimumRequirementSchema.optional(),
  recurringCycleLimit: z.coerce.number().int().min(1).optional(),
});

export const discountAutomaticBasicUpdateSchema = discountAutomaticBasicCreateSchema.partial().extend({
  id: z.string().min(1),
});

export const discountAutomaticFreeShippingCreateSchema = z.object({
  ...baseCreateFields,
  minimumRequirement: minimumRequirementSchema.optional(),
  destination: destinationSelectionSchema.optional(),
  maximumShippingPrice: moneyDecimal.nullable().optional(),
  appliesOnSubscription: z.boolean().optional(),
  appliesOnOneTimePurchase: z.boolean().optional(),
  recurringCycleLimit: z.coerce.number().int().min(1).optional(),
});

export const discountAutomaticFreeShippingUpdateSchema = discountAutomaticFreeShippingCreateSchema.partial().extend({
  id: z.string().min(1),
});

export const discountAutomaticBxgyCreateSchema = z.object({
  ...baseCreateFields,
  customerBuys: customerBuysSchema,
  customerGets: customerGetsSchema,
  usesPerOrderLimit: z.coerce.number().int().min(1).nullable().optional(),
});

export const discountAutomaticBxgyUpdateSchema = discountAutomaticBxgyCreateSchema.partial().extend({
  id: z.string().min(1),
});

export const discountBulkActionSchema = z.object({
  action: z.enum(["activate", "deactivate", "delete"]),
  ids: z.array(discountGidSchema).min(1).max(100),
});

export const discountIdBodySchema = z.object({ id: discountGidSchema });
