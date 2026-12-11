import "server-only";

import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  /** Flattened "resource:action" strings for cheap membership checks. */
  permissions: string[];
  roleNames: string[];
};

export type AppSession = {
  user?: SessionUser;
};

function readSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set and at least 32 characters (use a 32-byte random value).");
  }
  return secret;
}

export function sessionOptions(): SessionOptions {
  return {
    password: readSessionSecret(),
    cookieName: "dashboard_session",
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 1 week
    },
  };
}

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<AppSession>(cookieStore, sessionOptions());
}
