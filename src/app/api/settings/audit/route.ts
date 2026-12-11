import { NextResponse } from "next/server";
import { z } from "zod";

import { handle, searchParamsObject } from "@/lib/server/api";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/guards";

const querySchema = z.object({
  resource: z.string().optional(),
  action: z.string().optional(),
  userId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  before: z.string().optional(),
});

export const GET = handle(async (req: Request) => {
  await requirePermission("audit", "view");
  const p = querySchema.parse(searchParamsObject(req));
  const entries = await prisma.auditLog.findMany({
    where: {
      ...(p.resource ? { resource: p.resource } : {}),
      ...(p.action ? { action: p.action } : {}),
      ...(p.userId ? { userId: p.userId } : {}),
      ...(p.before ? { createdAt: { lt: new Date(p.before) } } : {}),
    },
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: p.limit,
  });
  return NextResponse.json({ entries });
});
