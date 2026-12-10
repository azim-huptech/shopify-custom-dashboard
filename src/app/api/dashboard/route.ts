import { NextResponse } from "next/server";

import { DASHBOARD_QUERY } from "@/lib/graphql/products";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle } from "@/lib/server/api";
import type { DashboardData, ProductStatus } from "@/lib/types";

const LOW_STOCK_THRESHOLD = Number(process.env.LOW_STOCK_THRESHOLD ?? 5);

interface DashboardResponse {
  shop: DashboardData["shop"];
  allProducts: { count: number };
  activeProducts: { count: number };
  draftProducts: { count: number };
  archivedProducts: { count: number };
  collectionsCount: { count: number };
  locationsCount: { count: number };
  locations: { nodes: { id: string; name: string; isActive: boolean }[] };
  lowStock: {
    nodes: {
      id: string;
      title: string;
      sku: string | null;
      inventoryQuantity: number | null;
      product: { id: string; title: string; status: ProductStatus };
    }[];
  };
}

export const GET = handle(async () => {
  const data = await shopifyAdminQuery<DashboardResponse>({
    query: DASHBOARD_QUERY,
    variables: { lowStockQuery: `inventory_quantity:<=${LOW_STOCK_THRESHOLD} AND product_status:active,draft` },
  });

  const body: DashboardData = {
    shop: data.shop,
    products: {
      total: data.allProducts.count,
      active: data.activeProducts.count,
      draft: data.draftProducts.count,
      archived: data.archivedProducts.count,
    },
    collections: data.collectionsCount.count,
    locations: { count: data.locationsCount.count, list: data.locations.nodes },
    lowStock: data.lowStock.nodes.map((v) => ({
      variantId: v.id,
      title: v.title,
      sku: v.sku,
      quantity: v.inventoryQuantity ?? 0,
      productId: v.product.id,
      productTitle: v.product.title,
      productStatus: v.product.status,
    })),
    lowStockThreshold: LOW_STOCK_THRESHOLD,
  };

  return NextResponse.json(body);
});
