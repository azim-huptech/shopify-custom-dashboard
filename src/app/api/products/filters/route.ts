import { NextResponse } from "next/server";

import { PRODUCT_FILTER_OPTIONS_QUERY } from "@/lib/graphql/products";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle } from "@/lib/server/api";
import type { FilterOptions } from "@/lib/types";

export const GET = handle(async () => {
  const data = await shopifyAdminQuery<{
    productVendors: { nodes: string[] };
    productTypes: { nodes: string[] };
    productTags: { nodes: string[] };
  }>({ query: PRODUCT_FILTER_OPTIONS_QUERY });

  const clean = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const body: FilterOptions = {
    vendors: clean(data.productVendors.nodes),
    productTypes: clean(data.productTypes.nodes),
    tags: clean(data.productTags.nodes),
  };
  return NextResponse.json(body);
});
