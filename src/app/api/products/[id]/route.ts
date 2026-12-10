import { NextResponse } from "next/server";

import { PRODUCT_DELETE_MUTATION, PRODUCT_DETAIL_QUERY, PRODUCT_SET_MUTATION } from "@/lib/graphql/products";
import { shopifyAdminQuery } from "@/lib/shopify";
import { HttpError, handle, readJson } from "@/lib/server/api";
import { toProductSetInput } from "@/lib/server/products";
import type { ProductDetail } from "@/lib/types";
import { toGid } from "@/lib/utils";
import { productFormSchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/products/[id]">;

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{ product: ProductDetail | null }>({
    query: PRODUCT_DETAIL_QUERY,
    variables: { id: toGid("Product", id) },
  });
  if (!data.product) throw new HttpError(404, "Product not found");
  return NextResponse.json(data.product);
});

/** PUT /api/products/:id — full update through productSet (synchronous). */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = productFormSchema.parse(await readJson(req));
  const data = await shopifyAdminQuery<{ productSet: { product: { id: string; title: string; handle: string } } }>({
    query: PRODUCT_SET_MUTATION,
    variables: { identifier: { id: toGid("Product", id) }, input: toProductSetInput(body) },
  });
  return NextResponse.json(data.productSet.product);
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{ productDelete: { deletedProductId: string } }>({
    query: PRODUCT_DELETE_MUTATION,
    variables: { input: { id: toGid("Product", id) } },
  });
  return NextResponse.json({ deletedProductId: data.productDelete.deletedProductId });
});
