import "server-only";

import { prisma } from "@/lib/db";

export type AuditEntryInput = {
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown> | null;
};

/** Write a row to the AuditLog. Failures are swallowed so audit never breaks the primary action. */
export async function writeAudit(entry: AuditEntryInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        action: entry.action,
        resource: entry.resource,
        resourceId: entry.resourceId ?? null,
        metadata: (entry.metadata ?? undefined) as never,
      },
    });
  } catch (err) {
    console.error("[audit] failed to write entry", err);
  }
}
