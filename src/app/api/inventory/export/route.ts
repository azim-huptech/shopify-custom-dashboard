import { NextResponse } from "next/server";
import { z } from "zod";

import { INVENTORY_LEVELS_QUERY } from "@/lib/graphql/inventory";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle, searchParamsObject } from "@/lib/server/api";
import { gidSchema } from "@/lib/validators";
import { gidToId } from "@/lib/utils";

const EXPORT_PAGE = 100;
const MAX_ROWS = 5000;

const exportQuerySchema = z.object({ locationId: gidSchema("Location"), q: z.string().trim().max(500).optional() });

function csvEscape(v: string | number | null | undefined): string {
  if (v == null) return "";
  const s = String(v);
  return /[,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

interface ExportVariant {
  id: string;
  title: string;
  sku: string | null;
  product: { title: string };
  inventoryItem: {
    id: string;
    inventoryLevel: { quantities: { name: string; quantity: number }[] } | null;
  } | null;
}

export const GET = handle(async (req: Request) => {
  const p = exportQuerySchema.parse(searchParamsObject(req));
  const lines = ["inventory_item_id,sku,product_title,variant_title,available,on_hand"];

  let after: string | null = null;
  let fetched = 0;
  while (fetched < MAX_ROWS) {
    const data: { productVariants: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: ExportVariant[] } } =
      await shopifyAdminQuery({
        query: INVENTORY_LEVELS_QUERY,
        variables: { locationId: p.locationId, first: EXPORT_PAGE, after, query: p.q || null },
      });
    for (const v of data.productVariants.nodes) {
      if (!v.inventoryItem) continue;
      const q = v.inventoryItem.inventoryLevel?.quantities ?? [];
      const pick = (name: string) => q.find((x) => x.name === name)?.quantity ?? 0;
      lines.push(
        [
          csvEscape(gidToId(v.inventoryItem.id)),
          csvEscape(v.sku),
          csvEscape(v.product.title),
          csvEscape(v.title),
          csvEscape(pick("available")),
          csvEscape(pick("on_hand")),
        ].join(","),
      );
    }
    fetched += data.productVariants.nodes.length;
    if (!data.productVariants.pageInfo.hasNextPage) break;
    after = data.productVariants.pageInfo.endCursor;
  }

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="inventory-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
});
