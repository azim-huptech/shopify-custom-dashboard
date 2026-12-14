import { NextResponse } from "next/server";

import { handle } from "@/lib/server/api";
import { getSession } from "@/lib/auth/session";
import { writeAudit } from "@/lib/auth/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handle(async () => {
  const session = await getSession();
  const userId = session.user?.id ?? null;
  session.destroy();
  if (userId) await writeAudit({ userId, action: "auth.sign_out", resource: "auth" });
  return NextResponse.json({ ok: true });
});
