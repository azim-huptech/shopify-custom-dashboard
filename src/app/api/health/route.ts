import { NextResponse } from "next/server";

import { getAccessToken, getShopifyConfig, getTokenStatus } from "@/lib/shopify";
import { handle } from "@/lib/server/api";

/** Verifies the client-credentials token exchange without exposing the token. */
export const GET = handle(async () => {
  const config = getShopifyConfig();
  await getAccessToken();
  return NextResponse.json({
    ok: true,
    storeDomain: config.storeDomain,
    apiVersion: config.apiVersion,
    token: getTokenStatus(),
  });
});
