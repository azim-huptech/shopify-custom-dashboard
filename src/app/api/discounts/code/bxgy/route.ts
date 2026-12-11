import { NextResponse } from "next/server";

import { buildDiscountCodeBxgyInput } from "@/lib/discounts-input";
import { DISCOUNT_CODE_BXGY_CREATE, DISCOUNT_CODE_BXGY_UPDATE } from "@/lib/graphql/discounts";
import { handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import { discountCodeBxgyCreateSchema, discountCodeBxgyUpdateSchema } from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const body = discountCodeBxgyCreateSchema.parse(await readJson(req));
  const input = buildDiscountCodeBxgyInput(body as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountCodeBxgyCreate: { codeDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_CODE_BXGY_CREATE,
    variables: { bxgyCodeDiscount: input },
  });
  return NextResponse.json(data.discountCodeBxgyCreate.codeDiscountNode, { status: 201 });
});

export const PUT = handle(async (req: Request) => {
  const body = discountCodeBxgyUpdateSchema.parse(await readJson(req));
  const { id, ...rest } = body;
  const input = buildDiscountCodeBxgyInput(rest as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountCodeBxgyUpdate: { codeDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_CODE_BXGY_UPDATE,
    variables: { id, bxgyCodeDiscount: input },
  });
  return NextResponse.json(data.discountCodeBxgyUpdate.codeDiscountNode);
});
