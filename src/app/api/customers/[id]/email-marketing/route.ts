import { NextResponse } from "next/server";

import { CUSTOMER_EMAIL_MARKETING_CONSENT_UPDATE_MUTATION } from "@/lib/graphql/customers";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle, readJson } from "@/lib/server/api";
import { toGid } from "@/lib/utils";
import { customerEmailConsentBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/customers/[id]/email-marketing">;

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = customerEmailConsentBodySchema.parse(await readJson(req));
  const data = await shopifyAdminQuery<{
    customerEmailMarketingConsentUpdate: {
      customer: { id: string; emailMarketingConsent: unknown };
    };
  }>({
    query: CUSTOMER_EMAIL_MARKETING_CONSENT_UPDATE_MUTATION,
    variables: {
      input: {
        customerId: toGid("Customer", id),
        emailMarketingConsent: body,
      },
    },
  });
  return NextResponse.json(data.customerEmailMarketingConsentUpdate.customer);
});
