import { NextResponse } from "next/server";

import {
  CUSTOMER_ADDRESS_DELETE_MUTATION,
  CUSTOMER_ADDRESS_UPDATE_MUTATION,
} from "@/lib/graphql/customers";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle, readJson } from "@/lib/server/api";
import type { CustomerAddress } from "@/lib/types";
import { toGid } from "@/lib/utils";
import { customerAddressBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/customers/[id]/addresses/[addressId]">;

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { addressId } = await ctx.params;
  const body = customerAddressBodySchema.parse(await readJson(req));
  const data = await shopifyAdminQuery<{
    customerAddressUpdate: { address: CustomerAddress };
  }>({
    query: CUSTOMER_ADDRESS_UPDATE_MUTATION,
    variables: {
      addressId: toGid("MailingAddress", addressId),
      address: body,
    },
  });
  return NextResponse.json(data.customerAddressUpdate.address);
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { addressId } = await ctx.params;
  await shopifyAdminQuery<{
    customerAddressDelete: { deletedCustomerAddressId: string };
  }>({
    query: CUSTOMER_ADDRESS_DELETE_MUTATION,
    variables: { id: toGid("MailingAddress", addressId) },
  });
  return NextResponse.json({ ok: true });
});
