import { NextResponse } from "next/server";

import { COLLECTION_SOURCES_QUERY, COLLECTION_UPDATE_MUTATION } from "@/lib/graphql/collections";
import { shopifyAdminQuery } from "@/lib/shopify";
import { HttpError, handle, readJson } from "@/lib/server/api";
import { collectionProductsBodySchema } from "@/lib/validators";
import { collectionTypeFromSources, type SourceNode } from "@/lib/collection-rules";
import { toGid } from "@/lib/utils";

type Ctx = RouteContext<"/api/collections/[id]/products">;

async function getManualSourceId(collectionId: string): Promise<string | null> {
  const data = await shopifyAdminQuery<{ collection: { sources: SourceNode[] } | null }>({
    query: COLLECTION_SOURCES_QUERY,
    variables: { id: collectionId },
  });
  if (!data.collection) throw new HttpError(404, "Collection not found");
  if (collectionTypeFromSources(data.collection.sources) === "AUTOMATED") {
    throw new HttpError(422, "Products cannot be added manually to an automated collection");
  }
  const existing = data.collection.sources.find((s) => s.__typename === "CollectionConditionsSource");
  return existing?.id ?? null;
}

/** POST /api/collections/:id/products — add products via source selections. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const collectionId = toGid("Collection", id);
  const { productIds } = collectionProductsBodySchema.parse(await readJson(req));
  const selections = productIds.map((pid) => ({ productId: pid }));

  const sourceId = await getManualSourceId(collectionId);
  const variables = sourceId
    ? {
        collection: {
          id: collectionId,
          sourcesToUpdate: [{ condition: { id: sourceId, inclusion: { selectionsToAdd: selections } } }],
        },
      }
    : {
        collection: {
          id: collectionId,
          sourcesToCreate: [{ source: { title: "Manual", targetType: "PRODUCTS", inclusion: { selections } } }],
        },
      };

  await shopifyAdminQuery({ query: COLLECTION_UPDATE_MUTATION, variables });
  return NextResponse.json({ added: productIds.length });
});

/** DELETE /api/collections/:id/products — remove products from the manual source. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const collectionId = toGid("Collection", id);
  const { productIds } = collectionProductsBodySchema.parse(await readJson(req));
  const sourceId = await getManualSourceId(collectionId);
  if (!sourceId) throw new HttpError(422, "Collection has no manual source");

  await shopifyAdminQuery({
    query: COLLECTION_UPDATE_MUTATION,
    variables: {
      collection: {
        id: collectionId,
        sourcesToUpdate: [
          {
            condition: {
              id: sourceId,
              inclusion: { selectionsToRemove: productIds.map((pid) => ({ productId: pid })) },
            },
          },
        ],
      },
    },
  });
  return NextResponse.json({ removed: productIds.length });
});
