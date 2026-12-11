import "server-only";

import { HttpError } from "@/lib/server/api";
import { permissionKey, type Action, type Resource } from "@/lib/auth/permissions";
import { getSession, type SessionUser } from "@/lib/auth/session";

/** Returns the signed-in user or throws a 401. */
export async function requireUser(): Promise<SessionUser> {
  const session = await getSession();
  if (!session.user) throw new HttpError(401, "Not signed in");
  return session.user;
}

/** Returns the signed-in user with the given permission, or throws 401/403. */
export async function requirePermission(resource: Resource | string, action: Action | string): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.permissions.includes(permissionKey(resource, action))) {
    throw new HttpError(403, `Missing permission ${permissionKey(resource, action)}`);
  }
  return user;
}

export function userHasPermission(user: SessionUser | null | undefined, resource: string, action: string): boolean {
  return !!user?.permissions.includes(permissionKey(resource, action));
}
