import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { inviteQuery } from "../../../lib/auth/navigation";
import { authErrorUrl, authRedirect, googleFlowCookie, readGoogleFlow, requestOrigin, shouldSetSecureCookies } from "../../../lib/auth/oauth";
import { createAuthClient } from "../../../lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const flow = readGoogleFlow(new URLSearchParams(request.cookies.get(googleFlowCookie)?.value));
  const origin = requestOrigin(request);
  const secure = shouldSetSecureCookies(request);
  (await cookies()).set(googleFlowCookie, "", {
    httpOnly: true, sameSite: "lax", secure, path: "/auth/callback", maxAge: 0, expires: new Date(0),
  });

  if (code) {
    try {
      const supabase = await createAuthClient({ write: true, secure });
      if (!supabase) return authRedirect(authErrorUrl(origin, flow, "unavailable"));
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return authRedirect(new URL(`/auth/continue${inviteQuery(flow.invite)}`, origin));
    } catch {
      return authRedirect(authErrorUrl(origin, flow, "failed"));
    }
  }

  return authRedirect(authErrorUrl(origin, flow, "failed"));
}
