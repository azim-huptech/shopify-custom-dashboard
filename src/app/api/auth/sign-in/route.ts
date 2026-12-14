import { NextResponse } from "next/server";
import { z } from "zod";

import { handle, readJson, HttpError } from "@/lib/server/api";
import { verifyCredentials } from "@/lib/auth/user-service";
import { getSession } from "@/lib/auth/session";
import { writeAudit } from "@/lib/auth/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const POST = handle(async (req: Request) => {
  const body = schema.parse(await readJson(req));
  const sessionUser = await verifyCredentials(body.email, body.password);
  if (!sessionUser) {
    await writeAudit({ action: "auth.sign_in_failed", resource: "auth", metadata: { email: body.email } });
    throw new HttpError(401, "Invalid email or password");
  }
  const session = await getSession();
  session.user = sessionUser;
  await session.save();
  await writeAudit({ userId: sessionUser.id, action: "auth.sign_in", resource: "auth" });
  return NextResponse.json({ user: { id: sessionUser.id, email: sessionUser.email, name: sessionUser.name } });
});
