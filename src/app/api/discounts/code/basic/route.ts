import { NextResponse } from "next/server";

import { buildDiscountCodeBasicInput } from "@/lib/discounts-input";
import { DISCOUNT_CODE_BASIC_CREATE, DISCOUNT_CODE_BASIC_UPDATE } from "@/lib/graphql/discounts";
import { handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import { discountCodeBasicCreateSchema, discountCodeBasicUpdateSchema } from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const body = discountCodeBasicCreateSchema.parse(await readJson(req));
  const input = buildDiscountCodeBasicInput(body as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountCodeBasicCreate: { codeDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_CODE_BASIC_CREATE,
    variables: { basicCodeDiscount: input },
  });
  return NextResponse.json(data.discountCodeBasicCreate.codeDiscountNode, { status: 201 });
});

export const PUT = handle(async (req: Request) => {
  const body = discountCodeBasicUpdateSchema.parse(await readJson(req));
  const { id, ...rest } = body;
  const input = buildDiscountCodeBasicInput(rest as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountCodeBasicUpdate: { codeDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_CODE_BASIC_UPDATE,
    variables: { id, basicCodeDiscount: input },
  });
  return NextResponse.json(data.discountCodeBasicUpdate.codeDiscountNode);
});
