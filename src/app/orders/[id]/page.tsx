"use client";

import useSWR from "swr";
import { use } from "react";

import { ErrorState } from "@/components/error-state";
import { OrderDetailView } from "@/components/order-detail";
import { PageHeader } from "@/components/page-header";
import { apiFetch } from "@/components/fetcher";
import { Skeleton } from "@/components/ui/skeleton";
import type { OrderDetail } from "@/lib/types";

export default function OrderDetailPage({ params }: PageProps<"/orders/[id]">) {
  const { id } = use(params);
  const { data, error, isLoading, mutate } = useSWR<OrderDetail>(`/api/orders/${id}`, (u: string) =>
    apiFetch<OrderDetail>(u),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={data?.name ?? "Order"}
        description={data ? `Placed ${new Date(data.createdAt).toLocaleString()}` : "Order detail"}
      />
      {error ? (
        <ErrorState message={error.message} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <OrderDetailView order={data} onChanged={() => mutate()} />
      )}
    </div>
  );
}
