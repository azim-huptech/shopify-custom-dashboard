import { NextResponse } from "next/server";

import { buildDiscountAutomaticBasicInput } from "@/lib/discounts-input";
import {
  DISCOUNT_AUTOMATIC_BASIC_CREATE,
  DISCOUNT_AUTOMATIC_BASIC_UPDATE,
} from "@/lib/graphql/discounts";
import { handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import {
  discountAutomaticBasicCreateSchema,
  discountAutomaticBasicUpdateSchema,
} from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const body = discountAutomaticBasicCreateSchema.parse(await readJson(req));
  const input = buildDiscountAutomaticBasicInput(body as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountAutomaticBasicCreate: { automaticDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_AUTOMATIC_BASIC_CREATE,
    variables: { automaticBasicDiscount: input },
  });
  return NextResponse.json(data.discountAutomaticBasicCreate.automaticDiscountNode, { status: 201 });
});

export const PUT = handle(async (req: Request) => {
  const body = discountAutomaticBasicUpdateSchema.parse(await readJson(req));
  const { id, ...rest } = body;
  const input = buildDiscountAutomaticBasicInput(rest as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountAutomaticBasicUpdate: { automaticDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_AUTOMATIC_BASIC_UPDATE,
    variables: { id, automaticBasicDiscount: input },
  });
  return NextResponse.json(data.discountAutomaticBasicUpdate.automaticDiscountNode);
});
