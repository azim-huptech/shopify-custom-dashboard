/* Shared types used by API routes and client components. */

export interface PageInfo {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string | null;
  endCursor: string | null;
}

export interface Connection<T> {
  pageInfo: PageInfo;
  nodes: T[];
}

export type ProductStatus = "ACTIVE" | "DRAFT" | "ARCHIVED" | "UNLISTED";

export interface PreviewImage {
  preview?: { image?: { url: string; altText?: string | null } | null } | null;
}

export interface ProductListItem {
  id: string;
  title: string;
  handle: string;
  status: ProductStatus;
  vendor: string;
  productType: string;
  tags: string[];
  totalInventory: number;
  tracksInventory: boolean;
  updatedAt: string;
  variantsCount: { count: number } | null;
  featuredMedia: PreviewImage | null;
}

export interface ProductDetail {
  id: string;
  title: string;
  handle: string;
  descriptionHtml: string;
  status: ProductStatus;
  vendor: string;
  productType: string;
  tags: string[];
  seo: { title: string | null; description: string | null };
  collections: { nodes: { id: string; title: string }[] };
  options: { id: string; name: string; position: number; optionValues: { id: string; name: string }[] }[];
  media: {
    nodes: {
      id: string;
      alt: string | null;
      mediaContentType: "IMAGE" | "VIDEO" | "EXTERNAL_VIDEO" | "MODEL_3D";
      status: string;
      preview: { image: { url: string; altText: string | null } | null } | null;
    }[];
  };
  variants: {
    nodes: {
      id: string;
      title: string;
      sku: string | null;
      price: string;
      compareAtPrice: string | null;
      position: number;
      barcodes: { nodes: { value: string; type: string | null }[] };
      selectedOptions: { name: string; value: string }[];
      media: { nodes: { id: string }[] };
      inventoryItem: {
        id: string;
        tracked: boolean;
        measurement: { weight: { value: number; unit: WeightUnit } | null };
      };
    }[];
  };
  metafields: { nodes: { id: string; namespace: string; key: string; type: string; value: string }[] };
}

export type WeightUnit = "GRAMS" | "KILOGRAMS" | "OUNCES" | "POUNDS";

export interface FilterOptions {
  vendors: string[];
  productTypes: string[];
  tags: string[];
}

export interface Location {
  id: string;
  name: string;
  isActive: boolean;
  address?: { city: string | null; countryCode: string | null } | null;
}

export interface InventoryRow {
  variantId: string;
  inventoryItemId: string;
  productId: string;
  productTitle: string;
  variantTitle: string;
  /** 1-based position of the variant within its product. */
  position: number;
  price: string | null;
  selectedOptions: { name: string; value: string }[];
  /** Number of variants the product has in total (may span pages). */
  productVariantsCount: number;
  sku: string | null;
  /** The variant's own image, falling back to the product's featured image. */
  imageUrl: string | null;
  /** True when `imageUrl` is the variant's own image rather than the product fallback. */
  hasVariantImage: boolean;
  productImageUrl: string | null;
  tracked: boolean;
  stocked: boolean;
  incoming: number;
  committed: number;
  available: number;
  onHand: number;
}

export interface CollectionListItem {
  id: string;
  title: string;
  handle: string;
  updatedAt: string;
  imageUrl: string | null;
  productsCount: number;
  type: "MANUAL" | "AUTOMATED";
}

export interface CollectionProduct {
  id: string;
  title: string;
  status: ProductStatus;
  imageUrl: string | null;
}

export interface DashboardData {
  shop: { name: string; currencyCode: string; myshopifyDomain: string };
  products: { total: number; active: number; draft: number; archived: number };
  collections: number;
  locations: { count: number; list: { id: string; name: string; isActive: boolean }[] };
  lowStock: {
    variantId: string;
    title: string;
    sku: string | null;
    quantity: number;
    productId: string;
    productTitle: string;
    productStatus: ProductStatus;
  }[];
  lowStockThreshold: number;
}

export interface ApiErrorBody {
  error: string;
  userErrors?: { field?: string[] | null; message: string }[];
  issues?: { path: string; message: string }[];
}

/* -------------------------------- Orders -------------------------------- */

export type OrderFinancialStatus =
  | "AUTHORIZED"
  | "PAID"
  | "PARTIALLY_PAID"
  | "PARTIALLY_REFUNDED"
  | "PENDING"
  | "REFUNDED"
  | "VOIDED"
  | "EXPIRED";

export type OrderFulfillmentStatus =
  | "FULFILLED"
  | "IN_PROGRESS"
  | "ON_HOLD"
  | "OPEN"
  | "PARTIALLY_FULFILLED"
  | "PENDING_FULFILLMENT"
  | "RESTOCKED"
  | "SCHEDULED"
  | "UNFULFILLED"
  | "REQUEST_DECLINED";

export interface MoneyBag {
  shopMoney: { amount: string; currencyCode: string };
}

export interface OrderListItem {
  id: string;
  name: string;
  createdAt: string;
  processedAt: string | null;
  updatedAt: string;
  closed: boolean;
  closedAt: string | null;
  cancelledAt: string | null;
  displayFinancialStatus: OrderFinancialStatus | null;
  displayFulfillmentStatus: OrderFulfillmentStatus | null;
  tags: string[];
  currentSubtotalLineItemsQuantity: number;
  customer: { id: string; displayName: string | null; email: string | null } | null;
  totalPriceSet: MoneyBag;
  currentTotalPriceSet: MoneyBag;
}

export interface OrderAddress {
  name: string | null;
  address1: string | null;
  address2: string | null;
  city: string | null;
  province: string | null;
  provinceCode: string | null;
  zip: string | null;
  country: string | null;
  countryCodeV2: string | null;
  phone: string | null;
}

export interface OrderLineItem {
  id: string;
  title: string;
  quantity: number;
  currentQuantity: number;
  refundableQuantity: number;
  unfulfilledQuantity: number;
  sku: string | null;
  variantTitle: string | null;
  vendor: string | null;
  requiresShipping: boolean;
  taxable: boolean;
  originalUnitPriceSet: MoneyBag;
  discountedUnitPriceSet: MoneyBag;
  originalTotalSet: MoneyBag;
  variant: { id: string; inventoryItem: { id: string } | null } | null;
  product: { id: string } | null;
  image: { url: string; altText: string | null } | null;
}

export interface OrderFulfillmentLineItem {
  id: string;
  quantity: number;
  lineItem: { id: string; title: string; sku: string | null };
}

export interface OrderFulfillment {
  id: string;
  name: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  deliveredAt: string | null;
  estimatedDeliveryAt: string | null;
  inTransitAt: string | null;
  trackingInfo: { company: string | null; number: string | null; url: string | null }[];
  fulfillmentLineItems: { nodes: OrderFulfillmentLineItem[] };
}

export interface OrderTransaction {
  id: string;
  kind: string;
  status: string;
  createdAt: string;
  gateway: string | null;
  errorCode: string | null;
  amountSet: MoneyBag;
  parentTransaction: { id: string } | null;
}

export interface OrderRefund {
  id: string;
  createdAt: string;
  note: string | null;
  totalRefundedSet: MoneyBag;
  refundLineItems: {
    nodes: {
      quantity: number;
      restockType: string;
      lineItem: { id: string; title: string };
    }[];
  };
}

export interface OrderEvent {
  id: string;
  message: string;
  createdAt: string;
}

export interface OrderDetail {
  id: string;
  name: string;
  note: string | null;
  tags: string[];
  email: string | null;
  phone: string | null;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  closed: boolean;
  closedAt: string | null;
  confirmed: boolean;
  displayFinancialStatus: OrderFinancialStatus | null;
  displayFulfillmentStatus: OrderFulfillmentStatus | null;
  currencyCode: string;
  totalPriceSet: MoneyBag;
  subtotalPriceSet: MoneyBag;
  totalShippingPriceSet: MoneyBag;
  totalTaxSet: MoneyBag;
  totalRefundedSet: MoneyBag;
  totalOutstandingSet: MoneyBag;
  currentTotalPriceSet: MoneyBag;
  currentSubtotalPriceSet: MoneyBag;
  customer: {
    id: string;
    displayName: string | null;
    email: string | null;
    phone: string | null;
    numberOfOrders: string | number | null;
  } | null;
  shippingAddress: OrderAddress | null;
  billingAddress: OrderAddress | null;
  shippingLines: {
    nodes: {
      id: string;
      title: string | null;
      code: string | null;
      source: string | null;
      originalPriceSet: MoneyBag;
    }[];
  };
  lineItems: { nodes: OrderLineItem[] };
  fulfillments: OrderFulfillment[];
  transactions: OrderTransaction[];
  refunds: OrderRefund[];
  events: { nodes: OrderEvent[] };
}

export interface FulfillmentOrderLineItem {
  id: string;
  remainingQuantity: number;
  totalQuantity: number;
  lineItem: {
    id: string;
    title: string;
    sku: string | null;
    image: { url: string; altText: string | null } | null;
  };
}

export interface FulfillmentOrder {
  id: string;
  status: string;
  requestStatus: string;
  assignedLocation: { location: { id: string; name: string } | null } | null;
  lineItems: { nodes: FulfillmentOrderLineItem[] };
}

/* ------------------------------ Customers ------------------------------ */

export type CustomerState = "DISABLED" | "INVITED" | "ENABLED" | "DECLINED";

export type CustomerMarketingState =
  | "NOT_SUBSCRIBED"
  | "PENDING"
  | "SUBSCRIBED"
  | "UNSUBSCRIBED"
  | "REDACTED"
  | "INVALID";

export type EmailMarketingOptInLevel =
  | "SINGLE_OPT_IN"
  | "CONFIRMED_OPT_IN"
  | "UNKNOWN";

export type SmsMarketingOptInLevel =
  | "SINGLE_OPT_IN"
  | "CONFIRMED_OPT_IN"
  | "UNKNOWN";

export type SmsConsentCollectedFrom = "OTHER" | "SHOPIFY";

export interface MoneyV2 {
  amount: string;
  currencyCode: string;
}

export interface CustomerAddress {
  id: string;
  firstName: string | null;
  lastName: string | null;
  name: string | null;
  company: string | null;
  address1: string | null;
  address2: string | null;
  city: string | null;
  province: string | null;
  provinceCode: string | null;
  zip: string | null;
  country: string | null;
  countryCodeV2: string | null;
  phone: string | null;
}

export interface CustomerEmailMarketingConsent {
  marketingState: CustomerMarketingState;
  marketingOptInLevel: EmailMarketingOptInLevel | null;
  consentUpdatedAt: string | null;
}

export interface CustomerSmsMarketingConsent {
  marketingState: CustomerMarketingState;
  marketingOptInLevel: SmsMarketingOptInLevel | null;
  consentUpdatedAt: string | null;
  consentCollectedFrom?: SmsConsentCollectedFrom | null;
}

export interface CustomerListItem {
  id: string;
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  state: CustomerState;
  tags: string[];
  numberOfOrders: string;
  createdAt: string;
  updatedAt: string;
  amountSpent: MoneyV2;
  emailMarketingConsent: CustomerEmailMarketingConsent | null;
  smsMarketingConsent: CustomerSmsMarketingConsent | null;
  defaultAddress: {
    city: string | null;
    province: string | null;
    provinceCode: string | null;
    country: string | null;
    countryCodeV2: string | null;
  } | null;
}

export interface CustomerDetail {
  id: string;
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  note: string | null;
  tags: string[];
  state: CustomerState;
  locale: string | null;
  verifiedEmail: boolean;
  taxExempt: boolean;
  createdAt: string;
  updatedAt: string;
  numberOfOrders: string;
  amountSpent: MoneyV2;
  emailMarketingConsent: CustomerEmailMarketingConsent | null;
  smsMarketingConsent: CustomerSmsMarketingConsent | null;
  defaultAddress: CustomerAddress | null;
  addresses: CustomerAddress[];
}

export interface CustomerOrderListItem {
  id: string;
  name: string;
  createdAt: string;
  displayFinancialStatus: OrderFinancialStatus | null;
  displayFulfillmentStatus: OrderFulfillmentStatus | null;
  currentSubtotalLineItemsQuantity: number;
  currentTotalPriceSet: MoneyBag;
}

/* ------------------------------- Discounts ---------------------------- */

export type DiscountStatus = "ACTIVE" | "EXPIRED" | "SCHEDULED";
export type DiscountClass = "PRODUCT" | "ORDER" | "SHIPPING";
export type DiscountTypename =
  | "DiscountCodeBasic"
  | "DiscountCodeBxgy"
  | "DiscountCodeFreeShipping"
  | "DiscountCodeApp"
  | "DiscountAutomaticBasic"
  | "DiscountAutomaticBxgy"
  | "DiscountAutomaticFreeShipping"
  | "DiscountAutomaticApp";

export interface DiscountListItem {
  id: string;
  codeDiscount?: {
    __typename: DiscountTypename;
    title: string;
    codes?: { nodes: { code: string }[] };
    summary?: string | null;
    status: DiscountStatus;
    startsAt: string;
    endsAt: string | null;
    usageLimit?: number | null;
    asyncUsageCount?: number;
    discountClass?: DiscountClass;
  } | null;
}

export interface DiscountMinimumRequirement {
  __typename: "DiscountMinimumSubtotal" | "DiscountMinimumQuantity";
  greaterThanOrEqualToSubtotal?: MoneyV2;
  greaterThanOrEqualToQuantity?: string;
}

export interface DiscountCombinesWith {
  orderDiscounts: boolean;
  productDiscounts: boolean;
  shippingDiscounts: boolean;
}

export interface DiscountCustomerAll {
  __typename: "DiscountCustomerAll";
  allCustomers: boolean;
}
export interface DiscountCustomers {
  __typename: "DiscountCustomers";
  customers: { id: string; displayName: string }[];
}
export interface DiscountCustomerSegments {
  __typename: "DiscountCustomerSegments";
  segments: { id: string; name: string }[];
}
export type DiscountCustomerSelection =
  | DiscountCustomerAll
  | DiscountCustomers
  | DiscountCustomerSegments;

export interface DiscountPercentageValue {
  __typename: "DiscountPercentage";
  percentage: number;
}
export interface DiscountAmountValue {
  __typename: "DiscountAmount";
  amount: MoneyV2;
  appliesOnEachItem: boolean;
}
export interface DiscountOnQuantityValue {
  __typename: "DiscountOnQuantity";
  quantity: { quantity: string };
  effect: DiscountPercentageValue | DiscountAmountValue;
}
export type DiscountCustomerGetsValue =
  | DiscountPercentageValue
  | DiscountAmountValue
  | DiscountOnQuantityValue;

export interface DiscountProductsItems {
  __typename: "DiscountProducts";
  products: { nodes: { id: string; title: string }[] };
  productVariants: { nodes: { id: string; title: string; product: { title: string } }[] };
}
export interface DiscountCollectionsItems {
  __typename: "DiscountCollections";
  collections: { nodes: { id: string; title: string }[] };
}
export interface DiscountAllItems {
  __typename: "AllDiscountItems";
  allItems: boolean;
}
export type DiscountItems =
  | DiscountProductsItems
  | DiscountCollectionsItems
  | DiscountAllItems;

export interface DiscountCustomerGets {
  value: DiscountCustomerGetsValue;
  items: DiscountItems;
  appliesOnOneTimePurchase?: boolean;
  appliesOnSubscription?: boolean;
}

export interface DiscountCustomerBuys {
  value:
    | { __typename: "DiscountQuantity"; quantity: string }
    | { __typename: "DiscountPurchaseAmount"; amount: string };
  items: DiscountItems;
}

export interface BaseDiscountFields {
  title: string;
  status: DiscountStatus;
  startsAt: string;
  endsAt: string | null;
  usageLimit?: number | null;
  appliesOncePerCustomer?: boolean;
  asyncUsageCount?: number;
  combinesWith: DiscountCombinesWith;
  createdAt: string;
  updatedAt?: string;
  discountClass: DiscountClass;
  summary?: string | null;
}

export interface DiscountCodeBasicDetail extends BaseDiscountFields {
  __typename: "DiscountCodeBasic";
  codes: { nodes: { id: string; code: string }[] };
  customerSelection: DiscountCustomerSelection;
  customerGets: DiscountCustomerGets;
  minimumRequirement: DiscountMinimumRequirement | null;
  shortSummary?: string | null;
}

export interface DiscountCodeFreeShippingDetail extends BaseDiscountFields {
  __typename: "DiscountCodeFreeShipping";
  codes: { nodes: { id: string; code: string }[] };
  customerSelection: DiscountCustomerSelection;
  destinationSelection:
    | { __typename: "DiscountCountryAll"; allCountries: boolean }
    | { __typename: "DiscountCountries"; countries: string[]; includeRestOfWorld: boolean };
  minimumRequirement: DiscountMinimumRequirement | null;
  maximumShippingPrice?: MoneyV2 | null;
}

export interface DiscountCodeBxgyDetail extends BaseDiscountFields {
  __typename: "DiscountCodeBxgy";
  codes: { nodes: { id: string; code: string }[] };
  customerSelection: DiscountCustomerSelection;
  customerBuys: DiscountCustomerBuys;
  customerGets: DiscountCustomerGets;
  usesPerOrderLimit?: number | null;
}

export interface DiscountAutomaticBasicDetail extends BaseDiscountFields {
  __typename: "DiscountAutomaticBasic";
  customerGets: DiscountCustomerGets;
  minimumRequirement: DiscountMinimumRequirement | null;
}

export interface DiscountAutomaticFreeShippingDetail extends BaseDiscountFields {
  __typename: "DiscountAutomaticFreeShipping";
  destinationSelection:
    | { __typename: "DiscountCountryAll"; allCountries: boolean }
    | { __typename: "DiscountCountries"; countries: string[]; includeRestOfWorld: boolean };
  minimumRequirement: DiscountMinimumRequirement | null;
  maximumShippingPrice?: MoneyV2 | null;
}

export interface DiscountAutomaticBxgyDetail extends BaseDiscountFields {
  __typename: "DiscountAutomaticBxgy";
  customerBuys: DiscountCustomerBuys;
  customerGets: DiscountCustomerGets;
  usesPerOrderLimit?: number | null;
}

export type DiscountDetail =
  | DiscountCodeBasicDetail
  | DiscountCodeFreeShippingDetail
  | DiscountCodeBxgyDetail
  | DiscountAutomaticBasicDetail
  | DiscountAutomaticFreeShippingDetail
  | DiscountAutomaticBxgyDetail;

export interface DiscountNode {
  id: string;
  discount: DiscountDetail;
}
