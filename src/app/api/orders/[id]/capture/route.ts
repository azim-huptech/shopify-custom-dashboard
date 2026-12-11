import { NextResponse } from "next/server";

import { ORDER_CAPTURE_MUTATION, ORDER_REFUND_CONTEXT_QUERY } from "@/lib/graphql/orders";
import { HttpError, handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import { toGid } from "@/lib/utils";
import { orderCaptureBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/orders/[id]/capture">;

/** POST /api/orders/:id/capture — captures an authorized payment. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = orderCaptureBodySchema.parse(await readJson(req));
  const orderId = toGid("Order", id);

  let parentTransactionId = body.parentTransactionId;
  let currency = body.currency;

  if (!parentTransactionId || !currency) {
    const { order } = await shopifyAdminQuery<{
      order: {
        currencyCode: string;
        transactions: {
          id: string;
          kind: string;
          status: string;
          amountSet: { shopMoney: { amount: string; currencyCode: string } };
        }[];
      } | null;
    }>({ query: ORDER_REFUND_CONTEXT_QUERY, variables: { id: orderId } });
    if (!order) throw new HttpError(404, "Order not found");
    currency ??= order.currencyCode;
    if (!parentTransactionId) {
      const auth = order.transactions.find(
        (t) => (t.kind === "AUTHORIZATION" || t.kind === "SALE") && t.status === "SUCCESS",
      );
      if (!auth) throw new HttpError(422, "No authorization transaction to capture");
      parentTransactionId = auth.id;
    }
  }

  const data = await shopifyAdminQuery<{
    orderCapture: {
      transaction: { id: string; kind: string; status: string } | null;
    };
  }>({
    query: ORDER_CAPTURE_MUTATION,
    variables: {
      input: {
        id: orderId,
        parentTransactionId,
        amount: body.amount,
        currency,
        ...(body.finalCapture !== undefined ? { finalCapture: body.finalCapture } : {}),
      },
    },
  });

  return NextResponse.json(data.orderCapture.transaction);
});
