import { PAGE_INFO_FRAGMENT } from "./fragments";

/*
 * API 2026-07+ uses the composable "sources" collection model. The legacy
 * `ruleSet` / `CollectionInput` shape and `collectionAddProducts` /
 * `collectionRemoveProducts` are deprecated, so this app keeps the familiar
 * ruleSet-style editor (column / relation / condition + appliedDisjunctively)
 * in the UI and translates it to `sources` on the server
 * (see src/lib/collection-rules.ts).
 *
 *  - Manual collection   = a conditions source with only manual `selections`.
 *  - Automated collection = a conditions source with typed `conditions`,
 *    `matchType: ANY` (appliedDisjunctively) or `ALL`.
 */

const SOURCE_FIELDS = /* GraphQL */ `
  sources {
    __typename
    id
    title
    ... on CollectionConditionsSource {
      targetType
      inclusion {
        matchType
        conditions {
          __typename
          id
          ... on CollectionSourceInclusionConditionProductTag {
            tagRelation: relation
            values
          }
          ... on CollectionSourceInclusionConditionProductTitle {
            titleRelation: relation
            values
          }
          ... on CollectionSourceInclusionConditionProductType {
            typeRelation: relation
            values
          }
          ... on CollectionSourceInclusionConditionProductVendor {
            vendorRelation: relation
            values
          }
          ... on CollectionSourceInclusionConditionVariantTitle {
            variantTitleRelation: relation
            values
          }
          ... on CollectionSourceInclusionConditionVariantPrice {
            priceRelation: relation
            price: value {
              amount
            }
          }
          ... on CollectionSourceInclusionConditionVariantCompareAtPrice {
            compareAtRelation: relation
            compareAt: value {
              amount
            }
          }
          ... on CollectionSourceInclusionConditionVariantWeight {
            weightRelation: relation
            weight: value {
              value
              unit
            }
          }
          ... on CollectionSourceInclusionConditionVariantInventory {
            inventoryRelation: relation
            inventory: value
          }
        }
      }
    }
  }
`;

export const COLLECTIONS_LIST_QUERY = /* GraphQL */ `
  ${PAGE_INFO_FRAGMENT}
  query CollectionsList(
    $first: Int
    $last: Int
    $after: String
    $before: String
    $query: String
  ) {
    collections(
      first: $first
      last: $last
      after: $after
      before: $before
      query: $query
      sortKey: TITLE
    ) {
      pageInfo {
        ...PageInfoFields
      }
      nodes {
        id
        title
        handle
        updatedAt
        image {
          url(transform: { maxWidth: 120, maxHeight: 120 })
          altText
        }
        productsCount {
          count
        }
        sources {
          __typename
          ... on CollectionConditionsSource {
            inclusion {
              conditions {
                __typename
              }
            }
          }
        }
      }
    }
  }
`;

export const COLLECTION_DETAIL_QUERY = /* GraphQL */ `
  query CollectionDetail($id: ID!) {
    shop {
      currencyCode
    }
    collection(id: $id) {
      id
      title
      handle
      descriptionHtml
      sortOrder
      image {
        id
        url
        altText
      }
      seo {
        title
        description
      }
      productsCount {
        count
      }
      products(first: 250) {
        nodes {
          id
          title
          status
          featuredMedia {
            preview {
              image {
                url(transform: { maxWidth: 80, maxHeight: 80 })
              }
            }
          }
        }
      }
      ${SOURCE_FIELDS}
    }
  }
`;

/** Shop currency, needed to build price conditions (MoneyInput). */
export const SHOP_CURRENCY_QUERY = /* GraphQL */ `
  query ShopCurrency {
    shop {
      currencyCode
    }
  }
`;

/** Collection sources only — used before updating membership. */
export const COLLECTION_SOURCES_QUERY = /* GraphQL */ `
  query CollectionSources($id: ID!) {
    collection(id: $id) {
      id
      ${SOURCE_FIELDS}
    }
  }
`;

export const COLLECTION_CREATE_MUTATION = /* GraphQL */ `
  mutation CollectionCreate($collection: CollectionCreateInput!) {
    collectionCreate(collection: $collection) {
      collection {
        id
        title
        handle
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const COLLECTION_UPDATE_MUTATION = /* GraphQL */ `
  mutation CollectionUpdate($collection: CollectionUpdateInput!) {
    collectionUpdate(collection: $collection) {
      collection {
        id
        title
        handle
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const COLLECTION_DELETE_MUTATION = /* GraphQL */ `
  mutation CollectionDelete($input: CollectionDeleteInput!) {
    collectionDelete(input: $input) {
      deletedCollectionId
      userErrors {
        field
        message
      }
    }
  }
`;

/** All collections with their source shape, so the product form can offer manual ones. */
export const COLLECTION_OPTIONS_QUERY = /* GraphQL */ `
  query CollectionOptions {
    collections(first: 250, sortKey: TITLE) {
      nodes {
        id
        title
        sources {
          __typename
          ... on CollectionConditionsSource {
            inclusion {
              conditions {
                __typename
              }
            }
          }
        }
      }
    }
  }
`;
