"use client";

import Link from "next/link";
import useSWR from "swr";
import { ArrowRight, Box, MapPin, Package, Tags, TriangleAlert } from "lucide-react";

import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { ProductStatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/components/fetcher";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DashboardData } from "@/lib/types";
import { formatNumber, gidToId } from "@/lib/utils";

const fetcher = (u: string) => apiFetch<DashboardData>(u);

export default function DashboardPage() {
  const { data, error, isLoading, mutate } = useSWR<DashboardData>("/api/dashboard", fetcher);

  return (
    <div className="space-y-6">
      <PageHeader
        title={data ? data.shop.name : "Dashboard"}
        description={data ? `Overview of ${data.shop.myshopifyDomain}` : "Store overview"}
      />

      {error && <ErrorState message={error.message} onRetry={() => mutate()} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Package className="size-5" />}
          label="Products"
          value={isLoading ? null : formatNumber(data?.products.total)}
          sub={
            data && (
              <span className="flex flex-wrap gap-1 text-xs">
                <Badge variant="success">{data.products.active} active</Badge>
                <Badge variant="secondary">{data.products.draft} draft</Badge>
                <Badge variant="outline">{data.products.archived} archived</Badge>
              </span>
            )
          }
        />
        <StatCard
          icon={<Tags className="size-5" />}
          label="Collections"
          value={isLoading ? null : formatNumber(data?.collections)}
        />
        <StatCard
          icon={<MapPin className="size-5" />}
          label="Locations"
          value={isLoading ? null : formatNumber(data?.locations.count)}
          sub={
            data && (
              <span className="text-xs text-muted-foreground line-clamp-2">
                {data.locations.list
                  .slice(0, 3)
                  .map((l) => l.name)
                  .join(" · ")}
              </span>
            )
          }
        />
        <StatCard
          icon={<TriangleAlert className="size-5" />}
          label="Low stock"
          value={isLoading ? null : formatNumber(data?.lowStock.length)}
          sub={
            data && (
              <span className="text-xs text-muted-foreground">
                At or below {data.lowStockThreshold} units
              </span>
            )
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Box className="size-4" />
            Low-stock variants
          </CardTitle>
          <CardDescription>
            Variants with inventory at or below {data?.lowStockThreshold ?? 5} units across any active product.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : data && data.lowStock.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Variant</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.lowStock.map((v) => (
                  <TableRow key={v.variantId}>
                    <TableCell>
                      <Link href={`/products/${gidToId(v.productId)}`} className="font-medium hover:underline inline-flex items-center gap-1">
                        {v.productTitle}
                        <ArrowRight className="size-3" />
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{v.title}</TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs">{v.sku ?? "—"}</TableCell>
                    <TableCell>
                      <ProductStatusBadge status={v.productStatus} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={v.quantity <= 0 ? "destructive" : "warning"}>{v.quantity}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">No low-stock variants.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null;
  sub?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription className="flex items-center gap-2 text-sm">
          {icon}
          {label}
        </CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums">
          {value === null ? <Skeleton className="h-8 w-20" /> : value}
        </CardTitle>
      </CardHeader>
      {sub && <CardContent>{sub}</CardContent>}
    </Card>
  );
}
