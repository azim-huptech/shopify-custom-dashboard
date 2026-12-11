import { PAGE_INFO_FRAGMENT } from "./fragments";

const MONEY_SET_FIELDS = /* GraphQL */ `
  shopMoney {
    amount
    currencyCode
  }
`;

export const ORDERS_LIST_QUERY = /* GraphQL */ `
  ${PAGE_INFO_FRAGMENT}
  query OrdersList(
    $first: Int
    $last: Int
    $after: String
    $before: String
    $query: String
    $sortKey: OrderSortKeys
    $reverse: Boolean
  ) {
    orders(
      first: $first
      last: $last
      after: $after
      before: $before
      query: $query
      sortKey: $sortKey
      reverse: $reverse
    ) {
      pageInfo {
        ...PageInfoFields
      }
      nodes {
        id
        name
        createdAt
        processedAt
        updatedAt
        closed
        closedAt
        cancelledAt
        displayFinancialStatus
        displayFulfillmentStatus
        tags
        currentSubtotalLineItemsQuantity
        customer {
          id
          displayName
          email
        }
        totalPriceSet {
          ${MONEY_SET_FIELDS}
        }
        currentTotalPriceSet {
          ${MONEY_SET_FIELDS}
        }
      }
    }
  }
`;

export const ORDER_DETAIL_QUERY = /* GraphQL */ `
  query OrderDetail($id: ID!) {
    order(id: $id) {
      id
      name
      note
      tags
      email
      phone
      createdAt
      updatedAt
      processedAt
      cancelledAt
      cancelReason
      closed
      closedAt
      confirmed
      displayFinancialStatus
      displayFulfillmentStatus
      currencyCode
      totalPriceSet { ${MONEY_SET_FIELDS} }
      subtotalPriceSet { ${MONEY_SET_FIELDS} }
      totalShippingPriceSet { ${MONEY_SET_FIELDS} }
      totalTaxSet { ${MONEY_SET_FIELDS} }
      totalRefundedSet { ${MONEY_SET_FIELDS} }
      totalOutstandingSet { ${MONEY_SET_FIELDS} }
      currentTotalPriceSet { ${MONEY_SET_FIELDS} }
      currentSubtotalPriceSet { ${MONEY_SET_FIELDS} }
      customer {
        id
        displayName
        email
        phone
        numberOfOrders
      }
      shippingAddress {
        name
        address1
        address2
        city
        provinceCode
        province
        zip
        countryCodeV2
        country
        phone
      }
      billingAddress {
        name
        address1
        address2
        city
        provinceCode
        province
        zip
        countryCodeV2
        country
        phone
      }
      shippingLines(first: 10) {
        nodes {
          id
          title
          code
          source
          originalPriceSet { ${MONEY_SET_FIELDS} }
        }
      }
      lineItems(first: 100) {
        nodes {
          id
          title
          quantity
          currentQuantity
          refundableQuantity
          unfulfilledQuantity
          sku
          variantTitle
          vendor
          requiresShipping
          taxable
          originalUnitPriceSet { ${MONEY_SET_FIELDS} }
          discountedUnitPriceSet { ${MONEY_SET_FIELDS} }
          originalTotalSet { ${MONEY_SET_FIELDS} }
          variant {
            id
            inventoryItem { id }
          }
          product {
            id
          }
          image {
            url
            altText
          }
        }
      }
      fulfillments(first: 50) {
        id
        name
        status
        createdAt
        updatedAt
        deliveredAt
        estimatedDeliveryAt
        inTransitAt
        trackingInfo {
          company
          number
          url
        }
        fulfillmentLineItems(first: 100) {
          nodes {
            id
            quantity
            lineItem {
              id
              title
              sku
            }
          }
        }
      }
      transactions(first: 50) {
        id
        kind
        status
        createdAt
        gateway
        errorCode
        amountSet { ${MONEY_SET_FIELDS} }
        parentTransaction { id }
      }
      refunds(first: 50) {
        id
        createdAt
        note
        totalRefundedSet { ${MONEY_SET_FIELDS} }
        refundLineItems(first: 100) {
          nodes {
            quantity
            restockType
            lineItem { id title }
          }
        }
      }
      events(first: 50, sortKey: CREATED_AT, reverse: true) {
        nodes {
          id
          message
          createdAt
        }
      }
    }
  }
`;

/** Minimal order summary returned after a mutation. */
const ORDER_SUMMARY_FIELDS = /* GraphQL */ `
  id
  name
  closed
  cancelledAt
  displayFinancialStatus
  displayFulfillmentStatus
`;

export const ORDER_UPDATE_MUTATION = /* GraphQL */ `
  mutation OrderUpdate($input: OrderInput!) {
    orderUpdate(input: $input) {
      order {
        ${ORDER_SUMMARY_FIELDS}
        note
        tags
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const ORDER_CLOSE_MUTATION = /* GraphQL */ `
  mutation OrderClose($input: OrderCloseInput!) {
    orderClose(input: $input) {
      order { ${ORDER_SUMMARY_FIELDS} }
      userErrors {
        field
        message
      }
    }
  }
`;

export const ORDER_OPEN_MUTATION = /* GraphQL */ `
  mutation OrderOpen($input: OrderOpenInput!) {
    orderOpen(input: $input) {
      order { ${ORDER_SUMMARY_FIELDS} }
      userErrors {
        field
        message
      }
    }
  }
`;

export const ORDER_CANCEL_MUTATION = /* GraphQL */ `
  mutation OrderCancel(
    $orderId: ID!
    $reason: OrderCancelReason!
    $refund: Boolean!
    $restock: Boolean!
    $notifyCustomer: Boolean
    $staffNote: String
  ) {
    orderCancel(
      orderId: $orderId
      reason: $reason
      refund: $refund
      restock: $restock
      notifyCustomer: $notifyCustomer
      staffNote: $staffNote
    ) {
      job {
        id
        done
      }
      orderCancelUserErrors {
        field
        message
        code
      }
    }
  }
`;

export const ORDER_CAPTURE_MUTATION = /* GraphQL */ `
  mutation OrderCapture($input: OrderCaptureInput!) {
    orderCapture(input: $input) {
      transaction {
        id
        kind
        status
        amountSet { ${MONEY_SET_FIELDS} }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const REFUND_CREATE_MUTATION = /* GraphQL */ `
  mutation RefundCreate($input: RefundInput!) {
    refundCreate(input: $input) {
      refund {
        id
        createdAt
        totalRefundedSet { ${MONEY_SET_FIELDS} }
      }
      order {
        ${ORDER_SUMMARY_FIELDS}
      }
      userErrors {
        field
        message
      }
    }
  }
`;

/** Needed to translate order line items into refund inputs (location per fulfillment). */
export const ORDER_REFUND_CONTEXT_QUERY = /* GraphQL */ `
  query OrderRefundContext($id: ID!) {
    order(id: $id) {
      id
      currencyCode
      transactions(first: 50) {
        id
        kind
        status
        gateway
        amountSet { ${MONEY_SET_FIELDS} }
        parentTransaction { id }
      }
      lineItems(first: 100) {
        nodes {
          id
          refundableQuantity
          originalUnitPriceSet { ${MONEY_SET_FIELDS} }
        }
      }
    }
  }
`;

export const FULFILLMENT_CREATE_MUTATION = /* GraphQL */ `
  mutation FulfillmentCreate($fulfillment: FulfillmentInput!) {
    fulfillmentCreate(fulfillment: $fulfillment) {
      fulfillment {
        id
        status
        name
        createdAt
        trackingInfo {
          company
          number
          url
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const FULFILLMENT_TRACKING_UPDATE_MUTATION = /* GraphQL */ `
  mutation FulfillmentTrackingUpdate(
    $fulfillmentId: ID!
    $trackingInfoInput: FulfillmentTrackingInput!
    $notifyCustomer: Boolean
  ) {
    fulfillmentTrackingInfoUpdate(
      fulfillmentId: $fulfillmentId
      trackingInfoInput: $trackingInfoInput
      notifyCustomer: $notifyCustomer
    ) {
      fulfillment {
        id
        status
        trackingInfo {
          company
          number
          url
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const FULFILLMENT_CANCEL_MUTATION = /* GraphQL */ `
  mutation FulfillmentCancel($id: ID!) {
    fulfillmentCancel(id: $id) {
      fulfillment {
        id
        status
      }
      userErrors {
        field
        message
      }
    }
  }
`;

/** Fetches the fulfillment orders (line items + remaining quantities) that
 * a storefront fulfillment can be created against. */
export const ORDER_FULFILLMENT_ORDERS_QUERY = /* GraphQL */ `
  query OrderFulfillmentOrders($id: ID!) {
    order(id: $id) {
      id
      fulfillmentOrders(first: 50, query: "status:open OR status:in_progress OR status:scheduled") {
        nodes {
          id
          status
          requestStatus
          assignedLocation {
            location { id name }
          }
          lineItems(first: 100) {
            nodes {
              id
              remainingQuantity
              totalQuantity
              lineItem {
                id
                title
                sku
                image { url altText }
              }
            }
          }
        }
      }
    }
  }
`;
