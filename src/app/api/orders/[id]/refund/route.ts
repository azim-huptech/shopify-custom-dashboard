import { NextResponse } from "next/server";

import { ORDER_REFUND_CONTEXT_QUERY, REFUND_CREATE_MUTATION } from "@/lib/graphql/orders";
import { HttpError, handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import { toGid } from "@/lib/utils";
import { refundCreateBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/orders/[id]/refund">;

/** POST /api/orders/:id/refund — refundCreate with optional restock. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = refundCreateBodySchema.parse(await readJson(req));
  const orderId = toGid("Order", id);

  // If transactions weren't provided, infer one from the parent sale/capture.
  let transactions = body.transactions;
  if (transactions.length === 0) {
    const { order } = await shopifyAdminQuery<{
      order: {
        currencyCode: string;
        transactions: {
          id: string;
          kind: string;
          status: string;
          gateway: string | null;
          amountSet: { shopMoney: { amount: string; currencyCode: string } };
          parentTransaction: { id: string } | null;
        }[];
      } | null;
    }>({ query: ORDER_REFUND_CONTEXT_QUERY, variables: { id: orderId } });
    if (!order) throw new HttpError(404, "Order not found");

    const parent = order.transactions.find(
      (t) => (t.kind === "SALE" || t.kind === "CAPTURE") && t.status === "SUCCESS",
    );
    if (!parent) throw new HttpError(422, "No successful payment transaction to refund against");

    // Total up the refund: line items * unit price + optional shipping.
    const lineItemPrice: Record<string, string> = {};
    const { order: fresh } = await shopifyAdminQuery<{
      order: {
        lineItems: {
          nodes: { id: string; originalUnitPriceSet: { shopMoney: { amount: string } } }[];
        };
      };
    }>({ query: ORDER_REFUND_CONTEXT_QUERY, variables: { id: orderId } });
    for (const li of fresh.lineItems.nodes) {
      lineItemPrice[li.id] = li.originalUnitPriceSet.shopMoney.amount;
    }

    let total = 0;
    for (const r of body.refundLineItems) {
      const unit = Number(lineItemPrice[r.lineItemId] ?? "0");
      total += unit * r.quantity;
    }
    if (body.shipping?.amount) total += Number(body.shipping.amount);

    if (total > 0) {
      transactions = [
        {
          parentTransactionId: parent.id,
          amount: total.toFixed(2),
          gateway: parent.gateway ?? undefined,
          kind: "REFUND" as const,
        },
      ];
    }
  }

  const refundInput: Record<string, unknown> = {
    orderId,
    notify: body.notify,
    ...(body.note ? { note: body.note } : {}),
    refundLineItems: body.refundLineItems.map((r) => ({
      lineItemId: r.lineItemId,
      quantity: r.quantity,
      restockType: r.restockType,
      ...(r.locationId ? { locationId: r.locationId } : {}),
    })),
    ...(body.shipping
      ? {
          shipping: {
            ...(body.shipping.amount ? { amount: body.shipping.amount } : {}),
            ...(body.shipping.fullRefund !== undefined ? { fullRefund: body.shipping.fullRefund } : {}),
          },
        }
      : {}),
    transactions: transactions.map((t) => ({
      parentId: t.parentTransactionId,
      amount: t.amount,
      kind: t.kind,
      ...(t.gateway ? { gateway: t.gateway } : {}),
    })),
  };

  const data = await shopifyAdminQuery<{
    refundCreate: { refund: { id: string; createdAt: string } };
  }>({
    query: REFUND_CREATE_MUTATION,
    variables: { input: refundInput },
  });

  return NextResponse.json(data.refundCreate.refund, { status: 201 });
});
