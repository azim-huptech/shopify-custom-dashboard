import { Badge } from "@/components/ui/badge";
import type { OrderFinancialStatus, OrderFulfillmentStatus } from "@/lib/types";

const FIN: Record<OrderFinancialStatus, { label: string; variant: "success" | "secondary" | "outline" | "warning" | "destructive" }> = {
  PAID: { label: "Paid", variant: "success" },
  PARTIALLY_PAID: { label: "Partially paid", variant: "warning" },
  PENDING: { label: "Pending", variant: "warning" },
  AUTHORIZED: { label: "Authorized", variant: "secondary" },
  PARTIALLY_REFUNDED: { label: "Part. refunded", variant: "warning" },
  REFUNDED: { label: "Refunded", variant: "outline" },
  VOIDED: { label: "Voided", variant: "outline" },
  EXPIRED: { label: "Expired", variant: "destructive" },
};

const FUL: Record<OrderFulfillmentStatus, { label: string; variant: "success" | "secondary" | "outline" | "warning" | "destructive" }> = {
  FULFILLED: { label: "Fulfilled", variant: "success" },
  IN_PROGRESS: { label: "In progress", variant: "warning" },
  ON_HOLD: { label: "On hold", variant: "warning" },
  OPEN: { label: "Open", variant: "secondary" },
  PARTIALLY_FULFILLED: { label: "Partially fulfilled", variant: "warning" },
  PENDING_FULFILLMENT: { label: "Pending", variant: "secondary" },
  RESTOCKED: { label: "Restocked", variant: "outline" },
  SCHEDULED: { label: "Scheduled", variant: "secondary" },
  UNFULFILLED: { label: "Unfulfilled", variant: "outline" },
  REQUEST_DECLINED: { label: "Declined", variant: "destructive" },
};

export function FinancialStatusBadge({ status }: { status: OrderFinancialStatus | null }) {
  if (!status) return <span className="text-muted-foreground text-sm">—</span>;
  const s = FIN[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export function FulfillmentStatusBadge({ status }: { status: OrderFulfillmentStatus | null }) {
  if (!status) return <span className="text-muted-foreground text-sm">—</span>;
  const s = FUL[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}
