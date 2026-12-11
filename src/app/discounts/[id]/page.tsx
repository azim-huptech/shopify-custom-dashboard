"use client";

import useSWR from "swr";
import { use } from "react";

import { DiscountDetailView } from "@/components/discount-detail";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { apiFetch } from "@/components/fetcher";
import { Skeleton } from "@/components/ui/skeleton";
import type { DiscountNode } from "@/lib/types";

export default function DiscountDetailPage({ params }: PageProps<"/discounts/[id]">) {
  const { id } = use(params);
  const key = `/api/discounts/${id}`;
  const { data, error, isLoading, mutate } = useSWR<DiscountNode>(key, (u: string) =>
    apiFetch<DiscountNode>(u),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={data?.discount.title ?? "Discount"}
        description={data?.discount.summary ?? "Discount detail"}
      />
      {error ? (
        <ErrorState message={error.message} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <DiscountDetailView node={data} onChanged={() => mutate()} />
      )}
    </div>
  );
}
