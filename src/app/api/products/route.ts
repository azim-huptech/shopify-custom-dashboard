import { NextResponse } from "next/server";

import {
  PRODUCT_DELETE_MUTATION,
  PRODUCT_SET_MUTATION,
  PRODUCTS_LIST_QUERY,
} from "@/lib/graphql/products";
import { shopifyAdminQuery, type ShopifyUserError } from "@/lib/shopify";
import { cursorVariables, handle, readJson, searchParamsObject, searchValue } from "@/lib/server/api";
import { toProductSetInput } from "@/lib/server/products";
import type { Connection, ProductListItem } from "@/lib/types";
import { idsBodySchema, productFormSchema, productListQuerySchema } from "@/lib/validators";

/** GET /api/products — searchable, filterable, cursor-paginated list. */
export const GET = handle(async (req: Request) => {
  const p = productListQuerySchema.parse(searchParamsObject(req));

  const terms: string[] = [];
  if (p.q) terms.push(p.q);
  if (p.status && p.status !== "ALL") terms.push(`status:${p.status.toLowerCase()}`);
  if (p.vendor) terms.push(`vendor:${searchValue(p.vendor)}`);
  if (p.productType) terms.push(`product_type:${searchValue(p.productType)}`);
  if (p.tag) terms.push(`tag:${searchValue(p.tag)}`);

  const data = await shopifyAdminQuery<{ products: Connection<ProductListItem> }>({
    query: PRODUCTS_LIST_QUERY,
    variables: {
      ...cursorVariables(p),
      query: terms.join(" AND ") || null,
      sortKey: p.sort ?? "UPDATED_AT",
      reverse: p.reverse ? p.reverse === "true" : (p.sort ?? "UPDATED_AT") === "UPDATED_AT",
    },
  });

  return NextResponse.json(data.products);
});

/** POST /api/products — create a product with productSet (synchronous). */
export const POST = handle(async (req: Request) => {
  const body = productFormSchema.parse(await readJson(req));
  const data = await shopifyAdminQuery<{ productSet: { product: { id: string; title: string; handle: string } } }>({
    query: PRODUCT_SET_MUTATION,
    variables: { input: toProductSetInput(body) },
  });
  return NextResponse.json(data.productSet.product, { status: 201 });
});

/** DELETE /api/products — bulk delete { ids: [...] }. Reports per-product failures. */
export const DELETE = handle(async (req: Request) => {
  const { ids } = idsBodySchema.parse(await readJson(req));

  const deleted: string[] = [];
  const failed: { id: string; message: string }[] = [];

  // Small concurrency pool keeps us well inside Shopify's cost-based rate limits.
  const queue = [...ids];
  const worker = async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        const res = await shopifyAdminQuery<{
          productDelete: { deletedProductId: string | null; userErrors: ShopifyUserError[] };
        }>({ query: PRODUCT_DELETE_MUTATION, variables: { input: { id } }, throwOnUserErrors: false });
        const ue = res.productDelete.userErrors;
        if (ue.length) failed.push({ id, message: ue.map((e) => e.message).join("; ") });
        else deleted.push(id);
      } catch (err) {
        failed.push({ id, message: (err as Error).message });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, ids.length) }, worker));

  return NextResponse.json({ deleted, failed }, { status: failed.length && !deleted.length ? 422 : 200 });
});
