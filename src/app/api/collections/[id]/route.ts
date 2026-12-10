import { NextResponse } from "next/server";

import {
  COLLECTION_DELETE_MUTATION,
  COLLECTION_DETAIL_QUERY,
  COLLECTION_UPDATE_MUTATION,
} from "@/lib/graphql/collections";
import { shopifyAdminQuery } from "@/lib/shopify";
import {
  collectionTypeFromSources,
  conditionToRule,
  ruleToConditionInput,
  type SourceNode,
} from "@/lib/collection-rules";
import { HttpError, handle, readJson } from "@/lib/server/api";
import { collectionFormSchema } from "@/lib/validators";
import { toGid } from "@/lib/utils";

type Ctx = RouteContext<"/api/collections/[id]">;

interface DetailResponse {
  shop: { currencyCode: string };
  collection: {
    id: string;
    title: string;
    handle: string;
    descriptionHtml: string;
    sortOrder: string;
    image: { id: string; url: string; altText: string | null } | null;
    seo: { title: string | null; description: string | null };
    productsCount: { count: number } | null;
    products: { nodes: { id: string; title: string; status: string; featuredMedia: unknown | null }[] };
    sources: SourceNode[];
  } | null;
}

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<DetailResponse>({
    query: COLLECTION_DETAIL_QUERY,
    variables: { id: toGid("Collection", id) },
  });
  if (!data.collection) throw new HttpError(404, "Collection not found");

  const c = data.collection;
  const type = collectionTypeFromSources(c.sources);
  const conditionsSource = c.sources.find((s) => s.__typename === "CollectionConditionsSource");
  const conditions = conditionsSource?.inclusion?.conditions ?? [];

  const rules = type === "AUTOMATED"
    ? (conditions as Parameters<typeof conditionToRule>[0][])
        .map(conditionToRule)
        .filter((r): r is NonNullable<ReturnType<typeof conditionToRule>> => r != null)
    : [];

  return NextResponse.json({
    id: c.id,
    title: c.title,
    handle: c.handle,
    descriptionHtml: c.descriptionHtml,
    sortOrder: c.sortOrder,
    image: c.image,
    seo: c.seo,
    productsCount: c.productsCount?.count ?? 0,
    products: c.products.nodes,
    type,
    mode: type,
    sourceId: conditionsSource?.id ?? null,
    ruleSet:
      type === "AUTOMATED"
        ? { appliedDisjunctively: conditionsSource?.inclusion?.matchType === "ANY", rules }
        : null,
    currencyCode: data.shop.currencyCode,
  });
});

/**
 * PUT /api/collections/:id — update title / description / image / SEO, and
 * (for automated collections) replace the conditions on the first source.
 * Manual product changes go through /api/collections/:id/products.
 */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const collectionId = toGid("Collection", id);
  const body = collectionFormSchema.parse(await readJson(req));

  const detail = await shopifyAdminQuery<DetailResponse>({
    query: COLLECTION_DETAIL_QUERY,
    variables: { id: collectionId },
  });
  if (!detail.collection) throw new HttpError(404, "Collection not found");

  const conditionsSource = detail.collection.sources.find((s) => s.__typename === "CollectionConditionsSource");
  const currentIsManual = collectionTypeFromSources(detail.collection.sources) === "MANUAL";

  const update: Record<string, unknown> = {
    id: collectionId,
    title: body.title,
    descriptionHtml: body.descriptionHtml,
    ...(body.handle ? { handle: body.handle } : {}),
    seo: { title: body.seoTitle || null, description: body.seoDescription || null },
    ...(body.image?.src ? { image: { src: body.image.src, altText: body.image.altText } } : {}),
    ...(body.sortOrder ? { sortOrder: body.sortOrder } : {}),
  };

  if (body.mode === "AUTOMATED" && body.ruleSet) {
    const conditionsToCreate = body.ruleSet.rules.map((r) => ruleToConditionInput(r, detail.shop.currencyCode));
    const existingConditionIds = ((conditionsSource?.inclusion?.conditions ?? []) as unknown as { id: string }[]).map(
      (c) => c.id,
    );
    const matchType = body.ruleSet.appliedDisjunctively ? "ANY" : "ALL";

    if (conditionsSource?.id) {
      update.sourcesToUpdate = [
        {
          condition: {
            id: conditionsSource.id,
            inclusion: {
              matchType,
              conditionsToCreate,
              conditionsToDelete: existingConditionIds,
            },
          },
        },
      ];
    } else {
      update.sourcesToCreate = [
        {
          source: {
            title: "Conditions",
            targetType: "PRODUCTS",
            inclusion: { matchType, conditions: conditionsToCreate },
          },
        },
      ];
      if (!currentIsManual && conditionsSource) update.sourcesToDelete = [conditionsSource.id];
    }
  }
  // For manual collections the dedicated /products endpoint handles membership;
  // leaving sources untouched keeps the existing manual source.

  const data = await shopifyAdminQuery<{ collectionUpdate: { collection: { id: string; title: string; handle: string } } }>(
    { query: COLLECTION_UPDATE_MUTATION, variables: { collection: update } },
  );
  return NextResponse.json(data.collectionUpdate.collection);
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{ collectionDelete: { deletedCollectionId: string } }>({
    query: COLLECTION_DELETE_MUTATION,
    variables: { input: { id: toGid("Collection", id) } },
  });
  return NextResponse.json({ deletedCollectionId: data.collectionDelete.deletedCollectionId });
});
