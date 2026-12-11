import { PAGE_INFO_FRAGMENT } from "./fragments";

const MONEY_V2 = /* GraphQL */ `
  amount
  currencyCode
`;

const COMBINES_WITH = /* GraphQL */ `
  combinesWith {
    orderDiscounts
    productDiscounts
    shippingDiscounts
  }
`;

const CUSTOMER_SELECTION = /* GraphQL */ `
  customerSelection {
    ... on DiscountCustomerAll { allCustomers }
    ... on DiscountCustomers {
      customers { id displayName }
    }
    ... on DiscountCustomerSegments {
      segments { id name }
    }
  }
`;

const DISCOUNT_ITEMS = /* GraphQL */ `
  ... on DiscountProducts {
    products(first: 20) { nodes { id title } }
    productVariants(first: 20) {
      nodes { id title product { title } }
    }
  }
  ... on DiscountCollections {
    collections(first: 20) { nodes { id title } }
  }
  ... on AllDiscountItems {
    allItems
  }
`;

const CUSTOMER_GETS = /* GraphQL */ `
  customerGets {
    appliesOnOneTimePurchase
    appliesOnSubscription
    value {
      ... on DiscountPercentage { percentage }
      ... on DiscountAmount {
        amount { ${MONEY_V2} }
        appliesOnEachItem
      }
      ... on DiscountOnQuantity {
        quantity { quantity }
        effect {
          ... on DiscountPercentage { percentage }
          ... on DiscountAmount {
            amount { ${MONEY_V2} }
            appliesOnEachItem
          }
        }
      }
    }
    items { ${DISCOUNT_ITEMS} }
  }
`;

const CUSTOMER_BUYS = /* GraphQL */ `
  customerBuys {
    value {
      ... on DiscountQuantity { quantity }
      ... on DiscountPurchaseAmount { amount }
    }
    items { ${DISCOUNT_ITEMS} }
  }
`;

const MINIMUM_REQ = /* GraphQL */ `
  minimumRequirement {
    ... on DiscountMinimumSubtotal {
      greaterThanOrEqualToSubtotal { ${MONEY_V2} }
    }
    ... on DiscountMinimumQuantity {
      greaterThanOrEqualToQuantity
    }
  }
`;

const DESTINATION_SELECTION = /* GraphQL */ `
  destinationSelection {
    ... on DiscountCountryAll { allCountries }
    ... on DiscountCountries { countries includeRestOfWorld }
  }
`;

const CODE_FIELDS = /* GraphQL */ `
  codes(first: 10) { nodes { id code } }
`;

const DISCOUNT_UNION_FIELDS = /* GraphQL */ `
  ... on DiscountCodeBasic {
    title
    status
    startsAt
    endsAt
    usageLimit
    asyncUsageCount
    appliesOncePerCustomer
    discountClass
    summary
    shortSummary
    createdAt
    updatedAt
    ${CODE_FIELDS}
    ${COMBINES_WITH}
    ${CUSTOMER_SELECTION}
    ${CUSTOMER_GETS}
    ${MINIMUM_REQ}
  }
  ... on DiscountCodeFreeShipping {
    title
    status
    startsAt
    endsAt
    usageLimit
    asyncUsageCount
    appliesOncePerCustomer
    discountClass
    summary
    createdAt
    updatedAt
    maximumShippingPrice { ${MONEY_V2} }
    ${CODE_FIELDS}
    ${COMBINES_WITH}
    ${CUSTOMER_SELECTION}
    ${DESTINATION_SELECTION}
    ${MINIMUM_REQ}
  }
  ... on DiscountCodeBxgy {
    title
    status
    startsAt
    endsAt
    usageLimit
    usesPerOrderLimit
    asyncUsageCount
    appliesOncePerCustomer
    discountClass
    summary
    createdAt
    updatedAt
    ${CODE_FIELDS}
    ${COMBINES_WITH}
    ${CUSTOMER_SELECTION}
    ${CUSTOMER_BUYS}
    ${CUSTOMER_GETS}
  }
  ... on DiscountAutomaticBasic {
    title
    status
    startsAt
    endsAt
    asyncUsageCount
    discountClass
    summary
    createdAt
    updatedAt
    ${COMBINES_WITH}
    ${CUSTOMER_GETS}
    ${MINIMUM_REQ}
  }
  ... on DiscountAutomaticFreeShipping {
    title
    status
    startsAt
    endsAt
    asyncUsageCount
    discountClass
    summary
    createdAt
    updatedAt
    maximumShippingPrice { ${MONEY_V2} }
    ${COMBINES_WITH}
    ${DESTINATION_SELECTION}
    ${MINIMUM_REQ}
  }
  ... on DiscountAutomaticBxgy {
    title
    status
    startsAt
    endsAt
    usesPerOrderLimit
    asyncUsageCount
    discountClass
    summary
    createdAt
    updatedAt
    ${COMBINES_WITH}
    ${CUSTOMER_BUYS}
    ${CUSTOMER_GETS}
  }
`;

export const DISCOUNTS_LIST_QUERY = /* GraphQL */ `
  ${PAGE_INFO_FRAGMENT}
  query DiscountsList(
    $first: Int
    $last: Int
    $after: String
    $before: String
    $query: String
    $sortKey: DiscountSortKeys
    $reverse: Boolean
  ) {
    discountNodes(
      first: $first
      last: $last
      after: $after
      before: $before
      query: $query
      sortKey: $sortKey
      reverse: $reverse
    ) {
      pageInfo { ...PageInfoFields }
      nodes {
        id
        discount {
          __typename
          ... on DiscountCodeBasic {
            title status startsAt endsAt usageLimit asyncUsageCount discountClass summary
            codes(first: 1) { nodes { code } }
          }
          ... on DiscountCodeFreeShipping {
            title status startsAt endsAt usageLimit asyncUsageCount discountClass summary
            codes(first: 1) { nodes { code } }
          }
          ... on DiscountCodeBxgy {
            title status startsAt endsAt usageLimit asyncUsageCount discountClass summary
            codes(first: 1) { nodes { code } }
          }
          ... on DiscountCodeApp {
            title status startsAt endsAt usageLimit asyncUsageCount discountClass
            codes(first: 1) { nodes { code } }
          }
          ... on DiscountAutomaticBasic {
            title status startsAt endsAt asyncUsageCount discountClass summary
          }
          ... on DiscountAutomaticFreeShipping {
            title status startsAt endsAt asyncUsageCount discountClass summary
          }
          ... on DiscountAutomaticBxgy {
            title status startsAt endsAt asyncUsageCount discountClass summary
          }
          ... on DiscountAutomaticApp {
            title status startsAt endsAt asyncUsageCount discountClass
          }
        }
      }
    }
  }
`;

export const DISCOUNT_DETAIL_QUERY = /* GraphQL */ `
  query DiscountDetail($id: ID!) {
    discountNode(id: $id) {
      id
      discount {
        __typename
        ${DISCOUNT_UNION_FIELDS}
      }
    }
  }
`;

const USER_ERRORS = /* GraphQL */ `userErrors { field message code }`;

/* ----------- Code: Basic (percentage/amount/order/product/collection) ----------- */

export const DISCOUNT_CODE_BASIC_CREATE = /* GraphQL */ `
  mutation DiscountCodeBasicCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
    discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
      codeDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_CODE_BASIC_UPDATE = /* GraphQL */ `
  mutation DiscountCodeBasicUpdate($id: ID!, $basicCodeDiscount: DiscountCodeBasicInput!) {
    discountCodeBasicUpdate(id: $id, basicCodeDiscount: $basicCodeDiscount) {
      codeDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

/* ----------- Code: BXGY ----------- */

export const DISCOUNT_CODE_BXGY_CREATE = /* GraphQL */ `
  mutation DiscountCodeBxgyCreate($bxgyCodeDiscount: DiscountCodeBxgyInput!) {
    discountCodeBxgyCreate(bxgyCodeDiscount: $bxgyCodeDiscount) {
      codeDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_CODE_BXGY_UPDATE = /* GraphQL */ `
  mutation DiscountCodeBxgyUpdate($id: ID!, $bxgyCodeDiscount: DiscountCodeBxgyInput!) {
    discountCodeBxgyUpdate(id: $id, bxgyCodeDiscount: $bxgyCodeDiscount) {
      codeDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

/* ----------- Code: Free Shipping ----------- */

export const DISCOUNT_CODE_FREE_SHIPPING_CREATE = /* GraphQL */ `
  mutation DiscountCodeFreeShippingCreate($freeShippingCodeDiscount: DiscountCodeFreeShippingInput!) {
    discountCodeFreeShippingCreate(freeShippingCodeDiscount: $freeShippingCodeDiscount) {
      codeDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_CODE_FREE_SHIPPING_UPDATE = /* GraphQL */ `
  mutation DiscountCodeFreeShippingUpdate($id: ID!, $freeShippingCodeDiscount: DiscountCodeFreeShippingInput!) {
    discountCodeFreeShippingUpdate(id: $id, freeShippingCodeDiscount: $freeShippingCodeDiscount) {
      codeDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

/* ----------- Automatic: Basic ----------- */

export const DISCOUNT_AUTOMATIC_BASIC_CREATE = /* GraphQL */ `
  mutation DiscountAutomaticBasicCreate($automaticBasicDiscount: DiscountAutomaticBasicInput!) {
    discountAutomaticBasicCreate(automaticBasicDiscount: $automaticBasicDiscount) {
      automaticDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_AUTOMATIC_BASIC_UPDATE = /* GraphQL */ `
  mutation DiscountAutomaticBasicUpdate($id: ID!, $automaticBasicDiscount: DiscountAutomaticBasicInput!) {
    discountAutomaticBasicUpdate(id: $id, automaticBasicDiscount: $automaticBasicDiscount) {
      automaticDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

/* ----------- Automatic: BXGY ----------- */

export const DISCOUNT_AUTOMATIC_BXGY_CREATE = /* GraphQL */ `
  mutation DiscountAutomaticBxgyCreate($automaticBxgyDiscount: DiscountAutomaticBxgyInput!) {
    discountAutomaticBxgyCreate(automaticBxgyDiscount: $automaticBxgyDiscount) {
      automaticDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_AUTOMATIC_BXGY_UPDATE = /* GraphQL */ `
  mutation DiscountAutomaticBxgyUpdate($id: ID!, $automaticBxgyDiscount: DiscountAutomaticBxgyInput!) {
    discountAutomaticBxgyUpdate(id: $id, automaticBxgyDiscount: $automaticBxgyDiscount) {
      automaticDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

/* ----------- Automatic: Free Shipping ----------- */

export const DISCOUNT_AUTOMATIC_FREE_SHIPPING_CREATE = /* GraphQL */ `
  mutation DiscountAutomaticFreeShippingCreate($freeShippingAutomaticDiscount: DiscountAutomaticFreeShippingInput!) {
    discountAutomaticFreeShippingCreate(freeShippingAutomaticDiscount: $freeShippingAutomaticDiscount) {
      automaticDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_AUTOMATIC_FREE_SHIPPING_UPDATE = /* GraphQL */ `
  mutation DiscountAutomaticFreeShippingUpdate($id: ID!, $freeShippingAutomaticDiscount: DiscountAutomaticFreeShippingInput!) {
    discountAutomaticFreeShippingUpdate(id: $id, freeShippingAutomaticDiscount: $freeShippingAutomaticDiscount) {
      automaticDiscountNode { id }
      ${USER_ERRORS}
    }
  }
`;

/* ----------- Delete / Activate / Deactivate ----------- */

export const DISCOUNT_CODE_DELETE = /* GraphQL */ `
  mutation DiscountCodeDelete($id: ID!) {
    discountCodeDelete(id: $id) {
      deletedCodeDiscountId
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_AUTOMATIC_DELETE = /* GraphQL */ `
  mutation DiscountAutomaticDelete($id: ID!) {
    discountAutomaticDelete(id: $id) {
      deletedAutomaticDiscountId
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_CODE_ACTIVATE = /* GraphQL */ `
  mutation DiscountCodeActivate($id: ID!) {
    discountCodeActivate(id: $id) {
      codeDiscountNode { id discount { __typename ... on DiscountCodeBasic { status } ... on DiscountCodeBxgy { status } ... on DiscountCodeFreeShipping { status } } }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_CODE_DEACTIVATE = /* GraphQL */ `
  mutation DiscountCodeDeactivate($id: ID!) {
    discountCodeDeactivate(id: $id) {
      codeDiscountNode { id discount { __typename ... on DiscountCodeBasic { status } ... on DiscountCodeBxgy { status } ... on DiscountCodeFreeShipping { status } } }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_AUTOMATIC_ACTIVATE = /* GraphQL */ `
  mutation DiscountAutomaticActivate($id: ID!) {
    discountAutomaticActivate(id: $id) {
      automaticDiscountNode { id discount { __typename ... on DiscountAutomaticBasic { status } ... on DiscountAutomaticBxgy { status } ... on DiscountAutomaticFreeShipping { status } } }
      ${USER_ERRORS}
    }
  }
`;

export const DISCOUNT_AUTOMATIC_DEACTIVATE = /* GraphQL */ `
  mutation DiscountAutomaticDeactivate($id: ID!) {
    discountAutomaticDeactivate(id: $id) {
      automaticDiscountNode { id discount { __typename ... on DiscountAutomaticBasic { status } ... on DiscountAutomaticBxgy { status } ... on DiscountAutomaticFreeShipping { status } } }
      ${USER_ERRORS}
    }
  }
`;
