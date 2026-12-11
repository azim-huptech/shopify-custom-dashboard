import { NextResponse } from "next/server";

import { CUSTOMER_ADDRESS_SET_DEFAULT_MUTATION } from "@/lib/graphql/customers";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle } from "@/lib/server/api";
import { toGid } from "@/lib/utils";

type Ctx = RouteContext<"/api/customers/[id]/addresses/[addressId]/default">;

export const PUT = handle(async (_req: Request, ctx: Ctx) => {
  const { id, addressId } = await ctx.params;
  const data = await shopifyAdminQuery<{
    customerDefaultAddressUpdate: { customer: { id: string } };
  }>({
    query: CUSTOMER_ADDRESS_SET_DEFAULT_MUTATION,
    variables: {
      customerId: toGid("Customer", id),
      addressId: toGid("MailingAddress", addressId),
    },
  });
  return NextResponse.json(data.customerDefaultAddressUpdate.customer);
});
