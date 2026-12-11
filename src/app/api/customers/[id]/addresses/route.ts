import { NextResponse } from "next/server";

import { CUSTOMER_ADDRESS_CREATE_MUTATION } from "@/lib/graphql/customers";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle, readJson } from "@/lib/server/api";
import type { CustomerAddress } from "@/lib/types";
import { toGid } from "@/lib/utils";
import { customerAddressBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/customers/[id]/addresses">;

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = customerAddressBodySchema.parse(await readJson(req));
  const data = await shopifyAdminQuery<{
    customerAddressCreate: { address: CustomerAddress };
  }>({
    query: CUSTOMER_ADDRESS_CREATE_MUTATION,
    variables: {
      customerId: toGid("Customer", id),
      address: body,
    },
  });
  return NextResponse.json(data.customerAddressCreate.address, { status: 201 });
});
