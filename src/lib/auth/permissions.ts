/**
 * Catalogue of RBAC resources and actions used across the dashboard.
 * A permission is a (resource, action) pair, serialised as "resource:action".
 */

export const RESOURCES = [
  "dashboard",
  "orders",
  "products",
  "inventory",
  "collections",
  "customers",
  "discounts",
  "settings",
  "audit",
] as const;

export type Resource = (typeof RESOURCES)[number];

export const ACTIONS = ["view", "edit"] as const;
export type Action = (typeof ACTIONS)[number];

export const ALL_PERMISSIONS: ReadonlyArray<{ resource: Resource; action: Action }> = RESOURCES.flatMap((r) =>
  ACTIONS.map((a) => ({ resource: r, action: a })),
);

export function permissionKey(resource: string, action: string): string {
  return `${resource}:${action}`;
}

/** Infer (resource, action) from a Next.js request's method + pathname. Used by middleware. */
export function requirementForRequest(pathname: string, method: string): { resource: Resource; action: Action } | null {
  const seg = pathname.replace(/^\/+/, "").split("/");
  const first = seg[0] === "api" ? seg[1] : seg[0];
  if (!first) return null;
  // Map settings/audit sub-page to the "audit" resource.
  let resource: string = first;
  if (first === "settings" && (seg.includes("audit") || seg.includes("audits"))) resource = "audit";
  if (first === "api" && seg[1] === "settings" && seg[2] === "audit") resource = "audit";
  if (!(RESOURCES as ReadonlyArray<string>).includes(resource)) return null;
  const action: Action = method === "GET" || method === "HEAD" ? "view" : "edit";
  return { resource: resource as Resource, action };
}
