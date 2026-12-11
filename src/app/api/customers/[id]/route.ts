import { NextResponse } from "next/server";

import {
  CUSTOMER_DELETE_MUTATION,
  CUSTOMER_DETAIL_QUERY,
  CUSTOMER_UPDATE_MUTATION,
} from "@/lib/graphql/customers";
import { shopifyAdminQuery } from "@/lib/shopify";
import { HttpError, handle, readJson } from "@/lib/server/api";
import type { CustomerDetail } from "@/lib/types";
import { toGid } from "@/lib/utils";
import { customerUpdateBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/customers/[id]">;

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{ customer: CustomerDetail | null }>({
    query: CUSTOMER_DETAIL_QUERY,
    variables: { id: toGid("Customer", id) },
  });
  if (!data.customer) throw new HttpError(404, "Customer not found");
  return NextResponse.json(data.customer);
});

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = customerUpdateBodySchema.parse(await readJson(req));
  const input: Record<string, unknown> = { id: toGid("Customer", id), ...body };
  const data = await shopifyAdminQuery<{
    customerUpdate: { customer: { id: string } };
  }>({
    query: CUSTOMER_UPDATE_MUTATION,
    variables: { input },
  });
  return NextResponse.json(data.customerUpdate.customer);
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  await shopifyAdminQuery<{ customerDelete: { deletedCustomerId: string } }>({
    query: CUSTOMER_DELETE_MUTATION,
    variables: { id: toGid("Customer", id) },
  });
  return NextResponse.json({ ok: true });
});
