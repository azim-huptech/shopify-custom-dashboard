import crypto from "node:crypto";

import { NextResponse } from "next/server";

import { INVENTORY_SET_QUANTITIES_MUTATION, VARIANTS_BY_SKU_QUERY } from "@/lib/graphql/inventory";
import { shopifyAdminQuery, type ShopifyUserError } from "@/lib/shopify";
import { handle, readJson } from "@/lib/server/api";
import { inventoryImportBodySchema } from "@/lib/validators";
import { toGid } from "@/lib/utils";

const BATCH_SIZE = 100;

export const POST = handle(async (req: Request) => {
  const body = inventoryImportBodySchema.parse(await readJson(req));

  const results: { updated: number; errors: { line: number; message: string }[] } = { updated: 0, errors: [] };

  // Resolve SKUs if any row lacks inventory_item_id.
  const skus = body.rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => !r.inventory_item_id && r.sku)
    .map(({ r }) => r.sku!);

  const skuMap = new Map<string, string>();
  if (skus.length) {
    const unique = [...new Set(skus)];
    for (let i = 0; i < unique.length; i += 50) {
      const batch = unique.slice(i, i + 50);
      const query = batch.map((s) => `sku:"${s.replace(/"/g, '\\"')}"`).join(" OR ");
      const data = await shopifyAdminQuery<{ productVariants: { nodes: { sku: string; inventoryItem: { id: string } }[] } }>(
        { query: VARIANTS_BY_SKU_QUERY, variables: { query, first: 250 } },
      );
      for (const n of data.productVariants.nodes) if (n.sku) skuMap.set(n.sku, n.inventoryItem.id);
    }
  }

  const resolved: { line: number; inventoryItemId: string; quantity: number }[] = [];
  body.rows.forEach((r, idx) => {
    const line = idx + 2; // +1 header, +1 for 1-based
    const id = r.inventory_item_id
      ? toGid("InventoryItem", r.inventory_item_id)
      : r.sku
        ? skuMap.get(r.sku)
        : undefined;
    if (!id) results.errors.push({ line, message: `No inventory item for ${r.sku ?? r.inventory_item_id ?? "row"}` });
    else resolved.push({ line, inventoryItemId: id, quantity: r.quantity });
  });

  for (let i = 0; i < resolved.length; i += BATCH_SIZE) {
    const chunk = resolved.slice(i, i + BATCH_SIZE);
    try {
      const data = await shopifyAdminQuery<{
        inventorySetQuantities: {
          inventoryAdjustmentGroup: unknown | null;
          userErrors: ShopifyUserError[];
        };
      }>({
        query: INVENTORY_SET_QUANTITIES_MUTATION,
        variables: {
          idempotencyKey: crypto.randomUUID(),
          input: {
            name: body.name,
            reason: "correction",
            quantities: chunk.map((c) => ({
              inventoryItemId: c.inventoryItemId,
              locationId: body.locationId,
              quantity: c.quantity,
              changeFromQuantity: null,
            })),
          },
        },
        throwOnUserErrors: false,
      });
      const ue = data.inventorySetQuantities.userErrors;
      if (ue.length) {
        for (const err of ue) {
          const fieldPath = err.field?.join(".") ?? "";
          const match = fieldPath.match(/quantities\.(\d+)/);
          const line = match ? chunk[Number(match[1])]?.line ?? i + 2 : i + 2;
          results.errors.push({ line, message: err.message });
        }
      } else {
        results.updated += chunk.length;
      }
    } catch (err) {
      results.errors.push({ line: chunk[0]?.line ?? i + 2, message: (err as Error).message });
    }
  }

  return NextResponse.json(results);
});
