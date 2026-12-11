import { NextResponse } from "next/server";
import { z } from "zod";

import { handle, readJson, HttpError } from "@/lib/server/api";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/user-service";
import { writeAudit } from "@/lib/auth/audit";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requirePermission("settings", "view");
  const { id } = await ctx.params;
  const user = await prisma.user.findUnique({
    where: { id },
    include: { roles: { include: { role: true } } },
  });
  if (!user) throw new HttpError(404, "User not found");
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      isActive: user.isActive,
      createdAt: user.createdAt,
      roles: user.roles.map((r) => ({ id: r.role.id, name: r.role.name })),
    },
  });
});

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  password: z.string().min(8).optional(),
  isActive: z.boolean().optional(),
  roleIds: z.array(z.string()).optional(),
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const actor = await requirePermission("settings", "edit");
  const { id } = await ctx.params;
  const body = patchSchema.parse(await readJson(req));

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name.trim() } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.password !== undefined ? { passwordHash: await hashPassword(body.password) } : {}),
      },
    });
    if (body.roleIds) {
      await tx.userRole.deleteMany({ where: { userId: id } });
      if (body.roleIds.length) {
        await tx.userRole.createMany({ data: body.roleIds.map((roleId) => ({ userId: id, roleId })) });
      }
    }
  });
  await writeAudit({
    userId: actor.id,
    action: "user.update",
    resource: "settings",
    resourceId: id,
    metadata: {
      changed: Object.keys(body).filter((k) => k !== "password"),
      passwordChanged: body.password !== undefined,
    },
  });
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const actor = await requirePermission("settings", "edit");
  const { id } = await ctx.params;
  if (id === actor.id) throw new HttpError(400, "You cannot deactivate your own account");
  await prisma.user.update({ where: { id }, data: { isActive: false } });
  await writeAudit({ userId: actor.id, action: "user.deactivate", resource: "settings", resourceId: id });
  return NextResponse.json({ ok: true });
});
