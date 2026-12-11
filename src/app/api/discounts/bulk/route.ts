import { NextResponse } from "next/server";

import {
  DISCOUNT_AUTOMATIC_ACTIVATE,
  DISCOUNT_AUTOMATIC_DEACTIVATE,
  DISCOUNT_AUTOMATIC_DELETE,
  DISCOUNT_CODE_ACTIVATE,
  DISCOUNT_CODE_DEACTIVATE,
  DISCOUNT_CODE_DELETE,
} from "@/lib/graphql/discounts";
import { isAutomaticDiscountGid, isCodeDiscountGid } from "@/lib/discounts-input";
import { handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import { discountBulkActionSchema } from "@/lib/validators";

const MUTATIONS = {
  activate: { code: DISCOUNT_CODE_ACTIVATE, auto: DISCOUNT_AUTOMATIC_ACTIVATE },
  deactivate: { code: DISCOUNT_CODE_DEACTIVATE, auto: DISCOUNT_AUTOMATIC_DEACTIVATE },
  delete: { code: DISCOUNT_CODE_DELETE, auto: DISCOUNT_AUTOMATIC_DELETE },
} as const;

/** POST /api/discounts/bulk — { action, ids[] } activate/deactivate/delete in parallel. */
export const POST = handle(async (req: Request) => {
  const body = discountBulkActionSchema.parse(await readJson(req));
  const muts = MUTATIONS[body.action];

  const results = await Promise.allSettled(
    body.ids.map(async (id) => {
      const query = isCodeDiscountGid(id) ? muts.code : isAutomaticDiscountGid(id) ? muts.auto : null;
      if (!query) throw new Error(`Unsupported discount GID: ${id}`);
      await shopifyAdminQuery({ query, variables: { id } });
      return id;
    }),
  );

  const succeeded: string[] = [];
  const failed: { id: string; error: string }[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") succeeded.push(body.ids[i]);
    else failed.push({ id: body.ids[i], error: r.reason instanceof Error ? r.reason.message : String(r.reason) });
  });

  return NextResponse.json({ succeeded, failed });
});
