import { NextResponse } from "next/server";

import { ORDER_CANCEL_MUTATION } from "@/lib/graphql/orders";
import { ShopifyUserErrorsError, shopifyAdminQuery, type ShopifyUserError } from "@/lib/shopify";
import { handle, readJson } from "@/lib/server/api";
import { toGid } from "@/lib/utils";
import { orderCancelBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/orders/[id]/cancel">;

/** POST /api/orders/:id/cancel — cancels and optionally refunds/restocks. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = orderCancelBodySchema.parse(await readJson(req));

  const data = await shopifyAdminQuery<{
    orderCancel: {
      job: { id: string; done: boolean } | null;
      orderCancelUserErrors: ShopifyUserError[];
    };
  }>({
    query: ORDER_CANCEL_MUTATION,
    variables: {
      orderId: toGid("Order", id),
      reason: body.reason,
      refund: body.refund,
      restock: body.restock,
      notifyCustomer: body.notifyCustomer,
      staffNote: body.staffNote ?? null,
    },
    throwOnUserErrors: false,
  });

  const ue = data.orderCancel.orderCancelUserErrors;
  if (ue.length) throw new ShopifyUserErrorsError(ue);

  return NextResponse.json({ job: data.orderCancel.job });
});
