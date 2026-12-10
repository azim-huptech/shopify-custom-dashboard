import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Extracts the numeric tail of a Shopify GID: gid://shopify/Product/123 -> "123" */
export function gidToId(gid: string): string {
  return gid.split("/").pop() ?? gid;
}

/** Builds a Shopify GID from a resource type and a numeric id (or passes a GID through). */
export function toGid(type: string, id: string): string {
  return id.startsWith("gid://") ? id : `gid://shopify/${type}/${id}`;
}

export function formatNumber(n: number | null | undefined): string {
  return new Intl.NumberFormat().format(n ?? 0);
}
