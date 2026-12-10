import { NextResponse } from "next/server";

import { PRODUCT_DETAIL_QUERY, PRODUCT_DUPLICATE_MUTATION } from "@/lib/graphql/products";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle, readJson } from "@/lib/server/api";
import { toGid } from "@/lib/utils";
import { duplicateBodySchema } from "@/lib/validators";

export const POST = handle(async (req: Request, ctx: RouteContext<"/api/products/[id]/duplicate">) => {
  const { id } = await ctx.params;
  const productId = toGid("Product", id);
  const body = duplicateBodySchema.parse(await readJson(req).catch(() => ({})));

  let newTitle = body.newTitle;
  if (!newTitle) {
    const src = await shopifyAdminQuery<{ product: { title: string } | null }>({
      query: PRODUCT_DETAIL_QUERY,
      variables: { id: productId },
    });
    newTitle = `Copy of ${src.product?.title ?? "product"}`;
  }

  const data = await shopifyAdminQuery<{ productDuplicate: { newProduct: { id: string; title: string } } }>({
    query: PRODUCT_DUPLICATE_MUTATION,
    variables: { productId, newTitle, newStatus: body.newStatus ?? "DRAFT" },
  });
  return NextResponse.json(data.productDuplicate.newProduct, { status: 201 });
});
