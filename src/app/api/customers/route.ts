import { NextResponse } from "next/server";

import { CUSTOMERS_LIST_QUERY, CUSTOMER_CREATE_MUTATION } from "@/lib/graphql/customers";
import { shopifyAdminQuery } from "@/lib/shopify";
import { cursorVariables, handle, readJson, searchParamsObject, searchValue } from "@/lib/server/api";
import type { Connection, CustomerListItem } from "@/lib/types";
import { customerCreateBodySchema, customerListQuerySchema } from "@/lib/validators";

/** GET /api/customers — filterable, cursor-paginated list. */
export const GET = handle(async (req: Request) => {
  const p = customerListQuerySchema.parse(searchParamsObject(req));

  const terms: string[] = [];
  if (p.q) terms.push(p.q);
  if (p.tag) terms.push(`tag:${searchValue(p.tag)}`);
  if (p.emailMarketingState) terms.push(`email_subscription_status:${p.emailMarketingState.toLowerCase()}`);
  if (p.smsMarketingState) terms.push(`sms_subscription_status:${p.smsMarketingState.toLowerCase()}`);
  if (p.hasOrders === "true") terms.push("orders_count:>0");
  if (p.hasOrders === "false") terms.push("orders_count:0");
  if (p.totalSpentMin) terms.push(`total_spent:>=${p.totalSpentMin}`);
  if (p.totalSpentMax) terms.push(`total_spent:<=${p.totalSpentMax}`);

  const data = await shopifyAdminQuery<{ customers: Connection<CustomerListItem> }>({
    query: CUSTOMERS_LIST_QUERY,
    variables: {
      ...cursorVariables(p),
      query: terms.join(" AND ") || null,
      sortKey: p.sort ?? "CREATED_AT",
      reverse: p.reverse ? p.reverse === "true" : (p.sort ?? "CREATED_AT") === "CREATED_AT",
    },
  });

  return NextResponse.json(data.customers);
});

/** POST /api/customers — create a new customer. */
export const POST = handle(async (req: Request) => {
  const body = customerCreateBodySchema.parse(await readJson(req));
  const data = await shopifyAdminQuery<{
    customerCreate: { customer: { id: string } };
  }>({
    query: CUSTOMER_CREATE_MUTATION,
    variables: { input: body },
  });
  return NextResponse.json(data.customerCreate.customer, { status: 201 });
});
