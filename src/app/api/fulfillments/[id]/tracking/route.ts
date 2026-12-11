import { NextResponse } from "next/server";

import { FULFILLMENT_TRACKING_UPDATE_MUTATION } from "@/lib/graphql/orders";
import { handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import { toGid } from "@/lib/utils";
import { fulfillmentTrackingBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/fulfillments/[id]/tracking">;

/** PUT /api/fulfillments/:id/tracking — update tracking info on a fulfillment. */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = fulfillmentTrackingBodySchema.parse(await readJson(req));

  const tracking: Record<string, unknown> = {};
  if (body.trackingInfo.company) tracking.company = body.trackingInfo.company;
  if (body.trackingInfo.numbers?.length) tracking.numbers = body.trackingInfo.numbers;
  if (body.trackingInfo.urls?.length) tracking.urls = body.trackingInfo.urls;

  const data = await shopifyAdminQuery<{
    fulfillmentTrackingInfoUpdate: {
      fulfillment: {
        id: string;
        status: string;
        trackingInfo: { company: string | null; number: string | null; url: string | null }[];
      };
    };
  }>({
    query: FULFILLMENT_TRACKING_UPDATE_MUTATION,
    variables: {
      fulfillmentId: toGid("Fulfillment", id),
      trackingInfoInput: tracking,
      notifyCustomer: body.notifyCustomer,
    },
  });

  return NextResponse.json(data.fulfillmentTrackingInfoUpdate.fulfillment);
});
