import { NextResponse, type NextRequest } from "next/server";
import { getIronSession } from "iron-session";

import { sessionOptions, type AppSession } from "@/lib/auth/session";
import { permissionKey, requirementForRequest } from "@/lib/auth/permissions";

export const config = {
  // Everything except Next internals, the sign-in page, auth API, public assets,
  // and the Shopify webhook endpoints (those authenticate via HMAC, not a session).
  matcher: ["/((?!_next/|favicon.ico|sign-in|403|api/auth/|api/health|api/webhooks/).*)"],
};

// iron-session needs Node APIs.
export const runtime = "nodejs";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");

  const res = NextResponse.next();
  const session = await getIronSession<AppSession>(req, res, sessionOptions());
  const user = session.user;

  if (!user) {
    if (isApi) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const need = requirementForRequest(pathname, req.method);
  if (need && !user.permissions.includes(permissionKey(need.resource, need.action))) {
    if (isApi) {
      return NextResponse.json(
        { error: `Missing permission ${permissionKey(need.resource, need.action)}` },
        { status: 403 },
      );
    }
    const url = req.nextUrl.clone();
    url.pathname = "/403";
    return NextResponse.rewrite(url);
  }

  return res;
}
