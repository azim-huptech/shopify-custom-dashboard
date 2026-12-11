import { NextResponse } from "next/server";
import { z } from "zod";

import { handle, readJson } from "@/lib/server/api";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/user-service";
import { writeAudit } from "@/lib/auth/audit";

export const GET = handle(async () => {
  await requirePermission("settings", "view");
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    include: { roles: { include: { role: true } } },
  });
  return NextResponse.json({
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      isActive: u.isActive,
      createdAt: u.createdAt,
      roles: u.roles.map((r) => ({ id: r.role.id, name: r.role.name })),
    })),
  });
});

const createSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(8),
  roleIds: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

export const POST = handle(async (req: Request) => {
  const actor = await requirePermission("settings", "edit");
  const body = createSchema.parse(await readJson(req));
  const user = await prisma.user.create({
    data: {
      email: body.email.toLowerCase().trim(),
      name: body.name.trim(),
      passwordHash: await hashPassword(body.password),
      isActive: body.isActive,
      roles: { create: body.roleIds.map((roleId) => ({ roleId })) },
    },
  });
  await writeAudit({
    userId: actor.id,
    action: "user.create",
    resource: "settings",
    resourceId: user.id,
    metadata: { email: user.email, roleIds: body.roleIds },
  });
  return NextResponse.json({ user: { id: user.id, email: user.email, name: user.name } }, { status: 201 });
});
