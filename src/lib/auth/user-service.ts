import "server-only";

import bcrypt from "bcryptjs";

import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/auth/session";
import { permissionKey } from "@/lib/auth/permissions";

/** Load a user with roles+permissions and verify the password. Returns a SessionUser or null. */
export async function verifyCredentials(email: string, password: string): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: {
      roles: {
        include: {
          role: {
            include: { permissions: { include: { permission: true } } },
          },
        },
      },
    },
  });
  if (!user || !user.isActive) return null;
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return null;
  return toSessionUser(user);
}

/** Build a SessionUser from a Prisma user row that has roles+permissions preloaded. */
export function toSessionUser(user: {
  id: string;
  email: string;
  name: string;
  roles: { role: { name: string; permissions: { permission: { resource: string; action: string } }[] } }[];
}): SessionUser {
  const perms = new Set<string>();
  const roleNames: string[] = [];
  for (const ur of user.roles) {
    roleNames.push(ur.role.name);
    for (const rp of ur.role.permissions) {
      perms.add(permissionKey(rp.permission.resource, rp.permission.action));
    }
  }
  return { id: user.id, email: user.email, name: user.name, permissions: [...perms], roleNames };
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}
