import { NextResponse } from "next/server";
import { z } from "zod";

import { handle, readJson } from "@/lib/server/api";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/guards";
import { writeAudit } from "@/lib/auth/audit";

export const GET = handle(async () => {
  await requirePermission("settings", "view");
  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      orderBy: { name: "asc" },
      include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
    }),
    prisma.permission.findMany({ orderBy: [{ resource: "asc" }, { action: "asc" }] }),
  ]);
  return NextResponse.json({
    roles: roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      userCount: r._count.users,
      permissionIds: r.permissions.map((p) => p.permissionId),
    })),
    permissions,
  });
});

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  permissionIds: z.array(z.string()).default([]),
});

export const POST = handle(async (req: Request) => {
  const actor = await requirePermission("settings", "edit");
  const body = createSchema.parse(await readJson(req));
  const role = await prisma.role.create({
    data: {
      name: body.name.trim(),
      description: body.description?.trim() || null,
      permissions: { create: body.permissionIds.map((permissionId) => ({ permissionId })) },
    },
  });
  await writeAudit({
    userId: actor.id,
    action: "role.create",
    resource: "settings",
    resourceId: role.id,
    metadata: { name: role.name, permissionCount: body.permissionIds.length },
  });
  return NextResponse.json({ role: { id: role.id, name: role.name } }, { status: 201 });
});
