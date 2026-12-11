import { NextResponse } from "next/server";

import { buildDiscountAutomaticBxgyInput } from "@/lib/discounts-input";
import {
  DISCOUNT_AUTOMATIC_BXGY_CREATE,
  DISCOUNT_AUTOMATIC_BXGY_UPDATE,
} from "@/lib/graphql/discounts";
import { handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import {
  discountAutomaticBxgyCreateSchema,
  discountAutomaticBxgyUpdateSchema,
} from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const body = discountAutomaticBxgyCreateSchema.parse(await readJson(req));
  const input = buildDiscountAutomaticBxgyInput(body as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountAutomaticBxgyCreate: { automaticDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_AUTOMATIC_BXGY_CREATE,
    variables: { automaticBxgyDiscount: input },
  });
  return NextResponse.json(data.discountAutomaticBxgyCreate.automaticDiscountNode, { status: 201 });
});

export const PUT = handle(async (req: Request) => {
  const body = discountAutomaticBxgyUpdateSchema.parse(await readJson(req));
  const { id, ...rest } = body;
  const input = buildDiscountAutomaticBxgyInput(rest as unknown as Record<string, unknown>);
  const data = await shopifyAdminQuery<{
    discountAutomaticBxgyUpdate: { automaticDiscountNode: { id: string } };
  }>({
    query: DISCOUNT_AUTOMATIC_BXGY_UPDATE,
    variables: { id, automaticBxgyDiscount: input },
  });
  return NextResponse.json(data.discountAutomaticBxgyUpdate.automaticDiscountNode);
});
