import crypto from "node:crypto";

import { NextResponse } from "next/server";

import { INVENTORY_LEVELS_QUERY, INVENTORY_SET_QUANTITIES_MUTATION } from "@/lib/graphql/inventory";
import { shopifyAdminQuery } from "@/lib/shopify";
import { cursorVariables, handle, readJson, searchParamsObject } from "@/lib/server/api";
import type { Connection, InventoryRow } from "@/lib/types";
import { inventoryListQuerySchema, inventorySetBodySchema } from "@/lib/validators";

type MediaPreview = { preview?: { image?: { url: string } | null } | null } | null;

interface VariantNode {
  id: string;
  title: string;
  sku: string | null;
  position: number;
  price: string | null;
  selectedOptions: { name: string; value: string }[];
  media: { nodes: MediaPreview[] } | null;
  product: {
    id: string;
    title: string;
    variantsCount: { count: number } | null;
    featuredMedia: MediaPreview;
  };
  inventoryItem: {
    id: string;
    tracked: boolean;
    inventoryLevel: { id: string; quantities: { name: string; quantity: number }[] } | null;
  } | null;
}

/** GET /api/inventory?locationId=…&q=&first=&after= — one row per variant. */
export const GET = handle(async (req: Request) => {
  const p = inventoryListQuerySchema.parse(searchParamsObject(req));
  const data = await shopifyAdminQuery<{ productVariants: Connection<VariantNode> }>({
    query: INVENTORY_LEVELS_QUERY,
    variables: {
      locationId: p.locationId,
      ...cursorVariables(p),
      query: p.q || null,
    },
  });

  const rows: InventoryRow[] = data.productVariants.nodes.map((v) => {
    const q = v.inventoryItem?.inventoryLevel?.quantities ?? [];
    const pick = (name: string) => q.find((x) => x.name === name)?.quantity ?? 0;
    const variantImage = v.media?.nodes?.[0]?.preview?.image?.url ?? null;
    const productImage = v.product.featuredMedia?.preview?.image?.url ?? null;
    return {
      variantId: v.id,
      inventoryItemId: v.inventoryItem?.id ?? "",
      productId: v.product.id,
      productTitle: v.product.title,
      variantTitle: v.title,
      position: v.position,
      price: v.price,
      selectedOptions: v.selectedOptions ?? [],
      productVariantsCount: v.product.variantsCount?.count ?? 1,
      sku: v.sku,
      imageUrl: variantImage ?? productImage,
      hasVariantImage: !!variantImage,
      productImageUrl: productImage,
      tracked: v.inventoryItem?.tracked ?? false,
      stocked: !!v.inventoryItem?.inventoryLevel,
      incoming: pick("incoming"),
      committed: pick("committed"),
      available: pick("available"),
      onHand: pick("on_hand"),
    };
  });

  return NextResponse.json({ pageInfo: data.productVariants.pageInfo, rows });
});

/** POST /api/inventory — set absolute quantities. */
export const POST = handle(async (req: Request) => {
  const body = inventorySetBodySchema.parse(await readJson(req));
  const data = await shopifyAdminQuery<{
    inventorySetQuantities: {
      inventoryAdjustmentGroup: { reason: string; changes: { name: string; delta: number }[] } | null;
    };
  }>({
    query: INVENTORY_SET_QUANTITIES_MUTATION,
    variables: {
      idempotencyKey: crypto.randomUUID(),
      input: {
        name: body.name,
        reason: "correction",
        quantities: body.items.map((i) => ({
          inventoryItemId: i.inventoryItemId,
          locationId: body.locationId,
          quantity: i.quantity,
          changeFromQuantity: i.changeFromQuantity ?? null,
        })),
      },
    },
  });
  return NextResponse.json(data.inventorySetQuantities.inventoryAdjustmentGroup);
});
