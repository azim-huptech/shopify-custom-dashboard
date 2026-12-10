import { NextResponse } from "next/server";

import { COLLECTION_OPTIONS_QUERY } from "@/lib/graphql/collections";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle } from "@/lib/server/api";
import { collectionTypeFromSources, type SourceNode } from "@/lib/collection-rules";

/** GET /api/collections/options — manual collections for product-form assignment. */
export const GET = handle(async () => {
  const data = await shopifyAdminQuery<{
    collections: { nodes: { id: string; title: string; sources: SourceNode[] }[] };
  }>({ query: COLLECTION_OPTIONS_QUERY });
  const manual = data.collections.nodes
    .filter((n) => collectionTypeFromSources(n.sources) === "MANUAL")
    .map(({ id, title }) => ({ id, title }));
  return NextResponse.json(manual);
});
