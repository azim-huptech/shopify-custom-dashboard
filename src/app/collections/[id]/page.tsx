"use client";

import useSWR from "swr";
import { use } from "react";

import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { CollectionForm } from "@/components/collection-form";
import { apiFetch } from "@/components/fetcher";
import { Skeleton } from "@/components/ui/skeleton";

interface CollectionDetail {
  id: string;
  title: string;
  handle: string;
  descriptionHtml: string;
  sortOrder: string | null;
  image: { id: string; url: string; altText: string | null } | null;
  seo: { title: string | null; description: string | null };
  mode: "MANUAL" | "AUTOMATED";
  products: { id: string; title: string; status: string; featuredMedia: unknown | null }[];
  ruleSet: { appliedDisjunctively: boolean; rules: { column: string; relation: string; condition: string }[] } | null;
}

export default function EditCollectionPage({ params }: PageProps<"/collections/[id]">) {
  const { id } = use(params);
  const { data, error, isLoading, mutate } = useSWR<CollectionDetail>(`/api/collections/${id}`, (u: string) =>
    apiFetch<CollectionDetail>(u),
  );

  return (
    <div className="space-y-6">
      <PageHeader title={data?.title ?? "Edit collection"} />
      {error ? (
        <ErrorState message={error.message} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <CollectionForm initial={data as never} />
      )}
    </div>
  );
}
