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
