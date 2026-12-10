import { NextResponse } from "next/server";

import { LOCATIONS_QUERY } from "@/lib/graphql/inventory";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle } from "@/lib/server/api";
import type { Location } from "@/lib/types";

export const GET = handle(async () => {
  const data = await shopifyAdminQuery<{ locations: { nodes: Location[] } }>({ query: LOCATIONS_QUERY });
  return NextResponse.json(data.locations.nodes);
});
