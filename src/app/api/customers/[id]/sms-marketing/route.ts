import { NextResponse } from "next/server";

import { CUSTOMER_SMS_MARKETING_CONSENT_UPDATE_MUTATION } from "@/lib/graphql/customers";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle, readJson } from "@/lib/server/api";
import { toGid } from "@/lib/utils";
import { customerSmsConsentBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/customers/[id]/sms-marketing">;

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = customerSmsConsentBodySchema.parse(await readJson(req));
  const data = await shopifyAdminQuery<{
    customerSmsMarketingConsentUpdate: {
      customer: { id: string; smsMarketingConsent: unknown };
    };
  }>({
    query: CUSTOMER_SMS_MARKETING_CONSENT_UPDATE_MUTATION,
    variables: {
      input: {
        customerId: toGid("Customer", id),
        smsMarketingConsent: body,
      },
    },
  });
  return NextResponse.json(data.customerSmsMarketingConsentUpdate.customer);
});
