import { Badge } from "@/components/ui/badge";
import type { ProductStatus } from "@/lib/types";

const map: Record<ProductStatus, { label: string; variant: "success" | "secondary" | "outline" | "warning" }> = {
  ACTIVE: { label: "Active", variant: "success" },
  DRAFT: { label: "Draft", variant: "secondary" },
  ARCHIVED: { label: "Archived", variant: "outline" },
  UNLISTED: { label: "Unlisted", variant: "warning" },
};

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  const s = map[status] ?? map.DRAFT;
  return <Badge variant={s.variant}>{s.label}</Badge>;
}
