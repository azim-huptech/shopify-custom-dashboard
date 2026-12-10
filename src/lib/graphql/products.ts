import { PAGE_INFO_FRAGMENT } from "./fragments";

export const PRODUCTS_LIST_QUERY = /* GraphQL */ `
  ${PAGE_INFO_FRAGMENT}
  query ProductsList(
    $first: Int
    $last: Int
    $after: String
    $before: String
    $query: String
    $sortKey: ProductSortKeys
    $reverse: Boolean
  ) {
    products(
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
        title
        handle
        status
        vendor
        productType
        tags
        totalInventory
        tracksInventory
        updatedAt
        variantsCount {
          count
        }
        featuredMedia {
          preview {
            image {
              url(transform: { maxWidth: 120, maxHeight: 120 })
              altText
            }
          }
        }
      }
    }
  }
`;

export const PRODUCT_FILTER_OPTIONS_QUERY = /* GraphQL */ `
  query ProductFilterOptions {
    productVendors(first: 250) {
      nodes
    }
    productTypes(first: 250) {
      nodes
    }
    productTags(first: 250) {
      nodes
    }
  }
`;

export const PRODUCT_DETAIL_QUERY = /* GraphQL */ `
  query ProductDetail($id: ID!) {
    product(id: $id) {
      id
      title
      handle
      descriptionHtml
      status
      vendor
      productType
      tags
      seo {
        title
        description
      }
      collections(first: 100) {
        nodes {
          id
          title
        }
      }
      options {
        id
        name
        position
        optionValues {
          id
          name
        }
      }
      media(first: 50) {
        nodes {
          id
          alt
          mediaContentType
          status
          preview {
            image {
              url(transform: { maxWidth: 400, maxHeight: 400 })
              altText
            }
          }
        }
      }
      variants(first: 250) {
        nodes {
          id
          title
          sku
          price
          compareAtPrice
          position
          barcodes(first: 1) {
            nodes {
              value
              type
            }
          }
          selectedOptions {
            name
            value
          }
          media(first: 1) {
            nodes {
              id
            }
          }
          inventoryItem {
            id
            tracked
            measurement {
              weight {
                value
                unit
              }
            }
          }
        }
      }
      metafields(first: 100) {
        nodes {
          id
          namespace
          key
          type
          value
        }
      }
    }
  }
`;

export const PRODUCT_SET_MUTATION = /* GraphQL */ `
  mutation ProductSet($identifier: ProductSetIdentifiers, $input: ProductSetInput!) {
    productSet(identifier: $identifier, input: $input, synchronous: true) {
      product {
        id
        title
        handle
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

export const PRODUCT_DELETE_MUTATION = /* GraphQL */ `
  mutation ProductDelete($input: ProductDeleteInput!) {
    productDelete(input: $input) {
      deletedProductId
      userErrors {
        field
        message
      }
    }
  }
`;

export const PRODUCT_DUPLICATE_MUTATION = /* GraphQL */ `
  mutation ProductDuplicate($productId: ID!, $newTitle: String!, $newStatus: ProductStatus) {
    productDuplicate(
      productId: $productId
      newTitle: $newTitle
      newStatus: $newStatus
      includeImages: true
      synchronous: true
    ) {
      newProduct {
        id
        title
      }
      userErrors {
        field
        message
      }
    }
  }
`;

/** Lightweight search used by the collection product picker. */
export const PRODUCT_SEARCH_QUERY = /* GraphQL */ `
  query ProductSearch($query: String, $first: Int!) {
    products(first: $first, query: $query, sortKey: TITLE) {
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
  }
`;

export const DASHBOARD_QUERY = /* GraphQL */ `
  query DashboardOverview($lowStockQuery: String!) {
    shop {
      name
      currencyCode
      myshopifyDomain
    }
    allProducts: productsCount(limit: null) {
      count
    }
    activeProducts: productsCount(query: "status:active", limit: null) {
      count
    }
    draftProducts: productsCount(query: "status:draft", limit: null) {
      count
    }
    archivedProducts: productsCount(query: "status:archived", limit: null) {
      count
    }
    collectionsCount(limit: null) {
      count
    }
    locationsCount {
      count
    }
    locations(first: 20) {
      nodes {
        id
        name
        isActive
      }
    }
    lowStock: productVariants(first: 15, query: $lowStockQuery, sortKey: INVENTORY_QUANTITY) {
      nodes {
        id
        title
        sku
        inventoryQuantity
        product {
          id
          title
          status
        }
      }
    }
  }
`;
