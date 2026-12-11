import { NextResponse } from "next/server";

import { buildDiscountCodeFreeShippingInput } from "@/lib/discounts-input";
import {
  DISCOUNT_CODE_FREE_SHIPPING_CREATE,
  DISCOUNT_CODE_FREE_SHIPPING_UPDATE,
} from "@/lib/graphql/discounts";
import { handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import {
  discountCodeFreeShippingCreateSchema,
  discountCodeFreeShippingUpdateSchema,
} from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const body = discountCodeFreeShippingCreateSchema.parse(await readJson(req));
  const input = buildDiscountCodeFreeShippingInput(body as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountCodeFreeShippingCreate: { codeDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_CODE_FREE_SHIPPING_CREATE,
    variables: { freeShippingCodeDiscount: input },
  });
  return NextResponse.json(data.discountCodeFreeShippingCreate.codeDiscountNode, { status: 201 });
});

export const PUT = handle(async (req: Request) => {
  const body = discountCodeFreeShippingUpdateSchema.parse(await readJson(req));
  const { id, ...rest } = body;
  const input = buildDiscountCodeFreeShippingInput(rest as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountCodeFreeShippingUpdate: { codeDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_CODE_FREE_SHIPPING_UPDATE,
    variables: { id, freeShippingCodeDiscount: input },
  });
  return NextResponse.json(data.discountCodeFreeShippingUpdate.codeDiscountNode);
});
