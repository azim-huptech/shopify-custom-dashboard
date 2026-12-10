import { NextResponse } from "next/server";

import { PRODUCT_SEARCH_QUERY } from "@/lib/graphql/products";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle, searchParamsObject } from "@/lib/server/api";
import type { CollectionProduct, PreviewImage, ProductStatus } from "@/lib/types";
import { paginationQuerySchema } from "@/lib/validators";

/** GET /api/products/search?q= — lightweight lookup for pickers. */
export const GET = handle(async (req: Request) => {
  const p = paginationQuerySchema.parse(searchParamsObject(req));
  const data = await shopifyAdminQuery<{
    products: { nodes: ({ id: string; title: string; status: ProductStatus } & { featuredMedia: PreviewImage | null })[] };
  }>({
    query: PRODUCT_SEARCH_QUERY,
    variables: { query: p.q || null, first: Math.min(p.first ?? 20, 50) },
  });
  const items: CollectionProduct[] = data.products.nodes.map((n) => ({
    id: n.id,
    title: n.title,
    status: n.status,
    imageUrl: n.featuredMedia?.preview?.image?.url ?? null,
  }));
  return NextResponse.json(items);
});
