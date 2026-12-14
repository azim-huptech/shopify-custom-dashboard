import { NextResponse } from "next/server";

import { handle } from "@/lib/server/api";
import { getSession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const session = await getSession();
  if (!session.user) return NextResponse.json({ user: null }, { status: 200 });
  const { id, email, name, permissions, roleNames } = session.user;
  return NextResponse.json({ user: { id, email, name, permissions, roleNames } });
});
