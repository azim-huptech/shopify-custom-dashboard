import { NextResponse } from "next/server";

import { buildDiscountAutomaticFreeShippingInput } from "@/lib/discounts-input";
import {
  DISCOUNT_AUTOMATIC_FREE_SHIPPING_CREATE,
  DISCOUNT_AUTOMATIC_FREE_SHIPPING_UPDATE,
} from "@/lib/graphql/discounts";
import { handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import {
  discountAutomaticFreeShippingCreateSchema,
  discountAutomaticFreeShippingUpdateSchema,
} from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const body = discountAutomaticFreeShippingCreateSchema.parse(await readJson(req));
  const input = buildDiscountAutomaticFreeShippingInput(body as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountAutomaticFreeShippingCreate: { automaticDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_AUTOMATIC_FREE_SHIPPING_CREATE,
    variables: { freeShippingAutomaticDiscount: input },
  });
  return NextResponse.json(data.discountAutomaticFreeShippingCreate.automaticDiscountNode, { status: 201 });
});

export const PUT = handle(async (req: Request) => {
  const body = discountAutomaticFreeShippingUpdateSchema.parse(await readJson(req));
  const { id, ...rest } = body;
  const input = buildDiscountAutomaticFreeShippingInput(rest as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountAutomaticFreeShippingUpdate: { automaticDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_AUTOMATIC_FREE_SHIPPING_UPDATE,
    variables: { id, freeShippingAutomaticDiscount: input },
  });
  return NextResponse.json(data.discountAutomaticFreeShippingUpdate.automaticDiscountNode);
});
