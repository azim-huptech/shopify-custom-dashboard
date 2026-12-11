import "server-only";

/* Helpers to translate the validator payloads into Shopify Admin API inputs. */

type UnknownRecord = Record<string, unknown>;

function toCustomerSelection(sel: unknown): UnknownRecord | undefined {
  if (!sel || typeof sel !== "object") return undefined;
  const s = sel as UnknownRecord;
  if (s.all) return { all: true };
  if (Array.isArray(s.customerIds)) return { customers: { add: s.customerIds } };
  if (Array.isArray(s.segmentIds)) return { customerSegments: { add: s.segmentIds } };
  return undefined;
}

function toMinimumRequirement(min: unknown): UnknownRecord | undefined {
  if (!min || typeof min !== "object") return undefined;
  const m = min as UnknownRecord;
  if (m.none) return undefined;
  if (typeof m.subtotal === "string") return { subtotal: { greaterThanOrEqualToSubtotal: m.subtotal } };
  if (typeof m.quantity === "number")
    return { quantity: { greaterThanOrEqualToQuantity: String(m.quantity) } };
  return undefined;
}

function toItems(items: unknown): UnknownRecord | undefined {
  if (!items || typeof items !== "object") return undefined;
  const i = items as UnknownRecord;
  if (i.all) return { all: true };
  if (Array.isArray(i.collectionIds)) return { collections: { add: i.collectionIds } };
  const productIds = Array.isArray(i.productIds) ? (i.productIds as string[]) : [];
  const productVariantIds = Array.isArray(i.productVariantIds) ? (i.productVariantIds as string[]) : [];
  if (productIds.length || productVariantIds.length) {
    const p: UnknownRecord = {};
    if (productIds.length) p.productsToAdd = productIds;
    if (productVariantIds.length) p.productVariantsToAdd = productVariantIds;
    return { products: p };
  }
  return undefined;
}

function toDiscountValue(value: unknown): UnknownRecord | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as UnknownRecord;
  if (typeof v.percentage === "number") return { percentage: v.percentage };
  if (v.fixedAmount && typeof v.fixedAmount === "object") {
    const fa = v.fixedAmount as UnknownRecord;
    return {
      discountAmount: {
        amount: fa.amount,
        appliesOnEachItem: Boolean(fa.appliesOnEachItem),
      },
    };
  }
  return undefined;
}

function toCustomerGets(gets: unknown): UnknownRecord | undefined {
  if (!gets || typeof gets !== "object") return undefined;
  const g = gets as UnknownRecord;
  const value = toDiscountValue(g.value);
  const items = toItems(g.items);
  if (!value || !items) return undefined;
  const out: UnknownRecord = { value, items };
  if (typeof g.appliesOnOneTimePurchase === "boolean") out.appliesOnOneTimePurchase = g.appliesOnOneTimePurchase;
  if (typeof g.appliesOnSubscription === "boolean") out.appliesOnSubscription = g.appliesOnSubscription;
  return out;
}

function toCustomerBuys(buys: unknown): UnknownRecord | undefined {
  if (!buys || typeof buys !== "object") return undefined;
  const b = buys as UnknownRecord;
  const items = toItems(b.items);
  if (!items) return undefined;
  const v = b.value as UnknownRecord | undefined;
  let value: UnknownRecord | undefined;
  if (v && typeof v.quantity === "number") value = { quantity: String(v.quantity) };
  else if (v && typeof v.amount === "string") value = { amount: v.amount };
  if (!value) return undefined;
  return { value, items };
}

function toDestination(dest: unknown): UnknownRecord | undefined {
  if (!dest || typeof dest !== "object") return undefined;
  const d = dest as UnknownRecord;
  if (d.all) return { all: true };
  if (Array.isArray(d.countryCodes)) {
    return {
      countries: {
        add: d.countryCodes,
        includeRestOfWorld: Boolean(d.includeRestOfWorld),
        restOfWorld: Boolean(d.includeRestOfWorld),
      },
    };
  }
  return undefined;
}

function pickBase(body: UnknownRecord): UnknownRecord {
  const o: UnknownRecord = {};
  if (typeof body.title === "string") o.title = body.title;
  if (typeof body.startsAt === "string") o.startsAt = body.startsAt;
  if (body.endsAt !== undefined) o.endsAt = body.endsAt;
  if (body.combinesWith) o.combinesWith = body.combinesWith;
  return o;
}

function pickCodeFields(body: UnknownRecord): UnknownRecord {
  const o: UnknownRecord = {};
  if (typeof body.code === "string") {
    o.code = body.code;
    o.title = body.title ?? body.code;
  }
  if (typeof body.appliesOncePerCustomer === "boolean") o.appliesOncePerCustomer = body.appliesOncePerCustomer;
  if (body.usageLimit !== undefined) o.usageLimit = body.usageLimit;
  const sel = toCustomerSelection(body.customerSelection);
  if (sel) o.customerSelection = sel;
  return o;
}

export function buildDiscountCodeBasicInput(body: UnknownRecord): UnknownRecord {
  const base = { ...pickBase(body), ...pickCodeFields(body) };
  const gets = toCustomerGets(body.customerGets);
  if (gets) base.customerGets = gets;
  const min = toMinimumRequirement(body.minimumRequirement);
  if (min) base.minimumRequirement = min;
  if (body.recurringCycleLimit) base.recurringCycleLimit = body.recurringCycleLimit;
  return base;
}

export function buildDiscountCodeFreeShippingInput(body: UnknownRecord): UnknownRecord {
  const base = { ...pickBase(body), ...pickCodeFields(body) };
  const min = toMinimumRequirement(body.minimumRequirement);
  if (min) base.minimumRequirement = min;
  const dest = toDestination(body.destination);
  if (dest) base.destination = dest;
  if (body.maximumShippingPrice !== undefined && body.maximumShippingPrice !== null)
    base.maximumShippingPrice = body.maximumShippingPrice;
  if (typeof body.appliesOnOneTimePurchase === "boolean") base.appliesOnOneTimePurchase = body.appliesOnOneTimePurchase;
  if (typeof body.appliesOnSubscription === "boolean") base.appliesOnSubscription = body.appliesOnSubscription;
  if (body.recurringCycleLimit) base.recurringCycleLimit = body.recurringCycleLimit;
  return base;
}

export function buildDiscountCodeBxgyInput(body: UnknownRecord): UnknownRecord {
  const base = { ...pickBase(body), ...pickCodeFields(body) };
  const buys = toCustomerBuys(body.customerBuys);
  if (buys) base.customerBuys = buys;
  const gets = toCustomerGets(body.customerGets);
  if (gets) base.customerGets = gets;
  if (body.usesPerOrderLimit !== undefined)
    base.usesPerOrderLimit = body.usesPerOrderLimit !== null ? String(body.usesPerOrderLimit) : null;
  return base;
}

export function buildDiscountAutomaticBasicInput(body: UnknownRecord): UnknownRecord {
  const base = pickBase(body);
  const gets = toCustomerGets(body.customerGets);
  if (gets) base.customerGets = gets;
  const min = toMinimumRequirement(body.minimumRequirement);
  if (min) base.minimumRequirement = min;
  if (body.recurringCycleLimit) base.recurringCycleLimit = body.recurringCycleLimit;
  return base;
}

export function buildDiscountAutomaticFreeShippingInput(body: UnknownRecord): UnknownRecord {
  const base = pickBase(body);
  const min = toMinimumRequirement(body.minimumRequirement);
  if (min) base.minimumRequirement = min;
  const dest = toDestination(body.destination);
  if (dest) base.destination = dest;
  if (body.maximumShippingPrice !== undefined && body.maximumShippingPrice !== null)
    base.maximumShippingPrice = body.maximumShippingPrice;
  if (typeof body.appliesOnOneTimePurchase === "boolean") base.appliesOnOneTimePurchase = body.appliesOnOneTimePurchase;
  if (typeof body.appliesOnSubscription === "boolean") base.appliesOnSubscription = body.appliesOnSubscription;
  if (body.recurringCycleLimit) base.recurringCycleLimit = body.recurringCycleLimit;
  return base;
}

export function buildDiscountAutomaticBxgyInput(body: UnknownRecord): UnknownRecord {
  const base = pickBase(body);
  const buys = toCustomerBuys(body.customerBuys);
  if (buys) base.customerBuys = buys;
  const gets = toCustomerGets(body.customerGets);
  if (gets) base.customerGets = gets;
  if (body.usesPerOrderLimit !== undefined)
    base.usesPerOrderLimit = body.usesPerOrderLimit !== null ? String(body.usesPerOrderLimit) : null;
  return base;
}

export function isCodeDiscountGid(id: string): boolean {
  return /^gid:\/\/shopify\/DiscountCodeNode\//.test(id);
}

export function isAutomaticDiscountGid(id: string): boolean {
  return /^gid:\/\/shopify\/DiscountAutomaticNode\//.test(id);
}
