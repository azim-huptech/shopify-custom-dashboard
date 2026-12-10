"use client";

import useSWR from "swr";
import { use } from "react";

import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { ProductForm } from "@/components/product-form";
import { apiFetch } from "@/components/fetcher";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProductDetail } from "@/lib/types";

export default function EditProductPage({ params }: PageProps<"/products/[id]">) {
  const { id } = use(params);
  const { data, error, isLoading, mutate } = useSWR<ProductDetail>(`/api/products/${id}`, (u: string) =>
    apiFetch<ProductDetail>(u),
  );

  return (
    <div className="space-y-6">
      <PageHeader title={data?.title ?? "Edit product"} description="Changes are saved through Shopify's productSet mutation." />
      {error ? (
        <ErrorState message={error.message} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <ProductForm initial={data} />
      )}
    </div>
  );
}
