import { PAGE_INFO_FRAGMENT } from "./fragments";

export const LOCATIONS_QUERY = /* GraphQL */ `
  query Locations {
    locations(first: 20) {
      nodes {
        id
        name
        isActive
        address {
          city
          countryCode
        }
      }
    }
  }
`;

export const INVENTORY_QUANTITY_NAMES = ["incoming", "committed", "available", "on_hand"] as const;

export const INVENTORY_LEVELS_QUERY = /* GraphQL */ `
  ${PAGE_INFO_FRAGMENT}
  query InventoryLevels(
    $locationId: ID!
    $first: Int
    $last: Int
    $after: String
    $before: String
    $query: String
  ) {
    productVariants(
      first: $first
      last: $last
      after: $after
      before: $before
      query: $query
      sortKey: FULL_TITLE
    ) {
      pageInfo {
        ...PageInfoFields
      }
      nodes {
        id
        title
        sku
        position
        price
        selectedOptions {
          name
          value
        }
        media(first: 1) {
          nodes {
            preview {
              image {
                url(transform: { maxWidth: 120, maxHeight: 120 })
              }
            }
          }
        }
        product {
          id
          title
          variantsCount {
            count
          }
          featuredMedia {
            preview {
              image {
                url(transform: { maxWidth: 80, maxHeight: 80 })
              }
            }
          }
        }
        inventoryItem {
          id
          tracked
          inventoryLevel(locationId: $locationId) {
            id
            quantities(names: ["incoming", "committed", "available", "on_hand"]) {
              name
              quantity
            }
          }
        }
      }
    }
  }
`;

/**
 * Sets absolute quantities. Since 2026-04 an idempotency key is mandatory and
 * `changeFromQuantity` must be sent explicitly (null skips the compare-and-swap check).
 */
export const INVENTORY_SET_QUANTITIES_MUTATION = /* GraphQL */ `
  mutation InventorySetQuantities($input: InventorySetQuantitiesInput!, $idempotencyKey: String!) {
    inventorySetQuantities(input: $input) @idempotent(key: $idempotencyKey) {
      inventoryAdjustmentGroup {
        reason
        changes {
          name
          delta
          quantityAfterChange
          item {
            id
          }
        }
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

/** Resolves SKUs to inventory items (used by CSV import when no inventory_item_id column is present). */
export const VARIANTS_BY_SKU_QUERY = /* GraphQL */ `
  query VariantsBySku($query: String!, $first: Int!) {
    productVariants(first: $first, query: $query) {
      nodes {
        sku
        inventoryItem {
          id
        }
      }
    }
  }
`;
