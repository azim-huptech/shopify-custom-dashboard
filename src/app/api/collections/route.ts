import { NextResponse } from "next/server";

import { COLLECTION_CREATE_MUTATION, COLLECTIONS_LIST_QUERY, SHOP_CURRENCY_QUERY } from "@/lib/graphql/collections";
import { shopifyAdminQuery } from "@/lib/shopify";
import { collectionTypeFromSources, ruleToConditionInput, type SourceNode } from "@/lib/collection-rules";
import { cursorVariables, handle, readJson, searchParamsObject } from "@/lib/server/api";
import type { CollectionListItem, Connection } from "@/lib/types";
import { collectionFormSchema, paginationQuerySchema } from "@/lib/validators";

interface ListNode {
  id: string;
  title: string;
  handle: string;
  updatedAt: string;
  image: { url: string; altText: string | null } | null;
  productsCount: { count: number } | null;
  sources: SourceNode[];
}

export const GET = handle(async (req: Request) => {
  const p = paginationQuerySchema.parse(searchParamsObject(req));
  const data = await shopifyAdminQuery<{ collections: Connection<ListNode> }>({
    query: COLLECTIONS_LIST_QUERY,
    variables: { ...cursorVariables(p), query: p.q || null },
  });
  const items: CollectionListItem[] = data.collections.nodes.map((n) => ({
    id: n.id,
    title: n.title,
    handle: n.handle,
    updatedAt: n.updatedAt,
    imageUrl: n.image?.url ?? null,
    productsCount: n.productsCount?.count ?? 0,
    type: collectionTypeFromSources(n.sources),
  }));
  return NextResponse.json({ pageInfo: data.collections.pageInfo, items });
});

export const POST = handle(async (req: Request) => {
  const body = collectionFormSchema.parse(await readJson(req));

  const { shop } = await shopifyAdminQuery<{ shop: { currencyCode: string } }>({ query: SHOP_CURRENCY_QUERY });
  const currencyCode = shop.currencyCode;

  const sources: unknown[] =
    body.mode === "AUTOMATED"
      ? [
          {
            source: {
              title: "Conditions",
              targetType: "PRODUCTS",
              inclusion: {
                matchType: body.ruleSet!.appliedDisjunctively ? "ANY" : "ALL",
                conditions: body.ruleSet!.rules.map((r) => ruleToConditionInput(r, currencyCode)),
              },
            },
          },
        ]
      : body.productIds.length > 0
        ? [
            {
              source: {
                title: "Manual",
                targetType: "PRODUCTS",
                inclusion: { selections: body.productIds.map((id) => ({ productId: id })) },
              },
            },
          ]
        : [];

  const data = await shopifyAdminQuery<{ collectionCreate: { collection: { id: string; title: string; handle: string } } }>(
    {
      query: COLLECTION_CREATE_MUTATION,
      variables: {
        collection: {
          title: body.title,
          descriptionHtml: body.descriptionHtml,
          ...(body.handle ? { handle: body.handle } : {}),
          seo: { title: body.seoTitle || null, description: body.seoDescription || null },
          ...(body.image?.src ? { image: { src: body.image.src, altText: body.image.altText } } : {}),
          ...(body.sortOrder ? { sortOrder: body.sortOrder } : {}),
          ...(sources.length ? { sources } : {}),
        },
      },
    },
  );

  return NextResponse.json(data.collectionCreate.collection, { status: 201 });
});
