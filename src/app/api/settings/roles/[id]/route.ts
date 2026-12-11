import { NextResponse } from "next/server";
import { z } from "zod";

import { handle, readJson, HttpError } from "@/lib/server/api";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/guards";
import { writeAudit } from "@/lib/auth/audit";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requirePermission("settings", "view");
  const { id } = await ctx.params;
  const role = await prisma.role.findUnique({
    where: { id },
    include: { permissions: true, _count: { select: { users: true } } },
  });
  if (!role) throw new HttpError(404, "Role not found");
  return NextResponse.json({
    role: {
      id: role.id,
      name: role.name,
      description: role.description,
      userCount: role._count.users,
      permissionIds: role.permissions.map((p) => p.permissionId),
    },
  });
});

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  permissionIds: z.array(z.string()).optional(),
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const actor = await requirePermission("settings", "edit");
  const { id } = await ctx.params;
  const body = patchSchema.parse(await readJson(req));

  await prisma.$transaction(async (tx) => {
    await tx.role.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name.trim() } : {}),
        ...(body.description !== undefined ? { description: body.description ?? null } : {}),
      },
    });
    if (body.permissionIds) {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      if (body.permissionIds.length) {
        await tx.rolePermission.createMany({
          data: body.permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
        });
      }
    }
  });
  await writeAudit({ userId: actor.id, action: "role.update", resource: "settings", resourceId: id });
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const actor = await requirePermission("settings", "edit");
  const { id } = await ctx.params;
  const role = await prisma.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
  if (!role) throw new HttpError(404, "Role not found");
  if (role.name === "Super Admin") throw new HttpError(400, "The Super Admin role cannot be deleted");
  if (role._count.users > 0) throw new HttpError(400, "Remove the role from all users before deleting it");
  await prisma.role.delete({ where: { id } });
  await writeAudit({ userId: actor.id, action: "role.delete", resource: "settings", resourceId: id });
  return NextResponse.json({ ok: true });
});
