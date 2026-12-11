"use client";

import useSWR from "swr";
import { use } from "react";

import { CustomerDetailView } from "@/components/customer-detail";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { apiFetch } from "@/components/fetcher";
import { Skeleton } from "@/components/ui/skeleton";
import type { CustomerDetail } from "@/lib/types";

export default function CustomerDetailPage({ params }: PageProps<"/customers/[id]">) {
  const { id } = use(params);
  const { data, error, isLoading, mutate } = useSWR<CustomerDetail>(
    `/api/customers/${id}`,
    (u: string) => apiFetch<CustomerDetail>(u),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={data?.displayName ?? "Customer"}
        description={
          data
            ? [data.email, data.phone].filter(Boolean).join(" · ") || "Customer detail"
            : "Customer detail"
        }
      />
      {error ? (
        <ErrorState message={error.message} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <CustomerDetailView customer={data} onChanged={() => mutate()} />
      )}
    </div>
  );
}
